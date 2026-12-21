/**
 * STU Charger Monitor - 内嵌数据版 + 中英文切换
 * 数据由 generate_snapshot.py → embedded_data.js 生成
 * 无需任何网络请求，打开即用
 */
(function () {
  'use strict';

  var stations = [];
  var sortMode = 'free-asc';
  var snapshotData = null;
  var favorites = [];
  var lang = 'zh'; // 默认中文
  var isQuerying = false;

  // ===== 代理服务器配置 =====
  var PROXY_URL = 'https://stu-charger-proxy.onrender.com';

  var $ = function(id) { return document.getElementById(id); };

  // ===== 国际化 =====
  var I18N = {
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
      sortDefault: '空闲优先',
      favTitle: '收藏',
      modalTotal: '总充电口',
      modalFree: '空闲',
      modalBusy: '占用',
      modalStationPrefix: '充电站 ',
      portNumSuffix: '号',
      portOffline: '离线',
      areaDorm: '宿舍区',
      areaShared: '共用区',
      areaAcademic: '教学区',
      areaOther: '其他',
      stationNames: {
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
      liveQuery: '实时查询',
      liveQuerying: '查询中…',
      naValue: 'N/A',
      notQueried: '未查询'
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
      sortDefault: 'Free First',
      favTitle: 'Favorite',
      modalTotal: 'Total Ports',
      modalFree: 'Free',
      modalBusy: 'In Use',
      modalStationPrefix: 'Station ',
      portNumSuffix: '',
      portOffline: 'Off',
      areaDorm: 'Dorm',
      areaShared: 'Shared',
      areaAcademic: 'Academic',
      areaOther: 'Other',
      stationNames: {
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
      },
      liveQuery: 'Live Query',
      liveQuerying: 'Querying…',
      naValue: 'N/A',
      notQueried: 'Not queried'
    }
  };

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || (I18N['zh'][key]) || key;
  }

  function getStationName(code) {
    var names = I18N[lang] && I18N[lang].stationNames;
    if (names && names[code]) return names[code];
    // 回退到数据中的 name 字段
    for (var i = 0; i < stations.length; i++) {
      if (stations[i].code === code && stations[i].name) {
        return stations[i].name;
      }
    }
    return '#' + code.replace('4GR0000', '');
  }

  // ===== 语言切换 =====
  var LANG_KEY = 'stu_charger_lang';

  function loadLang() {
    try {
      var saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'zh') {
        lang = saved;
      }
    } catch(e) {}
  }

  function saveLang() {
    try { localStorage.setItem(LANG_KEY, lang); } catch(e) {}
  }

  function toggleLang() {
    lang = lang === 'zh' ? 'en' : 'zh';
    saveLang();
    applyLang();
  }

  function applyLang() {
    // 更新按钮文字
    $('langBtn').textContent = lang === 'zh' ? 'EN' : '中文';

    // 更新所有 data-i18n 元素
    var els = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-i18n');
      els[i].textContent = t(key);
    }

    // 更新排序标签
    var sortLabels = [t('sortFreeAsc'), t('sortFreeDesc'), t('sortName')];
    var modes = ['free-asc', 'free-desc', 'id'];
    var idx = modes.indexOf(sortMode);
    document.querySelector('.sort-label').textContent = sortLabels[idx];

    // 重新渲染卡片和统计栏
    if (stations.length > 0) {
      renderAll(snapshotData);
    }
  }

  // ===== 收藏功能（localStorage 持久化）=====
  var FAV_KEY = 'stu_charger_favs';

  function loadFavorites() {
    try {
      var raw = localStorage.getItem(FAV_KEY);
      favorites = raw ? JSON.parse(raw) : [];
    } catch(e) {
      favorites = [];
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    } catch(e) {}
  }

  function isFav(code) {
    return favorites.indexOf(code) >= 0;
  }

  function toggleFav(code) {
    var idx = favorites.indexOf(code);
    if (idx >= 0) {
      favorites.splice(idx, 1);
    } else {
      favorites.unshift(code);
    }
    saveFavorites();
    renderStations();
  }

  function formatTime(ts) {
    if (!ts) return '--';
    var d = new Date(typeof ts === 'number' && ts > 1e12 ? ts : ts);
    if (isNaN(d.getTime())) return '--';
    var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
    return (d.getMonth()+1) + '/' + d.getDate() + ' ' +
           pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  // 区域分组
  var AREA_MAP = {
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

  function getArea(name) {
    for (var key in AREA_MAP) {
      if (name && name.indexOf(key) >= 0) return AREA_MAP[key][lang] || AREA_MAP[key].zh;
    }
    return t('areaOther');
  }

  function getStatusLevel(free, total) {
    if (free === 0) return 'red';
    if (free / total <= 0.25) return 'yellow';
    return 'green';
  }

  function getStatusText(level) {
    return {
      green: t('statusGreen'),
      yellow: t('statusYellow'),
      red: t('statusRed')
    }[level] || t('statusUnknown');
  }

  function renderNAState(data) {
    // 从内嵌数据提取站点列表，但数值设为 N/A 状态
    stations = (data.data || []).map(function(s) {
      return { code: s.code, name: s.name, free: -1, busy: -1, total: -1, ports: s.ports || [] };
    });
    snapshotData = null;

    $('loading').style.display = 'none';
    $('error').style.display = 'none';
    $('stationGrid').style.display = '';

    $('statTotal').textContent = t('naValue');
    $('statFree').textContent = t('naValue');
    $('statBusy').textContent = t('naValue');
    $('statStations').textContent = stations.length;
    // N/A 状态用灰色
    $('statTotal').style.color = 'var(--gray-500)';
    $('statFree').style.color = 'var(--gray-500)';
    $('statBusy').style.color = 'var(--gray-500)';

    renderStations();
  }

  function renderAll(data) {
    snapshotData = data;
    stations = data.data || [];

    $('loading').style.display = 'none';
    $('error').style.display = 'none';
    $('stationGrid').style.display = '';

    var totalFree = 0, totalBusy = 0, totalPorts = 0;
    stations.forEach(function(s) {
      totalFree += s.free;
      totalBusy += s.busy;
      totalPorts += s.total;
    });

    $('statTotal').textContent = totalPorts;
    $('statFree').textContent = totalFree;
    $('statBusy').textContent = totalBusy;
    $('statStations').textContent = stations.length;
    // 清除 N/A 样式
    $('statTotal').style.color = '';
    $('statFree').style.color = '';
    $('statBusy').style.color = '';

    renderStations();
  }

  function renderStations() {
    var sorted = stations.slice().sort(function(a, b) {
      var aFav = isFav(a.code) ? 0 : 1;
      var bFav = isFav(b.code) ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;

      if (isFav(a.code) && isFav(b.code)) {
        return favorites.indexOf(a.code) - favorites.indexOf(b.code);
      }

      switch (sortMode) {
        case 'free-asc': return a.free - b.free || a.code.localeCompare(b.code);
        case 'free-desc': return b.free - a.free || a.code.localeCompare(b.code);
        case 'id':
        default: return a.code.localeCompare(b.code);
      }
    });

    var grid = $('stationGrid');
    grid.innerHTML = '';
    var frag = document.createDocumentFragment();

    sorted.forEach(function(station) {
      var isNA = station.free === -1;
      var level = isNA ? 'na' : getStatusLevel(station.free, station.total);
      var pct = isNA ? 0 : (station.total > 0 ? (station.free / station.total * 100) : 0);
      var faved = isFav(station.code);

      var area = getArea(station.name);
      var displayName = getStationName(station.code);
      var freeText = isNA ? t('naValue') : station.free;
      var totalText = isNA ? t('naValue') : station.total;
      var badgeText = isNA ? t('notQueried') : getStatusText(level);
      var badgeClass = isNA ? 'badge-na' : 'badge-' + level;

      var card = document.createElement('div');
      card.className = 'station-card status-' + level + (faved ? ' fav-card' : '');
      card.innerHTML =
        '<div class="card-header">' +
          '<span class="card-id">' + displayName + '</span>' +
          '<div class="card-actions">' +
            '<button class="fav-btn' + (faved ? ' faved' : '') + '" data-code="' + station.code + '" title="' + t('favTitle') + '">' +
              (faved ? '★' : '☆') +
            '</button>' +
            '<span class="card-badge ' + badgeClass + '">' + badgeText + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="card-area">' + area + '</div>' +
        '<div class="card-availability">' +
          '<span class="card-free-count">' + freeText + '</span>' +
          '<span class="card-total-count">/ ' + totalText + t('portAvailable') + '</span>' +
        '</div>' +
        '<div class="progress-bar">' +
          '<div class="progress-fill" style="width:' + pct + '%"></div>' +
        '</div>';

      var favBtn = card.querySelector('.fav-btn');
      favBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleFav(station.code);
      });

      card.addEventListener('click', function() { openModal(station); });
      frag.appendChild(card);
    });

    grid.appendChild(frag);
  }

  function openModal(station) {
    var isNA = station.free === -1;
    var displayName = getStationName(station.code);
    $('modalTitle').textContent = displayName;

    var totalText = isNA ? t('naValue') : station.total;
    var freeText = isNA ? t('naValue') : station.free;
    var busyText = isNA ? t('naValue') : station.busy;

    $('modalStats').innerHTML =
      '<div class="modal-stat">' +
        '<span class="modal-stat-number" style="color:var(--gray-700)">' + totalText + '</span>' +
        '<span class="modal-stat-label">' + t('modalTotal') + '</span>' +
      '</div>' +
      '<div class="modal-stat">' +
        '<span class="modal-stat-number" style="color:var(--gray-700)">' + freeText + '</span>' +
        '<span class="modal-stat-label">' + t('modalFree') + '</span>' +
      '</div>' +
      '<div class="modal-stat">' +
        '<span class="modal-stat-number" style="color:var(--gray-700)">' + busyText + '</span>' +
        '<span class="modal-stat-label">' + t('modalBusy') + '</span>' +
      '</div>';

    var portGrid = $('portGrid');
    portGrid.innerHTML = '';
    station.ports.forEach(function(port) {
      var dotClass = 'offline';
      var stateText = t('portOffline');
      if (!isNA) {
        if (port.state === 1) { dotClass = 'free'; stateText = '✓'; }
        else if (port.state === 2) { dotClass = 'busy'; stateText = '✕'; }
      } else {
        stateText = '?';
      }

      var el = document.createElement('div');
      el.className = 'port-item';
      el.innerHTML =
        '<div class="port-dot ' + dotClass + '">' + stateText + '</div>' +
        '<span class="port-number">' + port.num + t('portNumSuffix') + '</span>';
      portGrid.appendChild(el);
    });

    $('modalOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    $('modalOverlay').classList.remove('active');
    document.body.style.overflow = '';
  }

  function toggleSort() {
    var modes = ['free-asc', 'free-desc', 'id'];
    var labels = [t('sortFreeAsc'), t('sortFreeDesc'), t('sortName')];
    var idx = modes.indexOf(sortMode);
    idx = (idx + 1) % modes.length;
    sortMode = modes[idx];
    document.querySelector('.sort-label').textContent = labels[idx];
    if (stations.length > 0) renderStations();
  }

  // ===== Toast 提示 =====
  var toastTimer = null;
  function showToast(msg, duration) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() {
      el.classList.remove('visible');
    }, duration || 2500);
  }

  // ===== 实时查询 =====
  var STU_CODES = [
    '4GR00008495', '4GR00008489', '4GR00008490', '4GR00008498',
    '4GR00008497', '4GR00008480', '4GR00008484', '4GR00008485',
    '4GR00008488', '4GR00008493', '4GR00008494', '4GR00008491',
    '4GR00008492'
  ];

  function _doQuery() {
    if (isQuerying) return;
    isQuerying = true;

    var btn = $('liveBtn');
    var labelEl = btn.querySelector('[data-i18n="liveQuery"]');
    btn.classList.add('querying');
    $('liveIcon').textContent = '⏳';
    if (labelEl) labelEl.textContent = t('liveQuerying');

    // 显示进度条
    var progressBar = $('queryProgress');
    var progressFill = $('queryProgressFill');
    var statusEl = $('queryStatus');
    progressBar.classList.add('show');
    progressFill.style.width = '0%';
    progressFill.classList.remove('done', 'error-prog');
    statusEl.textContent = t('querying');
    statusEl.className = 'query-status';

    // 模拟进度（给用户视觉反馈）
    var progressTimer = setInterval(function() {
      var w = parseFloat(progressFill.style.width) || 0;
      if (w < 80) {
        progressFill.style.width = (w + Math.random() * 15) + '%';
      }
    }, 400);

    var xhr = new XMLHttpRequest();
    xhr.open('GET', PROXY_URL + '/all', true);
    xhr.timeout = 60000;

    xhr.onload = function() {
      clearInterval(progressTimer);
      isQuerying = false;
      btn.classList.remove('querying');
      $('liveIcon').textContent = '📡';
      if (labelEl) labelEl.textContent = t('liveQuery');

      if (xhr.status === 200) {
        try {
          var result = JSON.parse(xhr.responseText);
          if (result.code === 200 && result.data) {
            if (snapshotData) {
              updateData(result.data);
            } else {
              var ts = Date.now();
              var d = { code: 200, timestamp: ts, data: result.data, remark: '实时数据', app_id: '1ff95d3fcfe75503' };
              renderAll(d);
            }
            // 进度条填满 + 成功
            progressFill.style.width = '100%';
            progressFill.classList.add('done');
            var now = new Date();
            var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
            var liveTime = (now.getMonth()+1) + '/' + now.getDate() + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
            statusEl.textContent = t('querySuccess') + liveTime;
            statusEl.className = 'query-status success';
            // 5秒后自动收起进度条
            setTimeout(function() {
              progressBar.classList.remove('show');
            }, 5000);
          } else {
            showQueryError(progressBar, progressFill, statusEl, btn, labelEl);
          }
        } catch(e) {
          showQueryError(progressBar, progressFill, statusEl, btn, labelEl);
        }
      } else {
        showQueryError(progressBar, progressFill, statusEl, btn, labelEl);
      }
    };

    xhr.onerror = function() {
      clearInterval(progressTimer);
      showQueryError(progressBar, progressFill, statusEl, btn, labelEl);
    };

    xhr.ontimeout = function() {
      clearInterval(progressTimer);
      showQueryError(progressBar, progressFill, statusEl, btn, labelEl);
    };

    xhr.send();
  }

  function showQueryError(bar, fill, status, btn, label) {
    isQuerying = false;
    btn.classList.remove('querying');
    $('liveIcon').textContent = '📡';
    if (label) label.textContent = t('liveQuery');
    fill.style.width = '100%';
    fill.classList.add('error-prog');
    status.textContent = t('queryFail');
    status.className = 'query-status error-status';
    setTimeout(function() {
      bar.classList.remove('show');
    }, 4000);
  }

  function updateData(liveData) {
    var liveMap = {};
    liveData.forEach(function(s) { liveMap[s.code] = s; });

    stations.forEach(function(s) {
      var live = liveMap[s.code];
      if (live) {
        s.free = live.free;
        s.busy = live.busy;
        s.total = live.total;
        s.ports = live.ports;
      }
    });

    var totalFree = 0, totalBusy = 0, totalPorts = 0;
    stations.forEach(function(s) {
      totalFree += s.free;
      totalBusy += s.busy;
      totalPorts += s.total;
    });
    $('statFree').textContent = totalFree;
    $('statBusy').textContent = totalBusy;
    $('statTotal').textContent = totalPorts;
    // 清除 N/A 样式
    $('statTotal').style.color = '';
    $('statFree').style.color = '';
    $('statBusy').style.color = '';

    renderStations();
  }

  function liveQuery() {
    if (!PROXY_URL) {
      showToast('实时查询暂未配置', 3000);
      return;
    }
    _doQuery();
  }

  // ===== 事件绑定 =====
  $('langBtn').addEventListener('click', toggleLang);
  $('sortBtn').addEventListener('click', toggleSort);
  $('liveBtn').addEventListener('click', liveQuery);
  $('refreshBtn').addEventListener('click', function() {
    location.reload(true);
  });
  $('modalClose').addEventListener('click', closeModal);
  $('modalOverlay').addEventListener('click', function(e) {
    if (e.target === $('modalOverlay')) closeModal();
  });

  // ===== 访问统计（彩蛋：连续点击标题10次）=====
  var titleClickCount = 0;
  var titleClickTimer = null;
  var TITLE_CLICKS_NEEDED = 10;

  document.querySelector('.header-title').addEventListener('click', function() {
    titleClickCount++;
    clearTimeout(titleClickTimer);
    titleClickTimer = setTimeout(function() { titleClickCount = 0; }, 2000);

    if (titleClickCount >= TITLE_CLICKS_NEEDED) {
      titleClickCount = 0;
      clearTimeout(titleClickTimer);
      openStats();
    }
  });

  function openStats() {
    $('statsOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
    $('statsLoading').style.display = '';
    $('statsContent').style.display = 'none';

    var xhr = new XMLHttpRequest();
    xhr.open('GET', PROXY_URL + '/stats', true);
    xhr.timeout = 10000;

    xhr.onload = function() {
      if (xhr.status === 200) {
        try {
          var data = JSON.parse(xhr.responseText);
          renderStats(data);
        } catch(e) {
          $('statsLoading').textContent = '数据解析失败';
        }
      } else {
        $('statsLoading').textContent = '加载失败 (HTTP ' + xhr.status + ')';
      }
    };
    xhr.onerror = function() {
      $('statsLoading').textContent = '网络错误';
    };
    xhr.ontimeout = function() {
      $('statsLoading').textContent = '请求超时';
    };
    xhr.send();
  }

  function renderStats(data) {
    $('statsLoading').style.display = 'none';
    $('statsContent').style.display = '';

    $('statsToday').textContent = data.today || 0;
    $('statsTotal').textContent = data.total || 0;

    var chart = $('statsChart');
    chart.innerHTML = '';
    var days = data.last7days || [];
    var maxCount = 1;
    days.forEach(function(d) { if (d.count > maxCount) maxCount = d.count; });

    days.forEach(function(d) {
      var h = maxCount > 0 ? (d.count / maxCount * 100) : 0;
      var dateShort = d.date.slice(5); // MM-DD
      var wrap = document.createElement('div');
      wrap.className = 'stats-bar-wrap';
      wrap.innerHTML =
        '<span class="stats-bar-count">' + d.count + '</span>' +
        '<div class="stats-chart-bar' + (d.count === 0 ? ' zero' : '') + '" style="height:' + h + '%"></div>' +
        '<span class="stats-bar-date">' + dateShort + '</span>';
      chart.appendChild(wrap);
    });
  }

  function closeStats() {
    $('statsOverlay').classList.remove('active');
    document.body.style.overflow = '';
  }

  $('statsClose').addEventListener('click', closeStats);
  $('statsOverlay').addEventListener('click', function(e) {
    if (e.target === $('statsOverlay')) closeStats();
  });

  // ===== 启动 =====
  loadFavorites();
  loadLang();
  applyLang();

  if (typeof CHARGER_DATA !== 'undefined' && CHARGER_DATA.code === 200 && CHARGER_DATA.data) {
    renderNAState(CHARGER_DATA);
    // 静默发送访问记录（不计入用户感知，失败不影响页面）
    if (PROXY_URL) {
      var pingXhr = new XMLHttpRequest();
      pingXhr.open('GET', PROXY_URL + '/ping', true);
      pingXhr.timeout = 3000;
      pingXhr.send();
    }
    // 页面打开后自动从云端代理拉取实时数据，无需手动点击
    setTimeout(function() { _doQuery(); }, 600);
  } else {
    $('loading').style.display = 'none';
    $('error').style.display = 'flex';
    $('stationGrid').style.display = 'none';
  }
})();
