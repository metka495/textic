function cleanup(text) {
  return String(text || '')
    .replace(/^```[\s\S]*?\n/, '')
    .replace(/```$/m, '')
    .trim();
}

function dedupeCandidates(candidates) {
  const seen = new Set();
  const out = [];

  for (const item of candidates) {
    const norm = String(item.content || '').replace(/\s+/g, ' ').trim();
    if (!norm || seen.has(norm)) {
      continue;
    }
    seen.add(norm);
    out.push(item);
  }

  return out;
}

function detectSafetyFlags(text) {
  const content = String(text || '');
  const flags = [];

  if (/\b[A-Za-z0-9_\-]{20,}\b/.test(content)) {
    flags.push('疑似密钥样式');
  }
  if (/1\d{10}/.test(content)) {
    flags.push('疑似手机号');
  }
  if (/\b\d{17}[\dXx]\b/.test(content)) {
    flags.push('疑似身份证号');
  }

  return flags;
}

function scoreCandidate({ original, rewritten, flags = [] }) {
  const originalText = String(original || '');
  const rewrittenText = String(rewritten || '');
  if (!rewrittenText) {
    return -999;
  }

  const lenGap = Math.abs(rewrittenText.length - originalText.length);
  const punctuationBonus = /[。！？]$/.test(rewrittenText) ? 4 : 0;
  const densePenalty = rewrittenText.length > 280 ? -6 : 0;
  const safetyPenalty = flags.length * 8;

  return 100 - Math.min(lenGap, 40) + punctuationBonus + densePenalty - safetyPenalty;
}

function rankCandidates(candidates, original, outputSafetyEnabled = true) {
  const normalized = candidates.map((item) => {
    const flags = outputSafetyEnabled ? detectSafetyFlags(item.content) : [];
    return {
      ...item,
      flags,
      score: scoreCandidate({ original, rewritten: item.content, flags }),
    };
  });

  normalized.sort((a, b) => b.score - a.score);

  return {
    candidates: normalized,
    bestIndex: normalized.length > 0 ? 0 : -1,
    safetyFlags: normalized.flatMap((item) => item.flags || []),
  };
}

module.exports = {
  cleanup,
  dedupeCandidates,
  detectSafetyFlags,
  scoreCandidate,
  rankCandidates,
};
