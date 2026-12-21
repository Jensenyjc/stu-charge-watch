/**
 * 汕大充电桩 - 主页面逻辑
 * 功能与 Web 版 public/app.js 对齐：
 * 站点列表 / 实时查询 / 详情弹窗 / 排序 / 收藏 / 中英文 / 访问统计
 */
const i18n = require('../../utils/i18n.js');
const fallback = require('../../utils/fallback.js');

const SORT_MODES = ['free-asc', 'free-desc', 'id'];
const SORT_LABEL_KEYS = ['sortFreeAsc', 'sortFreeDesc', 'sortName'];
const TITLE_TAPS_NEEDED = 10;

// 新手引导步骤定义（target 为 wxml 选择器，用于定位高亮）
const GUIDE_STEPS = [
  { target: '.live-btn', title: { zh: '实时查询', en: 'Live Query' }, desc: { zh: '点击这里，立即拉取全校充电桩的最新状态', en: 'Tap to fetch the latest status of all chargers' } },
  { target: '.stats-bar', title: { zh: '数据总览', en: 'Overview' }, desc: { zh: '一眼看清：总充电口、空闲、占用、站点数', en: 'At a glance: total ports, free, in-use, stations' } },
  { target: '.station-card', title: { zh: '站点卡片', en: 'Station Cards' }, desc: { zh: '绿=充足 · 黄=紧张 · 红=已满，点卡片看每个充电口', en: 'Green=free · Yellow=low · Red=full. Tap a card to see ports' } },
  { target: '.header-actions', title: { zh: '排序与语言', en: 'Sort & Language' }, desc: { zh: '切换排序方式，或中英文界面', en: 'Switch sort order, or Chinese / English' } },
  { target: '.fav-btn', title: { zh: '收藏常用桩', en: 'Favorite' }, desc: { zh: '点卡片右上角 ☆ 收藏常用桩，会置顶显示', en: 'Tap ☆ on a card to pin it to the top' } }
];

