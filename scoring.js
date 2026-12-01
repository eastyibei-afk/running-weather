(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) Object.assign(root, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function scoreHour({ apparentTemp, precipProb, windSpeed } = {}) {
    const valid = value => typeof value === 'number' && Number.isFinite(value);
    const missing = [];
    let score = 100;
    if (valid(apparentTemp)) {
      if (apparentTemp < 10) score -= (10 - apparentTemp) * 4;
      if (apparentTemp > 20) score -= (apparentTemp - 20) * 5;
    } else missing.push('体感温度');
    if (valid(precipProb)) score -= precipProb * 0.6;
    else missing.push('降雨概率');
    if (valid(windSpeed)) score -= Math.max(0, windSpeed - 20);
    else missing.push('风速');
    score = Math.round(Math.max(0, Math.min(100, score)));
    const level = precipProb > 60 ? '不建议' : score >= 80 ? '推荐' : score >= 60 ? '可以' : score >= 40 ? '一般' : '不建议';
    const reasons = [];
    if (valid(precipProb) && precipProb > 60) reasons.push('降雨概率高');
    if (valid(apparentTemp) && apparentTemp < 10) reasons.push('体感偏冷');
    if (valid(apparentTemp) && apparentTemp > 20) reasons.push('体感偏热');
    if (valid(windSpeed) && windSpeed > 20) reasons.push('风较大');
    if (missing.length) reasons.unshift(`数据缺失：${missing.join('、')}`);
    return { score, level, reason: reasons.length ? reasons.join('、') : '天气舒适' };
  }
  function pickBest(hours) {
    if (!Array.isArray(hours) || !hours.length) return null;
    return hours.reduce((best, hour) => {
      if (!best || hour.score > best.score || (hour.score === best.score && String(hour.time) < String(best.time))) return hour;
      return best;
    }, null);
  }
  return { scoreHour, pickBest };
});
