/**
 * 云函数 queryStations
 * 在服务端并发查询汕大 13 个充电站实时状态
 * 云函数不受小程序域名白名单限制，可直接请求 wx.isfdz.com
 * 返回格式与 Render 代理 /all 一致: { code: 200, data: [...], timestamp }
 */
const https = require('https');

const CHARGER_API_HOST = 'wx.isfdz.com';
const CHARGER_API_PATH = '/api/equi/afterProtocol/getLineInfo';
const APP_ID = '1ff95d3fcfe75503';

const STU_STATIONS = [
  { code: '4GR00008495', name: '敬一书院 JY-1' },
  { code: '4GR00008489', name: '明德书院 MD-1' },
  { code: '4GR00008490', name: '明德书院 MD-2' },
  { code: '4GR00008498', name: '至诚书院 ZC-1' },
  { code: '4GR00008497', name: '至诚书院 ZC-2' },
  { code: '4GR00008480', name: '弘毅书院 HY-1' },
  { code: '4GR00008484', name: '弘毅书院 HY-2' },
  { code: '4GR00008485', name: '思源书院 SY-1' },
  { code: '4GR00008488', name: '运动场中路 YDC-1' },
  { code: '4GR00008493', name: '滑冰场 HBC-1' },
  { code: '4GR00008494', name: '滑冰场 HBC-2' },
  { code: '4GR00008491', name: '图书馆 TS-1' },
  { code: '4GR00008492', name: '文南楼 WN-1' }
];

function queryStation(station) {
  return new Promise(function (resolve) {
    const body = JSON.stringify({
      code: station.code,
      parentCode: null,
      timestamp: Date.now(),
      app_id: APP_ID,
      sign: 'fake' // 上游接口不校验 sign
    });

    const req = https.request({
      hostname: CHARGER_API_HOST,
      path: CHARGER_API_PATH,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 8000
    }, function (res) {
      let raw = '';
      res.on('data', function (chunk) { raw += chunk; });
      res.on('end', function () {
        try {
          const result = JSON.parse(raw);
          if (result.code === 200 && Array.isArray(result.data) && result.data.length > 0) {
            const ports = result.data;
            resolve({
              code: station.code,
              name: station.name,
              ports: ports.map(function (p, i) {
                return { num: p.num != null ? p.num : i + 1, state: p.state };
              }),
              total: ports.length,
              free: ports.filter(function (p) { return p.state === 1; }).length,
              busy: ports.filter(function (p) { return p.state === 2; }).length,
              ok: true
            });
          } else {
            resolve({ code: station.code, name: station.name, ok: false });
          }
        } catch (e) {
          resolve({ code: station.code, name: station.name, ok: false });
        }
      });
    });

    req.on('error', function () {
      resolve({ code: station.code, name: station.name, ok: false });
    });
    req.on('timeout', function () {
      req.destroy();
      resolve({ code: station.code, name: station.name, ok: false });
    });

    req.write(body);
    req.end();
  });
}

// 云函数入口
exports.main = async function () {
  const results = await Promise.all(STU_STATIONS.map(queryStation));
  const valid = results.filter(function (r) { return r.ok; });

  return {
    code: 200,
    data: valid,
    timestamp: Date.now(),
    failed: results.length - valid.length
  };
};
