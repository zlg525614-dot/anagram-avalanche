// Keyboard and mouse input bindings for Anagram Avalanche.

export function bindInput(handlers) {
  const onKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const mode = handlers.getMode();
    const key = event.key;

    if (mode === 'start') {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        handlers.onStart();
      }
      return;
    }

    if (mode === 'end') {
      if (key === 'r' || key === 'R' || key === 'Enter') {
        event.preventDefault();
        handlers.onRestart();
      }
      return;
    }

    if (mode === 'play') {
      if (key === 'Enter') {
        event.preventDefault();
        handlers.onSubmit();
        return;
      }
      if (key === 'Backspace') {
        event.preventDefault();
        handlers.onBackspace();
        return;
      }
      if (key === 'Escape') {
        event.preventDefault();
        handlers.onClear();
        return;
      }
      if (/^[a-zA-Z]$/.test(key)) {
        event.preventDefault();
        handlers.onTypeLetter(key.toUpperCase());
      }
    }
  };

  const btnStart = document.getElementById('btn-start');
  const btnRestart = document.getElementById('btn-restart');
  const btnSubmit = document.getElementById('btn-submit');
  const btnBackspace = document.getElementById('btn-backspace');
  const btnClear = document.getElementById('btn-clear');
  const traySlots = document.getElementById('tray-slots');
  const wordSlots = document.getElementById('word-slots');

  const onStartClick = () => handlers.onStart();
  const onRestartClick = () => handlers.onRestart();
  const onSubmitClick = () => handlers.onSubmit();
  const onBackspaceClick = () => handlers.onBackspace();
  const onClearClick = () => handlers.onClear();

  const onTrayClick = (event) => {
    if (handlers.getMode() !== 'play') return;
    const target = event.target.closest('[data-tile-id]');
    if (!target || target.disabled) return;
    const tileId = Number(target.dataset.tileId);
    if (Number.isFinite(tileId)) {
      handlers.onClickTrayTile(tileId);
    }
  };

  const onStagedClick = (event) => {
    if (handlers.getMode() !== 'play') return;
    const target = event.target.closest('[data-staged-index]');
    if (!target) return;
    const index = Number(target.dataset.stagedIndex);
    if (Number.isInteger(index)) {
      handlers.onRemoveStaged(index);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  btnStart?.addEventListener('click', onStartClick);
  btnRestart?.addEventListener('click', onRestartClick);
  btnSubmit?.addEventListener('click', onSubmitClick);
  btnBackspace?.addEventListener('click', onBackspaceClick);
  btnClear?.addEventListener('click', onClearClick);
  traySlots?.addEventListener('click', onTrayClick);
  wordSlots?.addEventListener('click', onStagedClick);

  return function unbindInput() {
    window.removeEventListener('keydown', onKeyDown);
    btnStart?.removeEventListener('click', onStartClick);
    btnRestart?.removeEventListener('click', onRestartClick);
    btnSubmit?.removeEventListener('click', onSubmitClick);
    btnBackspace?.removeEventListener('click', onBackspaceClick);
    btnClear?.removeEventListener('click', onClearClick);
    traySlots?.removeEventListener('click', onTrayClick);
    wordSlots?.removeEventListener('click', onStagedClick);
  };
}
