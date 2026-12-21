/**
 * STU Charger Monitor - Backend Server
 * 汕头大学充电桩监控系统后端
 * 
 * 功能：API代理 + 静态文件服务
 * 解决前端直接调用充电桩API的CORS限制
 */

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 充电桩API配置
const CHARGER_API_URL = 'https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo';
const APP_ID = '1ff95d3fcfe75503';

// 并发控制常量
const CONCURRENCY_LIMIT = 8;

/** 充电站编号清单 */
const STATION_CODES_20 = [
  '4GR00008480', '4GR00008481', '4GR00008482', '4GR00008483', '4GR00008484',
  '4GR00008485', '4GR00008486', '4GR00008487', '4GR00008488', '4GR00008489',
  '4GR00008490', '4GR00008491', '4GR00008492', '4GR00008493', '4GR00008495',
  '4GR00008496', '4GR00008497', '4GR00008498', '4GR00008499', '4GR00008500',
  '4GR00008501', '4GR00008502', '4GR00008503', '4GR00008504', '4GR00008505',
  '4GR00008506', '4GR00008507', '4GR00008508', '4GR00008509', '4GR00008510',
  '4GR00008511', '4GR00008513', '4GR00008514', '4GR00008515', '4GR00008516',
  '4GR00008517', '4GR00008518', '4GR00008519'
];

const STATION_CODES_10 = [
  '4GR00009480', '4GR00009481', '4GR00009482', '4GR00009483', '4GR00009484',
  '4GR00009485', '4GR00009486', '4GR00009487', '4GR00009488', '4GR00009489',
  '4GR00009490', '4GR00009491', '4GR00009492', '4GR00009493', '4GR00009494',
  '4GR00009496', '4GR00009497', '4GR00009498', '4GR00009499', '4GR00009501',
  '4GR00009502', '4GR00009504', '4GR00009507', '4GR00009508', '4GR00009509',
  '4GR00009510', '4GR00009511', '4GR00009512', '4GR00009513', '4GR00009516',
  '4GR00009517', '4GR00009518', '4GR00009519'
];

/** 所有充电站编号 */
const ALL_STATION_CODES = [...STATION_CODES_20, ...STATION_CODES_10];

/** 已验证有效的充电站编号缓存 */
let validStationCodes = null;

// 中间件
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * 查询单个充电站状态
 * @param {string} code - 充电站编号
 * @returns {Promise<Object|null>} 充电站状态数据，无效站点返回null
 */
async function queryStation(code) {
  const timestamp = Date.now();
  const body = {
    code: code,
    parentCode: null,
    timestamp: timestamp,
    app_id: APP_ID,
    sign: 'fake'
  };

  try {
    const response = await fetch(CHARGER_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      return null;
    }

    const result = await response.json();

    // code=200且data非空数组表示有效站点
    if (result.code === 200 && Array.isArray(result.data) && result.data.length > 0) {
      return {
        code: code,
        ports: result.data,
        total: result.data.length,
        free: result.data.filter(port => port.state === 1).length,
        busy: result.data.filter(port => port.state === 2).length
      };
    }

    return null;
  } catch (error) {
    return null;
  }
}

/**
 * 并发控制执行批量查询
 * @param {string[]} codes - 编号数组
 * @param {number} concurrency - 最大并发数
 * @returns {Promise<Object[]>} 有效充电站列表
 */
async function batchQuery(codes, concurrency = CONCURRENCY_LIMIT) {
  const results = [];
  const executing = new Set();

  for (const code of codes) {
    const promise = queryStation(code).then(result => {
      executing.delete(promise);
      return result;
    });
    executing.add(promise);
    results.push(promise);

    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }

  const allResults = await Promise.all(results);
  return allResults.filter(r => r !== null);
}

/**
 * 扫描并缓存有效充电站编号
 * 首次启动时扫描所有可能编号，后续直接使用缓存
 * @returns {Promise<string[]>} 有效编号列表
 */
async function scanValidStations() {
  if (validStationCodes) {
    return validStationCodes;
  }

  console.log('[扫描] 开始扫描有效充电站编号...');
  const startTime = Date.now();
  const stations = await batchQuery(ALL_STATION_CODES);
  validStationCodes = stations.map(s => s.code);
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[扫描] 完成！发现 ${validStationCodes.length} 个有效站点，耗时 ${elapsed}s`);
  return validStationCodes;
}

// ===== API 路由 =====

/**
 * GET /api/stations
 * 获取所有有效充电站的状态
 * 首次调用会触发扫描
 */
app.get('/api/stations', async (req, res) => {
  try {
    const codes = await scanValidStations();
    const stations = await batchQuery(codes);

    // 计算总体统计
    const stats = stations.reduce((acc, s) => ({
      total: acc.total + s.total,
      free: acc.free + s.free,
      busy: acc.busy + s.busy
    }), { total: 0, free: 0, busy: 0 });

    res.json({
      code: 200,
      data: stations,
      stats: stats,
      count: stations.length,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('[错误] 获取充电站状态失败:', error.message);
    res.status(500).json({
      code: 500,
      msg: '获取充电站状态失败',
      error: error.message
    });
  }
});

/**
 * GET /api/station/:code
 * 获取单个充电站状态
 */
app.get('/api/station/:code', async (req, res) => {
  const { code } = req.params;
  try {
    const result = await queryStation(code);
    if (result) {
      res.json({ code: 200, data: result });
    } else {
      res.json({ code: 404, msg: '未找到该充电站' });
    }
  } catch (error) {
    res.status(500).json({ code: 500, msg: '查询失败', error: error.message });
  }
});

/**
 * POST /api/scan
 * 强制重新扫描有效充电站
 */
app.post('/api/scan', async (req, res) => {
  try {
    validStationCodes = null; // 清除缓存
    const codes = await scanValidStations();
    res.json({ code: 200, count: codes.length, stations: codes });
  } catch (error) {
    res.status(500).json({ code: 500, msg: '扫描失败', error: error.message });
  }
});

/**
 * SPA回退 - 所有未匹配路由返回index.html
 */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`\n⚡ 汕大充电桩监控系统已启动`);
  console.log(`📡 访问地址: http://localhost:${PORT}`);
  console.log(`🔌 待扫描站点: ${ALL_STATION_CODES.length} 个\n`);
});
