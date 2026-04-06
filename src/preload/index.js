const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('texticApi', {
  rewrite: (payload) => ipcRenderer.invoke('rewrite:run', payload),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  getHistory: () => ipcRenderer.invoke('history:get'),
  addHistory: (payload) => ipcRenderer.invoke('history:add', payload),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  onClipboardText: (callback) => {
    const listener = (_, text) => callback(text);
    ipcRenderer.on('clipboard:text', listener);
    return () => ipcRenderer.removeListener('clipboard:text', listener);
  },
  onFocusInput: (callback) => {
    const listener = (_, payload) => callback(payload);
    ipcRenderer.on('app:focus-input', listener);
    return () => ipcRenderer.removeListener('app:focus-input', listener);
  },
});
