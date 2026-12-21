/**
 * Vercel Serverless Function - 充电站API代理
 * GET /api/stations - 获取所有充电站状态
 */
const CHARGER_API_URL = 'https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo';
const APP_ID = '1ff95d3fcfe75503';
const CONCURRENCY_LIMIT = 8;

const STATION_CODES_20 = [
  '4GR00008480','4GR00008481','4GR00008482','4GR00008483','4GR00008484',
  '4GR00008485','4GR00008486','4GR00008487','4GR00008488','4GR00008489',
  '4GR00008490','4GR00008491','4GR00008492','4GR00008493','4GR00008495',
  '4GR00008496','4GR00008497','4GR00008498','4GR00008499','4GR00008500',
  '4GR00008501','4GR00008502','4GR00008503','4GR00008504','4GR00008505',
  '4GR00008506','4GR00008507','4GR00008508','4GR00008509','4GR00008510',
  '4GR00008511','4GR00008513','4GR00008514','4GR00008515','4GR00008516',
  '4GR00008517','4GR00008518','4GR00008519'
];

const STATION_CODES_10 = [
  '4GR00009480','4GR00009481','4GR00009482','4GR00009483','4GR00009484',
  '4GR00009485','4GR00009486','4GR00009487','4GR00009488','4GR00009489',
  '4GR00009490','4GR00009491','4GR00009492','4GR00009493','4GR00009494',
  '4GR00009496','4GR00009497','4GR00009498','4GR00009499','4GR00009501',
  '4GR00009502','4GR00009504','4GR00009507','4GR00009508','4GR00009509',
  '4GR00009510','4GR00009511','4GR00009512','4GR00009513','4GR00009516',
  '4GR00009517','4GR00009518','4GR00009519'
];

const ALL_CODES = [...STATION_CODES_20, ...STATION_CODES_10];

async function queryStation(code) {
  const body = JSON.stringify({
    code, parentCode: null,
    timestamp: Date.now(), app_id: APP_ID, sign: 'fake'
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(CHARGER_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      body, signal: controller.signal
    });
    clearTimeout(timeout);

    const result = await response.json();
    if (result.code === 200 && Array.isArray(result.data) && result.data.length > 0) {
      return {
        code, ports: result.data, total: result.data.length,
        free: result.data.filter(p => p.state === 1).length,
        busy: result.data.filter(p => p.state === 2).length
      };
    }
    return null;
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

async function batchQuery(codes) {
  const results = [];
  const executing = new Set();

  for (const code of codes) {
    const p = queryStation(code).then(r => { executing.delete(p); return r; });
    executing.add(p);
    results.push(p);
    if (executing.size >= CONCURRENCY_LIMIT) await Promise.race(executing);
  }

  return (await Promise.all(results)).filter(r => r !== null);
}

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const stations = await batchQuery(ALL_CODES);
    const stats = stations.reduce((acc, s) => ({
      total: acc.total + s.total, free: acc.free + s.free, busy: acc.busy + s.busy
    }), { total: 0, free: 0, busy: 0 });

    return res.status(200).json({
      code: 200, data: stations, stats, count: stations.length, timestamp: Date.now()
    });
  } catch (error) {
    return res.status(500).json({ code: 500, msg: '获取充电站状态失败', error: error.message });
  }
}
