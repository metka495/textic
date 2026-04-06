const fs = require('node:fs');
const path = require('node:path');

function historyPath(app) {
  return path.join(app.getPath('userData'), 'history.json');
}

function loadHistory(app) {
  const target = historyPath(app);
  try {
    if (!fs.existsSync(target)) {
      return [];
    }
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
}

function saveHistory(app, history) {
  const target = historyPath(app);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(history, null, 2), 'utf8');
}

function registerHistoryIpc(ipcMain, app) {
  ipcMain.handle('history:get', () => loadHistory(app));

  ipcMain.handle('history:add', (_, payload = {}) => {
    const history = loadHistory(app);
    const limit = Number(payload.limit) > 0 ? Number(payload.limit) : 200;
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      time: new Date().toISOString(),
      text: String(payload.text || ''),
      bestIndex: Number.isInteger(payload.bestIndex) ? payload.bestIndex : 0,
      candidates: Array.isArray(payload.candidates) ? payload.candidates : [],
      params: payload.params && typeof payload.params === 'object' ? payload.params : {},
      safetyFlags: Array.isArray(payload.safetyFlags) ? payload.safetyFlags : [],
    };

    const next = [item, ...history].slice(0, limit);
    saveHistory(app, next);
    return next;
  });

  ipcMain.handle('history:clear', () => {
    saveHistory(app, []);
    return [];
  });
}

module.exports = {
  registerHistoryIpc,
};
