export type PwaUpdateOutcome =
  | { readonly status: 'updated' }
  | { readonly status: 'up-to-date' }
  | { readonly status: 'offline' }
  | { readonly status: 'unsupported' }
  | { readonly status: 'error'; readonly reason: string };

export interface SwWorkerLike {
  readonly state: ServiceWorkerState;
  addEventListener(type: 'statechange', listener: () => void): void;
  removeEventListener(type: 'statechange', listener: () => void): void;
  postMessage?(message: unknown): void;
}

export interface SwRegistrationLike {
  readonly installing: SwWorkerLike | null;
  readonly waiting: SwWorkerLike | null;
  update(): Promise<unknown>;
  addEventListener(type: 'updatefound', listener: () => void): void;
  removeEventListener(type: 'updatefound', listener: () => void): void;
}

export interface SwContainerLike {
  getRegistration(): Promise<SwRegistrationLike | undefined>;
  addEventListener(type: 'controllerchange', listener: () => void): void;
  removeEventListener(type: 'controllerchange', listener: () => void): void;
}

export interface PwaUpdateEnv {
  readonly isOnline: () => boolean;
  readonly serviceWorker: SwContainerLike | null;
  readonly reload: () => void;
  readonly getRegisteredSw?: () => SwRegistrationLike | undefined;
  readonly applyWaitingUpdate?: () => Promise<void>;
  readonly activationTimeoutMs?: number;
}

const DEFAULT_ACTIVATION_TIMEOUT_MS = 10_000;

function waitForWorkerActivation(
  worker: SwWorkerLike,
  container: SwContainerLike,
  timeoutMs: number,
): Promise<'ready' | 'redundant'> {
  if (worker.state === 'activated') {
    return Promise.resolve('ready');
  }
  if (worker.state === 'redundant') {
    return Promise.resolve('redundant');
  }

  return new Promise((resolve) => {
    let settled = false;

    const finish = (result: 'ready' | 'redundant'): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      worker.removeEventListener('statechange', onStateChange);
      container.removeEventListener('controllerchange', onControllerChange);
      resolve(result);
    };

    const onControllerChange = (): void => {
      finish('ready');
    };

    const onStateChange = (): void => {
      if (worker.state === 'activated') {
        finish('ready');
      } else if (worker.state === 'installed') {
        worker.postMessage?.({ type: 'SKIP_WAITING' });
      } else if (worker.state === 'redundant') {
        finish('redundant');
      }
    };

    const timer = setTimeout(() => finish('ready'), timeoutMs);
    worker.addEventListener('statechange', onStateChange);
    container.addEventListener('controllerchange', onControllerChange);

    if (worker.state === 'installed') {
      worker.postMessage?.({ type: 'SKIP_WAITING' });
    }
  });
}

async function activateAndReload(
  registration: SwRegistrationLike,
  env: PwaUpdateEnv,
): Promise<PwaUpdateOutcome> {
  if (registration.waiting && env.applyWaitingUpdate) {
    await env.applyWaitingUpdate();
    return { status: 'updated' };
  }
  registration.waiting?.postMessage?.({ type: 'SKIP_WAITING' });
  env.reload();
  return { status: 'updated' };
}

export async function checkForPwaUpdate(env: PwaUpdateEnv): Promise<PwaUpdateOutcome> {
  if (!env.serviceWorker) {
    return { status: 'unsupported' };
  }
  if (!env.isOnline()) {
    return { status: 'offline' };
  }

  let registration: SwRegistrationLike | undefined;
  try {
    registration = env.getRegisteredSw?.() ?? (await env.serviceWorker.getRegistration());
  } catch (err) {
    return { status: 'error', reason: err instanceof Error ? err.message : String(err) };
  }

  if (!registration) {
    return { status: 'unsupported' };
  }

  if (registration.waiting) {
    return activateAndReload(registration, env);
  }

  let controllerChanged = false;
  const onControllerChange = (): void => {
    controllerChanged = true;
  };
  env.serviceWorker.addEventListener('controllerchange', onControllerChange);

  try {
    await registration.update();
  } catch (err) {
    env.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    return { status: 'error', reason: err instanceof Error ? err.message : String(err) };
  }

  env.serviceWorker.removeEventListener('controllerchange', onControllerChange);

  if (controllerChanged) {
    env.reload();
    return { status: 'updated' };
  }

  if (registration.waiting) {
    return activateAndReload(registration, env);
  }

  if (registration.installing) {
    const timeoutMs = env.activationTimeoutMs ?? DEFAULT_ACTIVATION_TIMEOUT_MS;
    const result = await waitForWorkerActivation(
      registration.installing,
      env.serviceWorker,
      timeoutMs,
    );
    if (result === 'redundant') {
      return { status: 'error', reason: 'Service worker installation failed' };
    }
    return activateAndReload(registration, env);
  }

  return { status: 'up-to-date' };
}

export function createBrowserPwaUpdateEnv(
  getRegisteredSw: () => ServiceWorkerRegistration | undefined,
  applyWaitingUpdate: () => Promise<void>,
): PwaUpdateEnv {
  return {
    isOnline: () => navigator.onLine,
    serviceWorker: 'serviceWorker' in navigator ? navigator.serviceWorker : null,
    reload: () => window.location.reload(),
    getRegisteredSw,
    applyWaitingUpdate,
  };
}
