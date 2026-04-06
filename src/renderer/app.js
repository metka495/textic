function qs(id) {
  return document.getElementById(id);
}

const state = {
  settings: null,
  latestClipboard: '',
  lastRequest: null,
  lastResult: null,
  history: [],
  diffEnabled: false,
  scenePresets: [],
};

const styleName = {
  technical: '技术回帖',
  concise: '简洁',
  polite: '礼貌',
};

const BUILTIN_SCENES = [
  { id: 'general', name: '通用' },
  { id: 'tech_reply', name: '技术回复' },
  { id: 'customer_reply', name: '客服回复' },
  { id: 'announcement', name: '公告说明' },
  { id: 'forum_reply_natural', name: '自然论坛回帖' },
];

function setStatus(text, isError = false) {
  const node = qs('status');
  node.classList.remove('success', 'error');
  node.classList.add(isError ? 'error' : 'success');
  node.textContent = text;
}

function checkedStyles() {
  const checks = Array.from(document.querySelectorAll('.checks input[type="checkbox"]'));
  const values = checks.filter((n) => n.checked).map((n) => n.value);
  if (values.length === 0) {
    return ['technical', 'concise', 'polite'];
  }
  return values.slice(0, 3);
}

function charsStat(text) {
  const raw = String(text || '');
  return {
    total: raw.length,
    noSpace: raw.replace(/\s+/g, '').length,
  };
}

