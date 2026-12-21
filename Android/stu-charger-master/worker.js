// STU Charger API Proxy - Cloudflare Worker
// 部署到 Cloudflare Workers 后，前端可通过此代理实时查询充电桩数据
// 免费：100,000 请求/天

const CHARGER_API = 'https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo';
const APP_ID = '1ff95d3fcfe75503';

// 汕大13个充电站编号
const STU_STATIONS = [
  '4GR00008495', '4GR00008489', '4GR00008490', '4GR00008498',
  '4GR00008497', '4GR00008480', '4GR00008484', '4GR00008485',
  '4GR00008488', '4GR00008493', '4GR00008494', '4GR00008491',
  '4GR00008492'
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

export default {
  async fetch(request) {
    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    // GET / - 健康检查
    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(JSON.stringify({ status: 'ok', service: 'stu-charger-proxy' }), {
        headers: CORS_HEADERS,
      });
    }

    // GET /all - 查询所有站点（并行）
    if (url.pathname === '/all' && request.method === 'GET') {
      try {
        const results = await Promise.all(
          STU_STATIONS.map(code => queryStation(code))
        );
        const validResults = results.filter(r => r !== null);
        return new Response(JSON.stringify({
          code: 200,
          data: validResults,
          timestamp: Date.now(),
        }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ code: 500, msg: e.message }), {
          status: 500, headers: CORS_HEADERS,
        });
      }
    }

    // POST /query - 查询单个站点
    if (url.pathname === '/query' && request.method === 'POST') {
      try {
        const body = await request.json();
        const code = body.code;
        if (!code) {
          return new Response(JSON.stringify({ code: 400, msg: 'missing code' }), {
            status: 400, headers: CORS_HEADERS,
          });
        }
        const result = await queryStation(code);
        if (result) {
          return new Response(JSON.stringify({ code: 200, data: result }), {
            headers: CORS_HEADERS,
          });
        }
        return new Response(JSON.stringify({ code: 404, msg: 'station not found' }), {
          status: 404, headers: CORS_HEADERS,
        });
      } catch (e) {
        return new Response(JSON.stringify({ code: 500, msg: e.message }), {
          status: 500, headers: CORS_HEADERS,
        });
      }
    }

    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  },
};

async function queryStation(code) {
  try {
    const resp = await fetch(CHARGER_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      body: JSON.stringify({
        code,
        parentCode: null,
        timestamp: Date.now(),
        app_id: APP_ID,
        sign: 'fake',
      }),
    });
    const result = await resp.json();
    if (result.code === 200 && Array.isArray(result.data) && result.data.length > 0) {
      const ports = result.data;
      return {
        code,
        ports: ports.map((p, i) => ({ num: i + 1, state: p.state })),
        total: ports.length,
        free: ports.filter(p => p.state === 1).length,
        busy: ports.filter(p => p.state === 2).length,
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}
