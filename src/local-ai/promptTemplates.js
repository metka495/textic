const STYLE_PROMPTS = {
  technical: '技术社区回帖风格：结论先行，术语准确，避免情绪化。',
  concise: '简洁风格：删冗余，短句优先，信息密度高。',
  polite: '礼貌风格：语气友好，保留边界，不卑不亢。',
};

const PRESERVE_HINT = {
  low: '可大胆改写，只保留核心信息和意图。',
  medium: '在保持原意前提下，适度优化结构和措辞。',
  high: '尽量保留原句含义和顺序，仅修正表达不顺。',
};

const SCENE_HINT = {
  general: '通用场景：平衡清晰度、礼貌与信息密度。',
  tech_reply: '技术回复场景：强调结论、证据和可执行建议。',
  customer_reply: '客服回复场景：先共情，再给明确处理路径。',
  announcement: '公告说明场景：结构清晰、边界明确、避免歧义。',
  forum_reply_natural: '自然论坛回帖场景：像真人顺手回帖，保留个人判断和口语感，避免公告腔、客服腔、模板腔。',
};

function buildAntiAiToneLines(enabled = false) {
  if (!enabled) {
    return [];
  }

  return [
    '不要写成公告、总结、客服话术或标准答案。',
    '避免使用“首先 / 其次 / 此外 / 总之 / 综上”等模板连接词，除非原文本来就这么写。',
    '避免使用“建议您 / 可以考虑 / 值得一提的是 / 需要注意的是”等高频套话。',
    '不要主动补背景、补定义、补正确废话；原文短就继续短。',
    '允许句子不完全工整，但表达要自然、清楚、可信。',
  ];
}

function buildTermProtectionLines(termDictionary = []) {
  if (!Array.isArray(termDictionary) || termDictionary.length === 0) {
    return [];
  }

  const terms = termDictionary
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, 50);

  if (terms.length === 0) {
    return [];
  }

  return [
    '以下术语必须原样保留，不可改写、翻译或替换：',
    terms.join('、'),
  ];
}

function resolveSceneLine(scenePreset, customScenes = []) {
  const custom = Array.isArray(customScenes)
    ? customScenes.find((item) => item && item.id === scenePreset)
    : null;

  const presetPrompt = String(custom?.presetPrompt || custom?.promptContext || '').trim();
  if (custom && presetPrompt) {
    return `场景预设（${custom.name || custom.id}）：${presetPrompt}`;
  }

  return SCENE_HINT[scenePreset] || SCENE_HINT.general;
}

function buildPrompt(text, style, preserveLevel, options = {}) {
  const styleLine = STYLE_PROMPTS[style] || STYLE_PROMPTS.technical;
  const preserveLine = PRESERVE_HINT[preserveLevel] || PRESERVE_HINT.medium;
  const sceneLine = resolveSceneLine(options.scenePreset, options.customScenes);
  const appendContext = String(options.appendContext || '').trim();
  const appendLine = appendContext ? `额外上下文：${appendContext.slice(0, 600)}` : null;
  const termLines = options.termProtectionEnabled ? buildTermProtectionLines(options.termDictionary) : [];
  const antiAiToneLines = buildAntiAiToneLines(options.antiAiToneStrongEnabled);
  const safetyLine = options.outputSafetyEnabled
    ? '请避免泄露隐私信息、密钥样式内容与可能引发误解的绝对化表述。'
    : null;

  return [
    '你是中文表达优化助手。',
    styleLine,
    preserveLine,
    sceneLine,
    appendLine,
    safetyLine,
    ...antiAiToneLines,
    ...termLines,
    '不要编造事实，不扩展新观点，不添加免责声明。',
    '输出只返回润色后的正文。',
    '',
    '原文：',
    text,
  ]
    .filter(Boolean)
    .join('\n');
}

module.exports = {
  buildPrompt,
};