function updateSourceCount() {
  const stat = charsStat(qs('source-text').value);
  qs('source-count').textContent = `字数：${stat.total}（非空白：${stat.noSpace}）`;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitChars(text) {
  return Array.from(String(text || ''));
}

function buildDiffHtml(original, rewritten) {
  const a = splitChars(original);
  const b = splitChars(rewritten);

  let left = 0;
  while (left < a.length && left < b.length && a[left] === b[left]) {
    left += 1;
  }

  let rightA = a.length - 1;
  let rightB = b.length - 1;
  while (rightA >= left && rightB >= left && a[rightA] === b[rightB]) {
    rightA -= 1;
    rightB -= 1;
  }

  const samePrefix = escapeHtml(a.slice(0, left).join(''));
  const sameSuffix = escapeHtml(a.slice(rightA + 1).join(''));
  const removed = escapeHtml(a.slice(left, rightA + 1).join(''));
  const added = escapeHtml(b.slice(left, rightB + 1).join(''));

  return [
    samePrefix,
    removed ? `<span class="diff-del">${removed}</span>` : '',
    added ? `<span class="diff-add">${added}</span>` : '',
    sameSuffix,
  ].join('');
}

function bestCandidate() {
  if (!state.lastResult?.candidates?.length) {
    return null;
  }
  const index = Number.isInteger(state.lastResult.bestIndex) && state.lastResult.bestIndex >= 0
    ? state.lastResult.bestIndex
    : 0;
  return state.lastResult.candidates[index] || state.lastResult.candidates[0] || null;
}

function updateActionButtons() {
  const hasResult = !!(state.lastResult?.candidates?.length);
  qs('copy-best').disabled = !hasResult;
  qs('retry-last').disabled = !state.lastRequest;
  qs('toggle-diff').textContent = `Diff: ${state.diffEnabled ? '开' : '关'}`;
}

function renderCandidates(candidates) {
  const root = qs('candidates');
  root.innerHTML = '';

  if (!candidates || candidates.length === 0) {
    root.innerHTML = '<div class="card">暂无结果</div>';
    updateActionButtons();
    return;
  }

  const original = qs('source-text').value.trim();

  candidates.forEach((item, idx) => {
    const card = document.createElement('article');
    card.className = 'card';

    const meta = document.createElement('div');
    meta.className = 'meta';
    const stat = charsStat(item.content);
    const tag = styleName[item.style] || item.style;
    const score = Number.isFinite(item.score) ? ` · 分数 ${item.score}` : '';
    const best = idx === (state.lastResult?.bestIndex ?? -1) ? ' · 最佳' : '';
    const risks = Array.isArray(item.flags) && item.flags.length > 0 ? ` · 风险:${item.flags.join('、')}` : '';
    meta.textContent = `${tag} · 字数 ${stat.total}${score}${best}${risks}`;

    const content = document.createElement('div');
    content.className = 'content';
    if (state.diffEnabled) {
      content.classList.add('diff-view');
      content.innerHTML = buildDiffHtml(original, item.content || '');
    } else {
      content.textContent = item.content;
    }

    const copyBtn = document.createElement('button');
    copyBtn.className = 'ghost copy';
    copyBtn.textContent = '复制';
    copyBtn.onclick = async () => {
      await navigator.clipboard.writeText(item.content || '');
      setStatus('已复制候选文本');
    };

    card.appendChild(meta);
    card.appendChild(content);
    card.appendChild(copyBtn);
    root.appendChild(card);
  });

  updateActionButtons();
}

function renderHistory(items) {
  const root = qs('history-list');
  root.innerHTML = '';

  if (!items || items.length === 0) {
    root.innerHTML = '<div class="history-empty">暂无历史记录</div>';
    return;
  }

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'history-item';

    const head = document.createElement('div');
    head.className = 'history-meta';
    const time = new Date(item.time || Date.now()).toLocaleString();
    head.textContent = `${time} · ${charsStat(item.text || '').total}字`;

    const preview = document.createElement('div');
    preview.className = 'history-preview';
    preview.textContent = (item.text || '').slice(0, 80) || '（空）';

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const reuse = document.createElement('button');
    reuse.className = 'ghost small';
    reuse.textContent = '回填';
    reuse.onclick = () => {
      qs('source-text').value = item.text || '';
      updateSourceCount();
      showPage('rewriter-page');
      qs('source-text').focus();
      setStatus('已从历史回填原文');
    };

    const copy = document.createElement('button');
    copy.className = 'ghost small';
    copy.textContent = '复制最佳';
    copy.onclick = async () => {
      const bestIdx = Number.isInteger(item.bestIndex) ? item.bestIndex : 0;
      const best = (item.candidates || [])[bestIdx] || (item.candidates || [])[0];
      if (!best?.content) {
        setStatus('该历史记录无候选可复制', true);
        return;
      }
      await navigator.clipboard.writeText(best.content);
      setStatus('已复制历史最佳候选');
    };

    actions.appendChild(reuse);
    actions.appendChild(copy);

    row.appendChild(head);
    row.appendChild(preview);
    row.appendChild(actions);
    root.appendChild(row);
  });
}

function fillSettings(settings) {
  qs('api-key').value = settings.apiKey || '';
  qs('model').value = settings.model || 'glm-4-flash';
  qs('shortcut').value = settings.shortcut || 'CommandOrControl+Shift+L';
  qs('clipboard-enabled').checked = !!settings.clipboardEnabled;
  qs('save-history').checked = !!settings.saveHistory;
  qs('history-limit').value = settings.historyLimit || 200;
  qs('focus-import-mode').value = settings.focusImportMode || 'fill-empty';
  qs('retry-count').value = settings.rewriteRetryCount ?? 1;
  qs('speed-mode').value = settings.speedMode || 'balanced';
  qs('term-protection-enabled').checked = !!settings.termProtectionEnabled;
  qs('term-dictionary').value = Array.isArray(settings.termDictionary) ? settings.termDictionary.join('\n') : '';
  qs('output-safety-enabled').checked = !!settings.outputSafetyEnabled;
  qs('anti-ai-tone-strong-enabled').checked = !!settings.antiAiToneStrongEnabled;
  qs('preserve-level').value = settings.lastUsedParams?.preserveLevel || settings.preserveLevel || 'medium';

  state.scenePresets = Array.isArray(settings.customScenes)
    ? settings.customScenes.map((item) => ({
      id: item.id,
      name: item.name,
      presetPrompt: item.presetPrompt || item.promptContext || '',
    }))
    : [];

  renderScenePresetList();
  renderSceneOptions(settings);
}

