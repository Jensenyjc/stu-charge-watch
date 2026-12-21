from flask import Flask, jsonify, request
from flask_cors import CORS
import urllib.request
import json
import time
import os
import concurrent.futures
from datetime import datetime, timedelta

app = Flask(__name__)
CORS(app)

CHARGER_API = 'https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo'
APP_ID = '1ff95d3fcfe75503'
STATS_FILE = 'stats.json'

STU_STATIONS = [
    '4GR00008495', '4GR00008489', '4GR00008490', '4GR00008498',
    '4GR00008497', '4GR00008480', '4GR00008484', '4GR00008485',
    '4GR00008488', '4GR00008493', '4GR00008494', '4GR00008491',
    '4GR00008492'
]

def _load_stats():
    try:
        if os.path.exists(STATS_FILE):
            with open(STATS_FILE, 'r') as f:
                return json.load(f)
    except:
        pass
    return {'total': 0, 'daily': {}}

def _save_stats(data):
    try:
        with open(STATS_FILE, 'w') as f:
            json.dump(data, f)
    except:
        pass

def query_station(code):
    try:
        body = json.dumps({
            'code': code,
            'parentCode': None,
            'timestamp': int(time.time() * 1000),
            'app_id': APP_ID,
            'sign': 'fake'
        }).encode('utf-8')
        req = urllib.request.Request(CHARGER_API, data=body, headers={'Content-Type': 'application/json;charset=UTF-8'})
        resp = urllib.request.urlopen(req, timeout=6)
        result = json.loads(resp.read())
        if result.get('code') == 200 and isinstance(result.get('data'), list) and len(result['data']) > 0:
            ports = result['data']
            return {
                'code': code,
                # 必须返回 ports，否则前端详情弹窗会因 ports 为 undefined 而报错
                'ports': [{'num': p.get('num', i + 1), 'state': p.get('state')} for i, p in enumerate(ports)],
                'total': len(ports),
                'free': sum(1 for p in ports if p.get('state') == 1),
                'busy': sum(1 for p in ports if p.get('state') == 2),
            }
    except:
        pass
    return None

# /all 结果缓存：充电桩状态短时间内不会变化，缓存可显著减少对上游的请求压力
_cache = {'ts': 0.0, 'data': None}
CACHE_TTL = 20  # 秒

@app.route('/')
def health():
    return jsonify({'status': 'ok', 'service': 'stu-charger-proxy'})

@app.route('/all')
def all_stations():
    now = time.time()
    if _cache['data'] is not None and now - _cache['ts'] < CACHE_TTL:
        return jsonify({'code': 200, 'data': _cache['data'], 'timestamp': int(now * 1000)})

    with concurrent.futures.ThreadPoolExecutor(max_workers=13) as executor:
        results = list(executor.map(query_station, STU_STATIONS))
    valid = [r for r in results if r is not None]

    if valid:
        _cache['ts'] = now
        _cache['data'] = valid
    return jsonify({'code': 200, 'data': valid, 'timestamp': int(now * 1000)})

@app.route('/ping')
def ping():
    """记录一次页面访问"""
    today = datetime.now().strftime('%Y-%m-%d')
    stats = _load_stats()
    stats['total'] = stats.get('total', 0) + 1
    stats['daily'][today] = stats['daily'].get(today, 0) + 1

    # 只保留最近 30 天
    cutoff = (datetime.now() - timedelta(days=30)).strftime('%Y-%m-%d')
    stats['daily'] = {k: v for k, v in stats['daily'].items() if k >= cutoff}

    _save_stats(stats)
    return jsonify({'ok': True, 'today': stats['daily'].get(today, 0), 'total': stats['total']})

@app.route('/stats')
def view_stats():
    """查看访问统计"""
    stats = _load_stats()
    today = datetime.now().strftime('%Y-%m-%d')

    # 最近 7 天
    days = []
    total_7d = 0
    for i in range(6, -1, -1):
        d = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        count = stats['daily'].get(d, 0)
        days.append({'date': d, 'count': count})
        total_7d += count

    return jsonify({
        'today': stats['daily'].get(today, 0),
        'total': stats.get('total', 0),
        'last7days': days,
        'total7d': total_7d
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=10000)
