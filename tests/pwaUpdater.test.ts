import { describe, it } from 'vitest';
import {
  checkForPwaUpdate,
  type PwaUpdateEnv,
  type SwContainerLike,
  type SwRegistrationLike,
  type SwWorkerLike,
} from '../src/pwa/updater';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

class FakeWorker implements SwWorkerLike {
  state: ServiceWorkerState;
  readonly postedMessages: unknown[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(initialState: ServiceWorkerState) {
    this.state = initialState;
  }

  addEventListener(_type: 'statechange', listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'statechange', listener: () => void): void {
    this.listeners.delete(listener);
  }

  postMessage(message: unknown): void {
    this.postedMessages.push(message);
  }

  setState(next: ServiceWorkerState): void {
    this.state = next;
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}

class FakeContainer implements SwContainerLike {
  private readonly listeners = new Set<() => void>();

  constructor(private readonly registration: SwRegistrationLike | undefined) {}

  async getRegistration(): Promise<SwRegistrationLike | undefined> {
    return this.registration;
  }

  addEventListener(_type: 'controllerchange', listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'controllerchange', listener: () => void): void {
    this.listeners.delete(listener);
  }

  emitControllerChange(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}

function createRegistration(
  overrides: Partial<SwRegistrationLike> = {},
): SwRegistrationLike {
  return {
    installing: null,
    waiting: null,
    update: async () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    ...overrides,
  };
}

describe('checkForPwaUpdate', () => {
  it('returns unsupported when service worker API is unavailable', async () => {
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: null,
      reload: () => undefined,
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(result, { status: 'unsupported' }, {
      testName: 'no service worker support returns unsupported',
      filePath: FILE_PATH,
    });
  });

  it('returns offline when browser is offline', async () => {
    const env: PwaUpdateEnv = {
      isOnline: () => false,
      serviceWorker: new FakeContainer(createRegistration()),
      reload: () => undefined,
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(result, { status: 'offline' }, {
      testName: 'offline browser returns offline',
      filePath: FILE_PATH,
    });
  });

  it('returns up-to-date when update() finds no new worker', async () => {
    let reloaded = false;
    let updateCalled = false;
    const reg = createRegistration({
      update: async () => {
        updateCalled = true;
      },
    });
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: new FakeContainer(reg),
      reload: () => {
        reloaded = true;
      },
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(updateCalled, true, {
      testName: 'registration.update() is invoked',
      filePath: FILE_PATH,
    });
    assertEquals(reloaded, false, {
      testName: 'page does not reload when already up-to-date',
      filePath: FILE_PATH,
    });
    assertEquals(result, { status: 'up-to-date' }, {
      testName: 'returns up-to-date when no update found',
      filePath: FILE_PATH,
    });
  });

  it('applies an already-waiting service worker immediately', async () => {
    let appliedWaiting = false;
    const waiting = new FakeWorker('installed');
    const reg = createRegistration({ waiting });
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: new FakeContainer(reg),
      reload: () => undefined,
      applyWaitingUpdate: async () => {
        appliedWaiting = true;
      },
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(appliedWaiting, true, {
      testName: 'applyWaitingUpdate is called for waiting worker',
      filePath: FILE_PATH,
    });
    assertEquals(result, { status: 'updated' }, {
      testName: 'returns updated for waiting worker',
      filePath: FILE_PATH,
    });
  });

  it('waits for an installing worker to activate and reloads', async () => {
    let reloaded = false;
    const installing = new FakeWorker('installing');
    let currentInstalling: SwWorkerLike | null = null;
    const reg: SwRegistrationLike = {
      get installing() {
        return currentInstalling;
      },
      waiting: null,
      update: async () => {
        currentInstalling = installing;
        queueMicrotask(() => installing.setState('activated'));
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: new FakeContainer(reg),
      reload: () => {
        reloaded = true;
      },
      activationTimeoutMs: 500,
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(reloaded, true, {
      testName: 'reloads once installing worker activates',
      filePath: FILE_PATH,
    });
    assertEquals(result, { status: 'updated' }, {
      testName: 'returns updated after installing worker activates',
      filePath: FILE_PATH,
    });
  });

  it('reloads when controllerchange fires during update()', async () => {
    let reloaded = false;
    const reg = createRegistration({
      update: async () => {
        container.emitControllerChange();
      },
    });
    const container = new FakeContainer(reg);
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: container,
      reload: () => {
        reloaded = true;
      },
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(reloaded, true, {
      testName: 'reloads when controllerchange fires',
      filePath: FILE_PATH,
    });
    assertEquals(result, { status: 'updated' }, {
      testName: 'returns updated on controllerchange',
      filePath: FILE_PATH,
    });
  });

  it('returns error when registration.update() rejects', async () => {
    const reg = createRegistration({
      update: async () => {
        throw new Error('Network failure');
      },
    });
    const env: PwaUpdateEnv = {
      isOnline: () => true,
      serviceWorker: new FakeContainer(reg),
      reload: () => undefined,
    };

    const result = await checkForPwaUpdate(env);
    assertEquals(result, { status: 'error', reason: 'Network failure' }, {
      testName: 'update() rejection yields error outcome',
      filePath: FILE_PATH,
    });
  });
});
