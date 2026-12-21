#!/usr/bin/env python3
"""
生成 data.json 快照文件，供 Web App 使用
格式与 app.js 的 renderData() 兼容
"""

import json
import sys
import os
import time

# 复用查询逻辑
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from query_stations import query_all

def main():
    print("正在查询充电桩状态...", file=sys.stderr)
    results = query_all()
    ok_stations = [r for r in results if r.get("ok")]

    total_ports = sum(r["total"] for r in ok_stations)
    total_free = sum(r["free"] for r in ok_stations)
    total_busy = sum(r["busy"] for r in ok_stations)

    # 生成 app.js 兼容格式
    output = {
        "code": 200,
        "data": ok_stations,
        "stats": {
            "total": total_ports,
            "free": total_free,
            "busy": total_busy
        },
        "count": len(ok_stations),
        "projectName": "汕大电动单车充电桩",
        "projectId": "3798",
        "timestamp": time.time() * 1000
    }

    # 写入 data.json
    output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public", "data.json")
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    # 写入 embedded_data.js（内嵌数据版，用于零网络请求部署）
    js_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public", "embedded_data.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("var CHARGER_DATA = ")
        f.write(json.dumps(output, ensure_ascii=False))
        f.write(";")

    print(f"✅ 已生成: {len(ok_stations)} 站, 🟢{total_free} 🔴{total_busy} / 共{total_ports}口", file=sys.stderr)
    print(f"   data.json + embedded_data.js → public/", file=sys.stderr)

if __name__ == "__main__":
    main()
