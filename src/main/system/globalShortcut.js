const { globalShortcut, clipboard } = require('electron');

let currentAccelerator = null;

function applyGlobalShortcut(settings, win) {
  if (!win) {
    return;
  }

  if (currentAccelerator) {
    globalShortcut.unregister(currentAccelerator);
    currentAccelerator = null;
  }

  const accelerator = settings.shortcut || 'CommandOrControl+Shift+L';
  const ok = globalShortcut.register(accelerator, () => {
    const selectionText = clipboard.readText('selection').trim();
    const clipboardText = clipboard.readText().trim();
    const text = selectionText || clipboardText;
    const source = selectionText ? 'selection' : 'clipboard';

    if (win.isMinimized()) {
      win.restore();
    }
    win.show();
    win.focus();
    win.webContents.send('app:focus-input', {
      text,
      source,
    });
  });

  if (ok) {
    currentAccelerator = accelerator;
  }
}

function initGlobalShortcut(settings, win) {
  applyGlobalShortcut(settings, win);
}

function disposeGlobalShortcut() {
  if (currentAccelerator) {
    globalShortcut.unregister(currentAccelerator);
    currentAccelerator = null;
  }
}

module.exports = {
  initGlobalShortcut,
  applyGlobalShortcut,
  disposeGlobalShortcut,
};
