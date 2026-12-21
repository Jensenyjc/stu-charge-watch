/**
 * 汕大充电桩 - 小程序版
 * 数据来源：微信云开发云函数 queryStations（服务端请求 wx.isfdz.com，不受域名白名单限制）
 * 离线兜底：utils/fallback.js 内嵌快照（由 build_fallback.py 从 public/data.json 生成）
 */
App({
  globalData: {
    cloudReady: false,   // 云开发环境是否初始化成功
    lang: 'zh',
    favorites: []
  },

  onLaunch: function () {
    // 初始化云开发（未开通云环境时 init 会抛异常，自动降级到内嵌快照）
    if (wx.cloud) {
      try {
        wx.cloud.init({ traceUser: false });
        this.globalData.cloudReady = true;
      } catch (e) {
        this.globalData.cloudReady = false;
      }
    }

    // 读取本地偏好
    try {
      const lang = wx.getStorageSync('stu_charger_lang');
      if (lang === 'zh' || lang === 'en') this.globalData.lang = lang;
      const favs = wx.getStorageSync('stu_charger_favs');
      if (Array.isArray(favs)) this.globalData.favorites = favs;
    } catch (e) {}

    // 静默记录一次访问（失败无影响）
    if (this.globalData.cloudReady) this.pingVisit();
  },

  pingVisit: function () {
    wx.cloud.callFunction({
      name: 'visitStats',
      data: { action: 'ping' },
      success: function () {},
      fail: function () {}
    });
  }
});
