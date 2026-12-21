/**
 * 国际化工具 - 与 Web 版 app.js 的 I18N 保持完全一致
 */
const I18N = {
  zh: {
    title: '汕大充电桩',
    statTotal: '总充电口',
    statFree: '空闲',
    statBusy: '占用',
    statStations: '站点数',
    loading: '正在加载充电桩数据...',
    loadError: '加载失败，请检查网络连接',
    retry: '重试',
    querying: '正在查询…',
    querySuccess: '刷新成功，数据更新于 ',
    queryFail: '查询失败，请重试',
    statusGreen: '充足',
    statusYellow: '紧张',
    statusRed: '已满',
    statusUnknown: '未知',
    portAvailable: ' 口可用',
    sortFreeAsc: '空闲最少↓',
    sortFreeDesc: '空闲最多↑',
    sortName: '按名称',
    favTitle: '收藏',
    modalTotal: '总充电口',
    modalFree: '空闲',
    modalBusy: '占用',
    portNumSuffix: '号',
    portOffline: '离线',
    areaDorm: '宿舍区',
    areaShared: '共用区',
    areaAcademic: '教学区',
    areaOther: '其他',
    liveQuery: '实时查询',
    liveQuerying: '查询中…',
    naValue: 'N/A',
    notQueried: '未查询',
    offlineTip: '当前为离线快照数据',
    statsToday: '今日访问',
    statsTotal: '累计访问',
    stats7d: '最近 7 天',
    welcomeTitle: '欢迎使用',
    welcomeFree: '本项目为开源项目，完全免费',
    welcomePrivacy: '不收集任何个人信息',
    welcomeOpen: '仅记录匿名访问量用于改进体验',
    welcomeStart: '开始使用',
    guideSkip: '跳过',
    guideNext: '下一步',
    guideDone: '完成'
  },
  en: {
    title: 'STU Chargers',
    statTotal: 'Total Ports',
    statFree: 'Free',
    statBusy: 'In Use',
    statStations: 'Stations',
    loading: 'Loading charger data...',
    loadError: 'Failed to load. Check your connection.',
    retry: 'Retry',
    querying: 'Querying…',
    querySuccess: 'Updated at ',
    queryFail: 'Query failed, retry',
    statusGreen: 'Available',
    statusYellow: 'Low',
    statusRed: 'Full',
    statusUnknown: 'Unknown',
    portAvailable: ' available',
    sortFreeAsc: 'Fewest Free↓',
    sortFreeDesc: 'Most Free↑',
    sortName: 'By Name',
    favTitle: 'Favorite',
    modalTotal: 'Total Ports',
    modalFree: 'Free',
    modalBusy: 'In Use',
    portNumSuffix: '',
    portOffline: 'Off',
    areaDorm: 'Dorm',
    areaShared: 'Shared',
    areaAcademic: 'Academic',
    areaOther: 'Other',
    liveQuery: 'Live Query',
    liveQuerying: 'Querying…',
    naValue: 'N/A',
    notQueried: 'Not queried',
    offlineTip: 'Offline snapshot data',
    statsToday: 'Today',
    statsTotal: 'Total',
    stats7d: 'Last 7 days',
    welcomeTitle: 'Welcome',
    welcomeFree: 'Open-source project, 100% free',
    welcomePrivacy: 'No personal data collected',
    welcomeOpen: 'Only anonymous visit counts for improvement',
    welcomeStart: 'Get Started',
    guideSkip: 'Skip',
    guideNext: 'Next',
    guideDone: 'Done'
  }
};

const STATION_NAMES = {
  zh: {
    '4GR00008495': '敬一书院 JY-1',
    '4GR00008489': '明德书院 MD-1',
    '4GR00008490': '明德书院 MD-2',
    '4GR00008498': '至诚书院 ZC-1',
    '4GR00008497': '至诚书院 ZC-2',
    '4GR00008480': '弘毅书院 HY-1',
    '4GR00008484': '弘毅书院 HY-2',
    '4GR00008485': '思源书院 SY-1',
    '4GR00008488': '运动场中路 YDC-1',
    '4GR00008493': '滑冰场 HBC-1',
    '4GR00008494': '滑冰场 HBC-2',
    '4GR00008491': '图书馆 TS-1',
    '4GR00008492': '文南楼 WN-1'
  },
  en: {
    '4GR00008495': 'Jingyi Hall JY-1',
    '4GR00008489': 'Mingde Hall MD-1',
    '4GR00008490': 'Mingde Hall MD-2',
    '4GR00008498': 'Zhicheng Hall ZC-1',
    '4GR00008497': 'Zhicheng Hall ZC-2',
    '4GR00008480': 'Hongyi Hall HY-1',
    '4GR00008484': 'Hongyi Hall HY-2',
    '4GR00008485': 'Siyuan Hall SY-1',
    '4GR00008488': 'Sports Field Middle Rd YDC-1',
    '4GR00008493': 'Ice Rink HBC-1',
    '4GR00008494': 'Ice Rink HBC-2',
    '4GR00008491': 'Library TS-1',
    '4GR00008492': 'Wennan Bldg WN-1'
  }
};

const AREA_MAP = {
  '弘毅书院': { zh: '共用区', en: 'Shared' },
  '思源书院': { zh: '共用区', en: 'Shared' },
  '滑冰场': { zh: '共用区', en: 'Shared' },
  '敬一书院': { zh: '宿舍区', en: 'Dorm' },
  '明德书院': { zh: '宿舍区', en: 'Dorm' },
  '至诚书院': { zh: '宿舍区', en: 'Dorm' },
  '图书馆': { zh: '教学区', en: 'Academic' },
  '文南楼': { zh: '教学区', en: 'Academic' },
  '运动场': { zh: '共用区', en: 'Shared' }
};

function t(lang, key) {
  return (I18N[lang] && I18N[lang][key]) || I18N.zh[key] || key;
}

function stationName(lang, code) {
  const names = STATION_NAMES[lang] || STATION_NAMES.zh;
  return names[code] || ('#' + String(code).replace('4GR0000', ''));
}

function getArea(lang, name) {
  for (const key in AREA_MAP) {
    if (name && name.indexOf(key) >= 0) {
      return AREA_MAP[key][lang] || AREA_MAP[key].zh;
    }
  }
  return t(lang, 'areaOther');
}

module.exports = {
  t: t,
  stationName: stationName,
  getArea: getArea
};
