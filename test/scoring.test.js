const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scoreHour, pickBest } = require('../scoring.js');
const score = (apparentTemp, precipProb = 0, windSpeed = 5) => scoreHour({ apparentTemp, precipProb, windSpeed });
test('舒适温度满分', () => { assert.equal(score(10).score, 100); assert.equal(score(20).score, 100); });
test('低温和高温扣分', () => { assert.equal(score(5).score, 80); assert.equal(score(25).score, 75); });
test('高降雨概率强制不建议', () => { assert.equal(score(15, 61).level, '不建议'); assert.equal(score(15, 60).level, '可以'); });
test('分数夹取并四舍五入', () => { assert.equal(score(-100, 100, 100).score, 0); assert.equal(score(15, -20).score, 100); assert.equal(score(15, 1).score, 99); });
test('缺失字段安全处理', () => { const result = scoreHour({ apparentTemp: null, precipProb: undefined, windSpeed: 5 }); assert.equal(result.score, 100); assert.match(result.reason, /数据缺失.*体感温度.*降雨概率/); assert.match(scoreHour().reason, /风速/); });
test('风速扣分', () => assert.equal(score(15, 0, 25).score, 95));
test('同分取较早时间', () => { const early = { time: '2026-12-02T05:00', score: 90 }; assert.equal(pickBest([{ time: '2026-12-02T06:00', score: 90 }, early]), early); assert.equal(pickBest([]), null); });

test('原因说明天气条件', () => { assert.equal(score(15).reason, '天气舒适'); assert.equal(score(5, 80, 25).reason, '降雨概率高、体感偏冷、风较大'); assert.equal(score(25).reason, '体感偏热'); });
