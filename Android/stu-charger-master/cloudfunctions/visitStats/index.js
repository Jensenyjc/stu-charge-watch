/**
 * 云函数 visitStats
 * 记录小程序访问并返回最近 7 天访问统计
 * 使用云数据库集合 visit_logs（首次需在云开发控制台手动创建该集合）
 *
 * 入参:
 *   event.action = 'ping'  -> 记录一次访问，返回今日/总量
 *   event.action = 'stats' -> 返回今日、总量、最近7天明细
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

const COLLECTION = 'visit_logs';

function dateStr(offsetDays) {
  // 东八区日期
  const d = new Date(Date.now() + 8 * 3600 * 1000 - (offsetDays || 0) * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

async function getTotal() {
  const agg = await db.collection(COLLECTION).aggregate()
    .group({ _id: null, total: $.sum('$count') })
    .end();
  return (agg.list[0] && agg.list[0].total) || 0;
}

exports.main = async function (event) {
  const action = (event && event.action) || 'ping';
  const col = db.collection(COLLECTION);
  const today = dateStr(0);

  try {
    if (action === 'ping') {
      // 按日 upsert
      const found = await col.where({ date: today }).limit(1).get();
      let todayCount;
      if (found.data.length > 0) {
        await col.doc(found.data[0]._id).update({ data: { count: _.inc(1) } });
        todayCount = found.data[0].count + 1;
      } else {
        await col.add({ data: { date: today, count: 1 } });
        todayCount = 1;
      }
      const total = await getTotal();
      return { ok: true, today: todayCount, total: total };
    }

    // action === 'stats'
    const days = [];
    for (let i = 6; i >= 0; i--) {
      days.push(dateStr(i));
    }
    const rows = await col.where({ date: _.in(days) }).get();
    const map = {};
    rows.data.forEach(function (r) { map[r.date] = r.count; });

    const last7days = days.map(function (d) {
      return { date: d, count: map[d] || 0 };
    });
    const total = await getTotal();

    return {
      ok: true,
      today: map[today] || 0,
      total: total,
      last7days: last7days,
      total7d: last7days.reduce(function (s, d) { return s + d.count; }, 0)
    };
  } catch (e) {
    // 集合不存在等异常时优雅降级
    return {
      ok: false,
      error: String((e && e.message) || e),
      today: 0, total: 0, last7days: [], total7d: 0
    };
  }
};
