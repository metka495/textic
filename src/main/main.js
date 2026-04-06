const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');
const { registerSettingsIpc, loadSettings } = require('./ipc/settings.ipc');
const { registerRewriteIpc } = require('./ipc/rewrite.ipc');
const { registerHistoryIpc } = require('./ipc/history.ipc');
const {
  initGlobalShortcut,
  applyGlobalShortcut,
  disposeGlobalShortcut,
} = require('./system/globalShortcut');
const { initClipboardWatcher, applyClipboardWatcher, stopClipboardWatcher } = require('./system/clipboardWatcher');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 840,
    minHeight: 640,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'assets', 'icons', '512x512.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  registerSettingsIpc(ipcMain, app, (nextSettings) => {
    applyGlobalShortcut(nextSettings, mainWindow);
    applyClipboardWatcher(nextSettings, mainWindow);
  });
  registerRewriteIpc(ipcMain);
  registerHistoryIpc(ipcMain, app);
  createWindow();

  const settings = loadSettings(app);
  initGlobalShortcut(settings, mainWindow);
  initClipboardWatcher(settings, mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopClipboardWatcher();
  disposeGlobalShortcut();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
