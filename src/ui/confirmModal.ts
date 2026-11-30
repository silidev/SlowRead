export interface ModalAction {
  readonly id: string;
  readonly label: string;
  readonly variant?: 'primary' | 'danger' | 'secondary';
}

export interface ChoiceModalOptions {
  readonly title: string;
  readonly body: string;
  readonly actions: readonly ModalAction[];
}

export function showChoiceModal(options: ChoiceModalOptions): Promise<string | null> {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.id = 'confirm-modal-backdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const dialog = document.createElement('div');
    dialog.className = 'modal-card modal-card-compact';

    const titleEl = document.createElement('h2');
    titleEl.className = 'modal-title';
    titleEl.textContent = options.title;

    const bodyEl = document.createElement('p');
    bodyEl.className = 'modal-body-text';
    bodyEl.textContent = options.body;

    const actionsEl = document.createElement('div');
    actionsEl.className = 'modal-actions';

    const cleanup = (result: string | null): void => {
      document.removeEventListener('keydown', onKeyDown);
      backdrop.remove();
      resolve(result);
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        cleanup(null);
      }
    };

    for (const action of options.actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `modal-action-${action.id}`;
      btn.className = `btn btn-${action.variant ?? 'secondary'}`;
      btn.textContent = action.label;
      btn.title = action.label;
      btn.addEventListener('click', () => cleanup(action.id));
      actionsEl.appendChild(btn);
    }

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        cleanup(null);
      }
    });

    document.addEventListener('keydown', onKeyDown);
    dialog.append(titleEl, bodyEl, actionsEl);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);
  });
}