function showPage(pageId) {
  for (const node of document.querySelectorAll('.page')) {
    node.classList.remove('active');
  }
  qs(pageId).classList.add('active');
}

function applyFocusImportMode(sourceNode, incomingText, mode) {
  if (!incomingText) {
    return false;
  }

  const current = sourceNode.value || '';
  if (mode === 'overwrite') {
    sourceNode.value = incomingText;
    return true;
  }
  if (mode === 'append') {
    sourceNode.value = current ? `${current}\n${incomingText}` : incomingText;
    return true;
  }

  if (current.trim().length === 0) {
    sourceNode.value = incomingText;
    return true;
  }
  return false;
}

function normalizeTermDictionary(raw) {
  return String(raw || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 200);
}

function slugifySceneId(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function renderScenePresetList() {
  const root = qs('scene-preset-list');
  if (!root) {
    return;
  }

  root.innerHTML = '';

  if (!state.scenePresets.length) {
    root.innerHTML = '<div class="history-empty">暂无场景预设</div>';
    return;
  }

  state.scenePresets.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'preset-item';

    const head = document.createElement('div');
    head.className = 'preset-head';
    head.textContent = item.name;

    const body = document.createElement('div');
    body.className = 'preset-body';
    body.textContent = item.presetPrompt;

    const actions = document.createElement('div');
    actions.className = 'preset-actions';

    const remove = document.createElement('button');
    remove.className = 'ghost small';
    remove.textContent = '删除';
    remove.onclick = () => {
      state.scenePresets = state.scenePresets.filter((scene) => scene.id !== item.id);
      renderScenePresetList();
      renderSceneOptions({ ...state.settings, customScenes: state.scenePresets });
      setStatus('已删除场景预设');
    };

    actions.appendChild(remove);
    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(actions);
    root.appendChild(card);
  });
}

function addScenePreset() {
  const name = qs('preset-name').value.trim();
  const presetPrompt = qs('preset-prompt').value.trim();

  if (!name || !presetPrompt) {
    setStatus('请先填写场景名称和预设提示词', true);
    return;
  }

  const id = slugifySceneId(name) || `scene_${state.scenePresets.length + 1}`;
  if (state.scenePresets.some((item) => item.id === id)) {
    setStatus('已存在同名场景预设，请换一个名称', true);
    return;
  }

  state.scenePresets = [
    ...state.scenePresets,
    { id, name, presetPrompt },
  ];

  qs('preset-name').value = '';
  qs('preset-prompt').value = '';
  renderScenePresetList();
  renderSceneOptions({ ...state.settings, customScenes: state.scenePresets });
  setStatus('已添加场景预设');
}

function renderSceneOptions(settings) {
  const select = qs('scene-quick-switch');
  if (!select) {
    return;
  }

  const customScenes = Array.isArray(settings?.customScenes) ? settings.customScenes : [];
  const options = [
    ...BUILTIN_SCENES,
    ...customScenes.map((item) => ({ id: item.id, name: item.name })),
  ];

  select.innerHTML = '';
  for (const item of options) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    select.appendChild(option);
  }

  const current = settings?.scenePreset || 'general';
  const exists = options.some((item) => item.id === current);
  select.value = exists ? current : 'general';
}

async function persistLastUsedParams(styles, preserveLevel) {
  const currentScene = qs('scene-quick-switch')?.value || state.settings?.scenePreset || 'general';
  await window.texticApi.setSettings({
    lastUsedParams: {
      styles,
      preserveLevel,
      scenePreset: currentScene,
      speedMode: state.settings?.speedMode || 'balanced',
    },
  });
  state.settings = await window.texticApi.getSettings();
}

