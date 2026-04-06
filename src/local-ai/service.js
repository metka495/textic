const { buildPrompt } = require('./promptTemplates');
const { cleanup, dedupeCandidates, rankCandidates } = require('./postprocess');

const DEFAULT_STYLES = ['technical', 'concise', 'polite'];

function speedProfile(settings = {}, payload = {}) {
  const mode = payload?.speedMode || settings?.speedMode || 'balanced';
  const profiles = settings?.modelProfiles || {};
  const fromConfig = profiles[mode] || profiles.balanced;

  if (fromConfig) {
    return {
      mode,
      model: fromConfig.model || payload?.model || settings?.model || 'glm-4-flash',
      temperature: Number(fromConfig.temperature ?? 0.7),
      candidateCount: Number(fromConfig.candidateCount ?? 3),
    };
  }

  if (mode === 'fast') {
    return { mode, model: 'glm-4-flash', temperature: 0.55, candidateCount: 2 };
  }
  if (mode === 'quality') {
    return { mode, model: 'glm-4-plus', temperature: 0.8, candidateCount: 3 };
  }
  return { mode, model: payload?.model || settings?.model || 'glm-4-flash', temperature: 0.7, candidateCount: 3 };
}

async function runGlm({ baseUrl, apiKey, model, prompt, temperature }) {
  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GLM API ${res.status}: ${text}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return cleanup(content);
}

async function runWithRetry(task, retryCount) {
  let lastError;
  for (let i = 0; i <= retryCount; i += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function rewrite(payload) {
  const text = String(payload?.text || '').trim();
  if (!text) {
    return { ok: false, error: '请输入要润色的文本' };
  }

  const settings = payload?.settings || {};
  const provider = payload?.provider || settings?.provider || 'glm';
  const apiKey = String(payload?.apiKey || settings?.apiKey || '').trim();
  const baseUrl = payload?.baseUrl || settings?.baseUrl || 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
  const preserveLevel = payload?.preserveLevel || settings?.preserveLevel || 'medium';
  const retryCount = Number(payload?.rewriteRetryCount ?? settings?.rewriteRetryCount ?? 1);
  const profile = speedProfile(settings, payload);

  if (provider !== 'glm') {
    return { ok: false, error: '当前仅支持 GLM 提供方。' };
  }

  if (!apiKey) {
    return { ok: false, error: '请先在设置中填写 GLM API Key。' };
  }

  const scenePreset = payload?.scenePreset || settings?.scenePreset || 'general';
  const appendContext = payload?.appendContext || '';
  const termProtectionEnabled = !!(payload?.termProtectionEnabled ?? settings?.termProtectionEnabled);
  const termDictionary = Array.isArray(payload?.termDictionary)
    ? payload.termDictionary
    : Array.isArray(settings?.termDictionary)
      ? settings.termDictionary
      : [];
  const outputSafetyEnabled = !!(payload?.outputSafetyEnabled ?? settings?.outputSafetyEnabled ?? true);
  const antiAiToneStrongEnabled = !!(payload?.antiAiToneStrongEnabled ?? settings?.antiAiToneStrongEnabled ?? false);

  const styles = Array.isArray(payload?.styles) && payload.styles.length > 0
    ? payload.styles.slice(0, Math.max(1, profile.candidateCount || 3))
    : DEFAULT_STYLES.slice(0, Math.max(1, profile.candidateCount || 3));

  const tasks = styles.map(async (style) => {
    const prompt = buildPrompt(text, style, preserveLevel, {
      scenePreset,
      customScenes: Array.isArray(settings?.customScenes) ? settings.customScenes : [],
      appendContext,
      termProtectionEnabled,
      termDictionary,
      outputSafetyEnabled,
      antiAiToneStrongEnabled,
    });

    const content = await runWithRetry(
      () => runGlm({
        baseUrl,
        apiKey,
        model: payload?.model || profile.model,
        prompt,
        temperature: Number(payload?.temperature ?? profile.temperature),
      }),
      Math.max(0, retryCount),
    );

    return { style, content };
  });

  try {
    const raw = await Promise.all(tasks);
    const deduped = dedupeCandidates(raw).slice(0, 3);
    const ranked = rankCandidates(deduped, text, outputSafetyEnabled);

    return {
      ok: true,
      original: text,
      candidates: ranked.candidates,
      bestIndex: ranked.bestIndex,
      safetyFlags: ranked.safetyFlags,
      meta: {
        speedMode: profile.mode,
        model: payload?.model || profile.model,
        retryCount: Math.max(0, retryCount),
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: 'GLM 调用失败，请检查 API Key、模型名或套餐额度。',
      details: String(error?.message || error),
    };
  }
}

module.exports = {
  rewrite,
};