Page({
  data: {
    statusBarHeight: 20,
    headerHeight: 44,
    headerRightPadding: 14,
    lang: 'zh',
    T: {},                    // 当前语言文案表
    stations: [],             // 渲染用站点列表（含展示字段）
    stats: { total: '-', free: '-', busy: '-', stations: '-' },
    sortMode: 'free-asc',
    sortLabel: '空闲最少↓',
    querying: false,
    progressShow: false,
    progressWidth: 0,
    progressDone: false,
    progressError: false,
    progressStatus: '',
    isOffline: true,          // 是否显示离线快照提示
    snapshotTime: '',
    // 详情弹窗
    modalShow: false,
    modalTitle: '',
    modalStats: [],
    modalPorts: [],
    // 统计弹窗
    statsShow: false,
    statsLoading: true,
    statsData: null,
    statsError: '',
    // 首次声明 + 新手引导
    welcomeShow: false,
    guideShow: false,
    guide: { title: '', desc: '', isLast: false },
    spot: { left: 0, top: 0, width: 0, height: 0 },
    bubbleStyle: '',
    // 彩蛋
    easterEggShow: false,
    // 开源仓库地址
    repoUrl: 'https://github.com/aiuanrou-hub/stu-charger'
  },

  // ===== 生命周期 =====
  onLoad: function () {
    const app = getApp();
    this.favorites = app.globalData.favorites || [];
    this.lang = app.globalData.lang || 'zh';
    this.cloudReady = app.globalData.cloudReady;
    this.titleTapCount = 0;
    this.titleTapTimer = null;
    this.progressTimer = null;

    const sysInfo = wx.getSystemInfoSync();
    // 计算顶部右侧安全区：避开微信自带胶囊按钮
    let headerRightPadding = 14; // 默认 28rpx≈14px
    try {
      const menuButton = wx.getMenuButtonBoundingClientRect();
      if (menuButton && menuButton.left) {
        headerRightPadding = sysInfo.windowWidth - menuButton.left + 8;
      }
    } catch (e) {}
    this.setData({
      statusBarHeight: sysInfo.statusBarHeight || 20,
      headerRightPadding: headerRightPadding,
      lang: this.lang,
      T: this.buildT(this.lang)
    });

    // 内嵌快照做首屏（离线也能用）
    if (fallback && fallback.code === 200 && fallback.data && fallback.data.length > 0) {
      this.applyData(fallback.data, true);
      this.setData({
        isOffline: true,
        snapshotTime: this.formatTime(fallback.timestamp)
      });
    }

    // 云可用时自动拉实时数据
    if (this.cloudReady) {
      const that = this;
      setTimeout(function () { that.doQuery(true); }, 600);
    }

    // 首次进入：弹开源声明，确认后进入新手引导
    this.guideStep = 0;
    try {
      if (!wx.getStorageSync('stu_charger_onboarded')) {
        this.setData({ welcomeShow: true });
      }
    } catch (e) {}
  },

  onPullDownRefresh: function () {
    const that = this;
    this.doQuery(false, function () {
      wx.stopPullDownRefresh();
    });
  },

  buildT: function (lang) {
    const keys = ['title', 'statTotal', 'statFree', 'statBusy', 'statStations',
      'querying', 'querySuccess', 'queryFail', 'statusGreen', 'statusYellow',
      'statusRed', 'statusUnknown', 'portAvailable', 'sortFreeAsc', 'sortFreeDesc',
      'sortName', 'modalTotal', 'modalFree', 'modalBusy', 'portNumSuffix',
      'portOffline', 'liveQuery', 'liveQuerying', 'naValue', 'offlineTip',
      'statsToday', 'statsTotal', 'stats7d',
      'welcomeTitle', 'welcomeFree', 'welcomePrivacy', 'welcomeOpen', 'welcomeStart',
      'guideSkip', 'guideNext', 'guideDone'];
    const T = {};
    keys.forEach(function (k) { T[k] = i18n.t(lang, k); });
    return T;
  },

  // ===== 数据处理 =====
  applyData: function (rawStations, isFallback) {
    this.rawStations = rawStations;
    const stations = this.buildRenderList();
    let totalPorts = 0, totalFree = 0, totalBusy = 0;
    rawStations.forEach(function (s) {
      totalPorts += s.total || 0;
      totalFree += s.free || 0;
      totalBusy += s.busy || 0;
    });
    this.setData({
      stations: stations,
      isOffline: isFallback,
      stats: {
        total: totalPorts,
        free: totalFree,
        busy: totalBusy,
        stations: rawStations.length
      }
    });
  },

  updateData: function (liveStations) {
    // 与 Web 版 updateData 相同的合并逻辑
    const liveMap = {};
    liveStations.forEach(function (s) { liveMap[s.code] = s; });

    const base = this.rawStations || [];
    const merged = base.map(function (s) {
      const live = liveMap[s.code];
      if (live) {
        return {
          code: s.code, name: live.name || s.name,
          free: live.free, busy: live.busy, total: live.total, ports: live.ports
        };
      }
      return s;
    });
    // 补充云端返回但本地快照没有的站
    liveStations.forEach(function (s) {
      if (!merged.some(function (m) { return m.code === s.code; })) merged.push(s);
    });

    this.applyData(merged, false);
    this.setData({ snapshotTime: this.formatTime(Date.now()) });
  },

  buildRenderList: function () {
    const that = this;
    const lang = this.lang;
    const list = (this.rawStations || []).map(function (s) {
      const level = that.statusLevel(s.free, s.total);
      return {
        code: s.code,
        name: s.name,
        displayName: i18n.stationName(lang, s.code),
        subName: i18n.stationName(lang === 'zh' ? 'en' : 'zh', s.code),
        area: i18n.getArea(lang, i18n.stationName('zh', s.code)),
        free: s.free,
        busy: s.busy,
        total: s.total,
        ports: s.ports || [],
        level: level,
        badgeText: that.statusText(level),
        pct: s.total > 0 ? Math.round(s.free / s.total * 100) : 0,
        isFav: that.favorites.indexOf(s.code) >= 0
      };
    });

    // 排序：收藏优先（按收藏顺序），其余按 sortMode
    list.sort(function (a, b) {
      const aFav = a.isFav ? 0 : 1;
      const bFav = b.isFav ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;
      if (a.isFav && b.isFav) {
        return that.favorites.indexOf(a.code) - that.favorites.indexOf(b.code);
      }
      switch (that.data.sortMode) {
        case 'free-asc': return (a.free - b.free) || a.code.localeCompare(b.code);
        case 'free-desc': return (b.free - a.free) || a.code.localeCompare(b.code);
        default: return a.code.localeCompare(b.code);
      }
    });
    return list;
  },

  statusLevel: function (free, total) {
    if (!total) return 'red';
    if (free === 0) return 'red';
    if (free / total <= 0.25) return 'yellow';
    return 'green';
  },

  statusText: function (level) {
    const lang = this.lang;
    return {
      green: i18n.t(lang, 'statusGreen'),
      yellow: i18n.t(lang, 'statusYellow'),
      red: i18n.t(lang, 'statusRed')
    }[level] || i18n.t(lang, 'statusUnknown');
  },

  formatTime: function (ts) {
    if (!ts) return '--';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '--';
    const pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  },

  // ===== 实时查询 =====
  doQuery: function (silent, done) {
    const that = this;
    if (this.data.querying) { if (done) done(); return; }

    if (!this.cloudReady) {
      wx.showToast({ title: this.lang === 'zh' ? '云开发未初始化，仅离线数据' : 'Cloud not ready, offline only', icon: 'none' });
      if (done) done();
      return;
    }

    this.setData({
      querying: true,
      progressShow: !silent,
      progressWidth: 0,
      progressDone: false,
      progressError: false,
      progressStatus: silent ? '' : i18n.t(this.lang, 'querying')
    });

    if (!silent) {
      this.progressTimer = setInterval(function () {
        let w = that.data.progressWidth;
        if (w < 80) {
          that.setData({ progressWidth: Math.min(80, w + Math.random() * 15) });
        }
      }, 400);
    }

    wx.cloud.callFunction({
      name: 'queryStations',
      data: {},
      timeout: 30000,
      success: function (res) {
        clearInterval(that.progressTimer);
        const result = res.result;
        if (result && result.code === 200 && result.data && result.data.length > 0) {
          that.updateData(result.data);
          that.setData({
            querying: false,
            progressWidth: 100,
            progressDone: true,
            progressStatus: i18n.t(that.lang, 'querySuccess') + that.formatTime(Date.now())
          });
          if (!silent) {
            setTimeout(function () { that.setData({ progressShow: false }); }, 5000);
          }
        } else {
          that.queryFailed(silent);
        }
        if (done) done();
      },
      fail: function () {
        clearInterval(that.progressTimer);
        that.queryFailed(silent);
        if (done) done();
      }
    });
  },

  queryFailed: function (silent) {
    const that = this;
    this.setData({
      querying: false,
      progressWidth: 100,
      progressError: true,
      progressStatus: silent ? '' : i18n.t(this.lang, 'queryFail')
    });
    if (silent) {
      this.setData({ progressShow: false });
    } else {
      setTimeout(function () { that.setData({ progressShow: false }); }, 4000);
    }
  },

  onLiveQuery: function () {
    this.doQuery(false);
  },

  // ===== 排序 / 语言 =====
  onToggleSort: function () {
    const idx = SORT_MODES.indexOf(this.data.sortMode);
    const next = (idx + 1) % SORT_MODES.length;
    this.setData({
      sortMode: SORT_MODES[next],
      sortLabel: i18n.t(this.lang, SORT_LABEL_KEYS[next])
    });
    if (this.rawStations) {
      this.setData({ stations: this.buildRenderList() });
    }
  },

  onToggleLang: function () {
    this.lang = this.lang === 'zh' ? 'en' : 'zh';
    try { wx.setStorageSync('stu_charger_lang', this.lang); } catch (e) {}
    const app = getApp();
    app.globalData.lang = this.lang;

    const idx = SORT_MODES.indexOf(this.data.sortMode);
    this.setData({
      lang: this.lang,
      T: this.buildT(this.lang),
      sortLabel: i18n.t(this.lang, SORT_LABEL_KEYS[idx])
    });
    if (this.rawStations) {
      this.setData({ stations: this.buildRenderList() });
    }
  },

  // ===== 收藏 =====
  onToggleFav: function (e) {
    const code = e.currentTarget.dataset.code;
    const idx = this.favorites.indexOf(code);
    if (idx >= 0) this.favorites.splice(idx, 1);
    else this.favorites.unshift(code);
    try { wx.setStorageSync('stu_charger_favs', this.favorites); } catch (e2) {}
    getApp().globalData.favorites = this.favorites;
    this.setData({ stations: this.buildRenderList() });
  },

  // ===== 详情弹窗 =====
  onOpenModal: function (e) {
    const code = e.currentTarget.dataset.code;
    const station = (this.rawStations || []).find(function (s) { return s.code === code; });
    if (!station) return;

    const lang = this.lang;
    const T = this.data.T;
    const ports = (station.ports || []).map(function (p) {
      let dotClass = 'offline', stateText = T.portOffline;
      if (p.state === 1) { dotClass = 'free'; stateText = '✓'; }
      else if (p.state === 2) { dotClass = 'busy'; stateText = '✕'; }
      return { num: p.num, dotClass: dotClass, stateText: stateText };
    });

    this.setData({
      modalShow: true,
      modalTitle: i18n.stationName(lang, code),
      modalStats: [
        { label: T.modalTotal, value: station.total },
        { label: T.modalFree, value: station.free },
        { label: T.modalBusy, value: station.busy }
      ],
      modalPorts: ports
    });
  },

  onCloseModal: function () {
    this.setData({ modalShow: false });
  },

  noop: function () {},

  // ===== 访问统计（彩蛋：连点标题 10 次）=====
  onTitleTap: function () {
    const that = this;
    this.titleTapCount++;
    clearTimeout(this.titleTapTimer);
    this.titleTapTimer = setTimeout(function () { that.titleTapCount = 0; }, 2000);

    if (this.titleTapCount >= TITLE_TAPS_NEEDED) {
      this.titleTapCount = 0;
      this.openStats();
    }
  },

  openStats: function () {
    const that = this;
    this.setData({ statsShow: true, statsLoading: true, statsData: null, statsError: '' });

    if (!this.cloudReady) {
      this.setData({ statsLoading: false, statsError: '云开发未初始化' });
      return;
    }

    wx.cloud.callFunction({
      name: 'visitStats',
      data: { action: 'stats' },
      success: function (res) {
        const r = res.result;
        if (r && r.ok) {
          const days = r.last7days || [];
          let maxCount = 1;
          days.forEach(function (d) { if (d.count > maxCount) maxCount = d.count; });
          const bars = days.map(function (d) {
            return {
              date: d.date.slice(5),
              count: d.count,
              heightPct: Math.round(d.count / maxCount * 100)
            };
          });
          that.setData({
            statsLoading: false,
            statsData: { today: r.today, total: r.total, bars: bars }
          });
        } else {
          that.setData({ statsLoading: false, statsError: (r && r.error) || '查询失败' });
        }
      },
      fail: function () {
        that.setData({ statsLoading: false, statsError: '网络错误' });
      }
    });
  },

  onCloseStats: function () {
    this.setData({ statsShow: false });
  },

  // ===== 首次声明 + 新手引导 =====
  onStartGuide: function () {
    // 关闭声明弹窗，开启引导
    this.setData({ welcomeShow: false });
    this.guideStep = 0;
    this.showGuideStep(0);
  },

  showGuideStep: function (index) {
    const that = this;
    if (index >= GUIDE_STEPS.length) {
      this.finishGuide();
      return;
    }
    const step = GUIDE_STEPS[index];
    const lang = this.lang;
    // 先显示气泡，再定位高亮框
    this.setData({
      guideShow: true,
      guide: {
        title: step.title[lang] || step.title.zh,
        desc: step.desc[lang] || step.desc.zh,
        isLast: index === GUIDE_STEPS.length - 1
      }
    });
    // 延迟一帧，等 guide 遮罩渲染后再测量目标元素位置
    setTimeout(function () {
      wx.createSelectorQuery().in(that).select(step.target).boundingClientRect(function (rect) {
        if (!rect) { that.finishGuide(); return; }
        const pad = 8;
        const spot = {
          left: Math.max(8, rect.left - pad),
          top: Math.max(8, rect.top - pad),
          width: rect.width + pad * 2,
          height: rect.height + pad * 2
        };
        that.setData({ spot: spot });
        that.placeBubble(spot, rect);
      }).exec();
    }, 80);
  },

  placeBubble: function (spot, rect) {
    const sys = wx.getSystemInfoSync();
    const screenH = sys.windowHeight || 667;
    const screenW = sys.windowWidth || 375;
    // 气泡宽约 320px（尽量贴近 560rpx），高约 180px
    const bubbleW = Math.min(320, screenW - 24);
    const bubbleH = 180;
    const gap = 20;
    let left = Math.max(12, (screenW - bubbleW) / 2);
    let top;
    // 目标在屏幕上半部 → 气泡放下方；否则放上方
    if (rect.top < screenH / 2) {
      top = rect.bottom + gap;
    } else {
      top = rect.top - bubbleH - gap;
    }
    // 越界回缩：气泡底部超出屏幕则往上贴；顶部越界则往下贴
    if (top + bubbleH > screenH - 12) top = screenH - bubbleH - 12;
    if (top < 12) top = 12;
    this.setData({
      bubbleStyle: 'left:' + left + 'px;top:' + top + 'px;width:' + bubbleW + 'px;'
    });
  },

  onNextGuide: function () {
    this.guideStep = (this.guideStep || 0) + 1;
    this.showGuideStep(this.guideStep);
  },

  onSkipGuide: function () {
    this.finishGuide();
  },

  finishGuide: function () {
    this.setData({ guideShow: false, welcomeShow: false });
    try { wx.setStorageSync('stu_charger_onboarded', true); } catch (e) {}
  },

  // ===== 彩蛋 =====
  onOpenEasterEgg: function () {
    this.setData({ easterEggShow: true });
  },

  onCloseEasterEgg: function () {
    this.setData({ easterEggShow: false });
  },

  // 打开开源仓库（复制链接到剪贴板）
  onOpenRepo: function () {
    const url = this.data.repoUrl;
    wx.setClipboardData({
      data: url,
      success: function () {
        wx.showToast({ title: '链接已复制', icon: 'none' });
      }
    });
  }
});