async function onRewrite() {
  const text = qs('source-text').value.trim();
  if (!text) {
    setStatus('请先输入文本', true);
    return;
  }

  const styles = checkedStyles();
  const preserveLevel = qs('preserve-level').value;

  const payload = {
    text,
    styles,
    preserveLevel,
    model: qs('model').value.trim() || state.settings?.model,
    provider: state.settings?.provider,
    apiKey: state.settings?.apiKey,
    baseUrl: state.settings?.baseUrl,
    speedMode: state.settings?.speedMode,
    scenePreset: qs('scene-quick-switch')?.value || state.settings?.scenePreset,
    appendContext: qs('append-context')?.value?.trim() || '',
    termProtectionEnabled: state.settings?.termProtectionEnabled,
    termDictionary: state.settings?.termDictionary,
    outputSafetyEnabled: state.settings?.outputSafetyEnabled,
    antiAiToneStrongEnabled: state.settings?.antiAiToneStrongEnabled,
    rewriteRetryCount: state.settings?.rewriteRetryCount,
    settings: {
      ...state.settings,
      customScenes: state.scenePresets,
    },
  };

  state.lastRequest = payload;
  updateActionButtons();
  setStatus('正在生成候选...');

  const res = await window.texticApi.rewrite(payload);

  if (!res.ok) {
    setStatus(res.error || '润色失败', true);
    renderCandidates([]);
    return;
  }

  state.lastResult = {
    ...res,
    bestIndex: Number.isInteger(res.bestIndex) ? res.bestIndex : 0,
  };

  renderCandidates(state.lastResult.candidates || []);

  const safetyHint = Array.isArray(res.safetyFlags) && res.safetyFlags.length > 0
    ? `，检测到风险：${res.safetyFlags.join('、')}`
    : '';
  setStatus(`已生成 ${res.candidates.length} 个候选${safetyHint}`);

  if (state.settings?.saveHistory) {
    state.history = await window.texticApi.addHistory({
      text,
      bestIndex: state.lastResult.bestIndex,
      candidates: state.lastResult.candidates,
      params: {
        styles,
        preserveLevel,
        scenePreset: qs('scene-quick-switch')?.value || state.settings?.scenePreset,
        speedMode: state.settings?.speedMode,
      },
      safetyFlags: res.safetyFlags || [],
      limit: state.settings?.historyLimit || 200,
    });
    renderHistory(state.history);
  }

  await persistLastUsedParams(styles, preserveLevel);
}

async function onRetryLast() {
  if (!state.lastRequest) {
    setStatus('暂无可重试任务', true);
    return;
  }
  qs('source-text').value = state.lastRequest.text || '';
  updateSourceCount();
  await onRewrite();
}

async function onCopyBest() {
  const best = bestCandidate();
  if (!best?.content) {
    setStatus('暂无最佳候选', true);
    return;
  }
  await navigator.clipboard.writeText(best.content);
  setStatus('已复制最佳候选');
}

async function onSaveSettings() {
  const patch = {
    provider: 'glm',
    apiKey: qs('api-key').value.trim(),
    model: qs('model').value.trim() || 'glm-4-flash',
    shortcut: qs('shortcut').value.trim() || 'CommandOrControl+Shift+L',
    clipboardEnabled: qs('clipboard-enabled').checked,
    saveHistory: qs('save-history').checked,
    historyLimit: Math.min(1000, Math.max(20, Number(qs('history-limit').value || 200))),
    focusImportMode: qs('focus-import-mode').value,
    rewriteRetryCount: Math.min(3, Math.max(0, Number(qs('retry-count').value || 1))),
    speedMode: qs('speed-mode').value,
    scenePreset: qs('scene-quick-switch').value || 'general',
    customScenes: state.scenePresets,
    termProtectionEnabled: qs('term-protection-enabled').checked,
    termDictionary: normalizeTermDictionary(qs('term-dictionary').value),
    outputSafetyEnabled: qs('output-safety-enabled').checked,
    antiAiToneStrongEnabled: qs('anti-ai-tone-strong-enabled').checked,
  };

  state.settings = await window.texticApi.setSettings(patch);
  state.scenePresets = Array.isArray(state.settings.customScenes) ? state.settings.customScenes : [];
  renderScenePresetList();
  renderSceneOptions(state.settings);
  setStatus('设置已保存');
  showPage('rewriter-page');
}

