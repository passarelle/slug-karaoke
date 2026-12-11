/* Lip sync paced by words: each word gets one mouth shape per syllable, held long enough to read,
   and the speech bubble reveals that word at the same moment. Three ways to keep time:
   start()      runs on its own estimate,
   boundary(ci) follows a voice that reports each word as it reaches it,
   timed(list)  follows exact word timings, e.g. from ElevenLabs. */
window.SlugTalk = function (text, setMouth, onWord, rate) {
  rate = rate || 1;
  const toks = []; const re = /\S+/g; let m;
  while ((m = re.exec(text))) toks.push({ at: m.index, w: m[0] });
  let inWord = [], plan = [], driven = false, dead = false;
  const clearWord = () => { inWord.forEach(clearTimeout); inWord = []; };
  const clearPlan = () => { plan.forEach(clearTimeout); plan = []; };
  const vowel = g => /oo|u|w/.test(g) ? 4 : /o/.test(g) ? 3 : /ee|ea|ie/.test(g) ? 2 : /[ai]/.test(g) ? 1 : 2;
  function shapes(w) {
    const s = w.toLowerCase().replace(/[^a-z']/g, ''), out = [];
    if (/^[mbp]/.test(s)) out.push(6); else if (/^[fv]/.test(s)) out.push(5); else if (/^(th|[ltdn])/.test(s)) out.push(7);
    (s.match(/[aeiouy]+/g) || []).forEach(g => out.push(vowel(g)));
    if (/[mbp]$/.test(s)) out.push(6);
    return out.length ? out : [7];
  }
  const est = w => (110 + 62 * w.replace(/[^\w']/g, '').length) / rate;
  const gapAfter = w => /[.!?]$/.test(w) ? 340 : /[,;:]$/.test(w) ? 200 : 50;
  function word(i, auto, d) {
    clearWord(); if (dead) return;
    if (i >= toks.length) { setMouth(0); return; }
    const t = toks[i], sh = shapes(t.w); d = d || est(t.w);
    const step = d / sh.length;
    onWord(t.at, i);
    sh.forEach((k, j) => inWord.push(setTimeout(() => setMouth(k), j * step)));
    inWord.push(setTimeout(() => setMouth(0), d));
    if (auto) inWord.push(setTimeout(() => word(i + 1, true), d + gapAfter(t.w)));
  }
  const total = toks.reduce((a, t) => a + est(t.w) + gapAfter(t.w), 0);
  return {
    total, toks,
    start() { word(0, true); },
    boundary(ci) { driven = true; const i = toks.findIndex(t => t.at + t.w.length > ci); word(i < 0 ? toks.length : i, false); },
    // times: [{start, dur}] in ms from now, one per word
    timed(times) { driven = true; clearPlan(); times.forEach((t, i) => plan.push(setTimeout(() => word(i, false, Math.max(90, t.dur)), t.start))); },
    stop() { dead = true; clearWord(); clearPlan(); setMouth(0); },
    get driven() { return driven; }
  };
};
