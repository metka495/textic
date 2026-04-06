const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_SETTINGS = {
  provider: 'glm',
  apiKey: '',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  model: 'glm-4-flash',
  preserveLevel: 'medium',
  shortcut: 'CommandOrControl+Shift+L',
  clipboardEnabled: false,
  saveHistory: true,
  historyLimit: 200,
  focusImportMode: 'fill-empty',
  rewriteRetryCount: 1,
  speedMode: 'balanced',
  scenePreset: 'general',
  termProtectionEnabled: false,
  termDictionary: [],
  outputSafetyEnabled: true,
  antiAiToneStrongEnabled: false,
  customScenes: [],
  modelProfiles: {
    fast: { model: 'glm-4-flash', temperature: 0.55, candidateCount: 2 },
    balanced: { model: 'glm-4-flash', temperature: 0.7, candidateCount: 3 },
    quality: { model: 'glm-4-plus', temperature: 0.8, candidateCount: 3 },
  },
  lastUsedParams: {
    styles: ['technical', 'concise', 'polite'],
    preserveLevel: 'medium',
    scenePreset: 'general',
    speedMode: 'balanced',
  },
};

function settingsPath(app) {
  return path.join(app.getPath('userData'), 'settings.json');
}

function normalizeCustomScenes(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  const seen = new Set();
  const out = [];

  for (const item of items) {
    const name = String(item?.name || '').trim();
    const presetPrompt = String(item?.presetPrompt || item?.promptContext || '').trim();
    const baseId = String(item?.id || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const id = baseId || `scene_${out.length + 1}`;

    if (!name || !presetPrompt || seen.has(id)) {
      continue;
    }

    seen.add(id);
    out.push({ id, name, presetPrompt });
  }

  return out.slice(0, 100);
}

function loadSettings(app) {
  const target = settingsPath(app);
  try {
    if (!fs.existsSync(target)) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      modelProfiles: {
        ...DEFAULT_SETTINGS.modelProfiles,
        ...(parsed.modelProfiles || {}),
      },
      lastUsedParams: {
        ...DEFAULT_SETTINGS.lastUsedParams,
        ...(parsed.lastUsedParams || {}),
      },
      termDictionary: Array.isArray(parsed.termDictionary) ? parsed.termDictionary : DEFAULT_SETTINGS.termDictionary,
      customScenes: normalizeCustomScenes(parsed.customScenes),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(app, value) {
  const target = settingsPath(app);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(value, null, 2), 'utf8');
}

function registerSettingsIpc(ipcMain, app, onChange) {
  ipcMain.handle('settings:get', () => loadSettings(app));

  ipcMain.handle('settings:update', (_, patch) => {
    const current = loadSettings(app);
    const next = {
      ...current,
      ...patch,
      modelProfiles: {
        ...current.modelProfiles,
        ...(patch.modelProfiles || {}),
      },
      lastUsedParams: {
        ...current.lastUsedParams,
        ...(patch.lastUsedParams || {}),
      },
      customScenes: Object.prototype.hasOwnProperty.call(patch, 'customScenes')
        ? normalizeCustomScenes(patch.customScenes)
        : current.customScenes,
    };
    saveSettings(app, next);
    if (typeof onChange === 'function') {
      onChange(next);
    }
    return next;
  });
}

module.exports = {
  registerSettingsIpc,
  loadSettings,
  DEFAULT_SETTINGS,
};
