const API_URL = 'https://api.open-meteo.com/v1/forecast?latitude=30.59&longitude=114.31&hourly=apparent_temperature,precipitation_probability,wind_speed_10m&timezone=Asia%2FShanghai&forecast_days=2';
const forecast = document.getElementById('forecast');
const status = document.getElementById('status');
const refresh = document.getElementById('refresh');

function shanghaiNow() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, hour: Number(values.hour) };
}
function display(value, unit) {
  return typeof value === 'number' && Number.isFinite(value) ? `${value}${unit}` : '数据缺失';
}
function render(data) {
  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time) || !hourly.time.length) throw new Error('天气数据格式不完整');
  const now = shanghaiNow();
  const tomorrow = new Date(`${now.date}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const dates = [now.date, tomorrow.toISOString().slice(0, 10)];
  const rows = hourly.time.map((time, i) => {
    const apparentTemp = hourly.apparent_temperature?.[i];
    const precipProb = hourly.precipitation_probability?.[i];
    const windSpeed = hourly.wind_speed_10m?.[i];
    return { time, apparentTemp, precipProb, windSpeed, ...scoreHour({ apparentTemp, precipProb, windSpeed }) };
  });
  forecast.replaceChildren();
  dates.forEach((date, dayIndex) => {
    [['早间', 5, 9], ['晚间', 17, 22]].forEach(([label, start, end]) => {
      const hours = rows.filter(row => row.time.slice(0, 10) === date && Number(row.time.slice(11, 13)) >= start && Number(row.time.slice(11, 13)) <= end);
      const isPast = row => date === now.date && Number(row.time.slice(11, 13)) < now.hour;
      const available = hours.filter(row => !isPast(row));
      const complete = available.filter(row => [row.apparentTemp, row.precipProb, row.windSpeed].every(value => typeof value === 'number' && Number.isFinite(value)));
      const best = pickBest(complete);
      const card = document.createElement('article');
      card.className = 'card';
      const heading = document.createElement('h2');
      heading.textContent = `${dayIndex ? '明天' : '今天'} · ${label}（${date}）`;
      const highlight = document.createElement('div');
      highlight.className = 'best';
      const title = document.createElement('strong');
      title.textContent = best ? `最佳出门时间 ${best.time.slice(11, 16)} · ${best.level}` : hours.length && !available.length ? '该时段已过' : '暂无完整天气数据';
      highlight.append(title);
      if (best) highlight.append(document.createTextNode(`体感 ${display(best.apparentTemp, '℃')}、降雨 ${display(best.precipProb, '%')}、风速 ${display(best.windSpeed, ' km/h')}，综合得分 ${best.score} 分。`));
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      const table = document.createElement('table');
      const head = table.createTHead().insertRow();
      ['时间', '体感温度', '降雨概率', '风速', '得分'].forEach(text => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = text; head.append(th); });
      const body = table.createTBody();
      hours.forEach(row => {
        const tr = body.insertRow();
        if (isPast(row)) tr.className = 'past';
        [row.time.slice(11, 16), display(row.apparentTemp, '℃'), display(row.precipProb, '%'), display(row.windSpeed, ' km/h'), `${row.score} · ${row.level}${row.reason.startsWith('数据缺失') ? '（数据缺失）' : ''}`].forEach(text => { tr.insertCell().textContent = text; });
      });
      wrap.append(table); card.append(heading, highlight, wrap); forecast.append(card);
    });
  });
}
const STORAGE_KEY = 'running-weather-last-forecast';
function formatTime(timestamp) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(timestamp));
}
function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && saved.data && Number.isFinite(saved.timestamp) ? saved : null;
  } catch (error) { return null; }
}
function saveWeather(data, timestamp) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ data, timestamp })); } catch (error) { /* 存储不可用时仍显示天气。 */ }
}
async function loadWeather() {
  refresh.disabled = true;
  status.textContent = '正在加载天气数据……';
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const offline = response.headers.get('X-Weather-Offline') === 'true';
    const timestamp = offline ? Number(response.headers.get('X-Weather-Cached-At')) : Date.now();
    if (!Number.isFinite(timestamp) || !timestamp) throw new Error('缓存时间无效');
    render(data);
    saveWeather(data, timestamp);
    status.textContent = `${offline ? '离线模式，数据更新于' : '数据更新于'} ${formatTime(timestamp)}`;
  } catch (error) {
    const saved = readSaved();
    try {
      if (!saved) throw error;
      render(saved.data);
      status.textContent = `离线模式，数据更新于 ${formatTime(saved.timestamp)}`;
    } catch (cacheError) { status.textContent = '天气加载失败，请检查网络后点击刷新重试。'; }
  } finally { refresh.disabled = false; }
}
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}
refresh.addEventListener('click', loadWeather);
loadWeather();