function bindPageShortcuts() {
  document.addEventListener('keydown', async (event) => {
    const withCmdOrCtrl = event.metaKey || event.ctrlKey;

    if (withCmdOrCtrl && event.key === 'Enter') {
      event.preventDefault();
      await onRewrite();
      return;
    }

    if (withCmdOrCtrl && event.shiftKey && (event.key === 'C' || event.key === 'c')) {
      event.preventDefault();
      await onCopyBest();
      return;
    }

    if (event.key === 'Escape') {
      if (state.diffEnabled) {
        state.diffEnabled = false;
        renderCandidates(state.lastResult?.candidates || []);
        updateActionButtons();
        setStatus('已关闭 Diff 视图');
      }
    }
  });
}

async function init() {
  state.settings = await window.texticApi.getSettings();
  fillSettings(state.settings);

  state.history = await window.texticApi.getHistory();
  renderHistory(state.history);

  qs('rewrite-btn').onclick = onRewrite;
  qs('copy-best').onclick = onCopyBest;
  qs('retry-last').onclick = onRetryLast;

  qs('toggle-diff').onclick = () => {
    state.diffEnabled = !state.diffEnabled;
    renderCandidates(state.lastResult?.candidates || []);
  };

  qs('use-clipboard').onclick = async () => {
    const text = await navigator.clipboard.readText();
    if (text && text.trim()) {
      qs('source-text').value = text;
      updateSourceCount();
      setStatus('已导入剪贴板文本');
    }
  };

  qs('clear-source').onclick = () => {
    qs('source-text').value = '';
    updateSourceCount();
    setStatus('已清空原文');
    qs('source-text').focus();
  };

  qs('clear-history').onclick = async () => {
    state.history = await window.texticApi.clearHistory();
    renderHistory(state.history);
    setStatus('已清空历史记录');
  };

  qs('source-text').addEventListener('input', updateSourceCount);

  qs('scene-quick-switch').onchange = async () => {
    state.settings = await window.texticApi.setSettings({
      scenePreset: qs('scene-quick-switch').value,
    });
  };

  qs('open-settings').onclick = () => showPage('settings-page');
  qs('back-home').onclick = () => showPage('rewriter-page');
  qs('save-settings').onclick = onSaveSettings;
  qs('add-scene-preset').onclick = addScenePreset;

  if (!state.settings.apiKey) {
    showPage('settings-page');
    setStatus('请先在设置中填写 GLM API Key', true);
  }

  window.texticApi.onClipboardText((text) => {
    state.latestClipboard = text;
    if (qs('source-text').value.trim().length === 0) {
      qs('source-text').value = text;
      updateSourceCount();
      setStatus('检测到新剪贴板内容，已自动填入');
    }
  });

  window.texticApi.onFocusInput(async (payload = {}) => {
    showPage('rewriter-page');
    const sourceNode = qs('source-text');
    sourceNode.focus();

    let incomingText = (payload.text || '').trim();
    let source = payload.source || '';

    if (!incomingText) {
      try {
        incomingText = (await navigator.clipboard.readText()).trim();
        source = 'clipboard';
      } catch {
        incomingText = '';
      }
    }

    if (!incomingText) {
      setStatus('未检测到可导入文本，请先复制后再唤醒', true);
      return;
    }

    const mode = state.settings?.focusImportMode || 'fill-empty';
    const applied = applyFocusImportMode(sourceNode, incomingText, mode);
    if (!applied) {
      setStatus('原文已有内容，未自动填充', true);
      return;
    }

    updateSourceCount();
    const sourceText = source === 'selection' ? '选中文本' : '剪贴板文本';
    setStatus(`已导入${sourceText}`);
  });

  bindPageShortcuts();
  updateSourceCount();
  updateActionButtons();
}

init();
