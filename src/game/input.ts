export type InputEvent =
  | { type: 'toggle_mode' }
  | { type: 'export_level' }
  | { type: 'load_level' }
  | { type: 'reset_round' }
  | { type: 'advance_round' }
  | { type: 'restart' };

export type InputHandler = {
  consume(): InputEvent | null;
  destroy(): void;
};

export function createInputHandler(): InputHandler {
  let queued: InputEvent | null = null;

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      queued = { type: 'toggle_mode' };
    } else if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      queued = { type: 'export_level' };
    } else if (e.key === 'l' || e.key === 'L') {
      queued = { type: 'load_level' };
    } else if (e.key === 'r' || e.key === 'R') {
      queued = { type: 'reset_round' };
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      queued = { type: 'advance_round' };
    }
  }

  window.addEventListener('keydown', onKeyDown);

  return {
    consume() {
      const ev = queued;
      queued = null;
      return ev;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
