const { clipboard } = require('electron');

let timer = null;
let lastText = '';

function stopClipboardWatcher() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function startClipboardWatcher(win) {
  stopClipboardWatcher();

  timer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      return;
    }

    const text = clipboard.readText().trim();
    if (!text || text.length < 2) {
      return;
    }

    if (text === lastText) {
      return;
    }

    lastText = text;
    win.webContents.send('clipboard:text', text);
  }, 800);
}

function applyClipboardWatcher(settings, win) {
  if (settings.clipboardEnabled) {
    startClipboardWatcher(win);
  } else {
    stopClipboardWatcher();
  }
}

function initClipboardWatcher(settings, win) {
  applyClipboardWatcher(settings, win);
}

module.exports = {
  initClipboardWatcher,
  applyClipboardWatcher,
  stopClipboardWatcher,
};
