#!/usr/bin/env python3
"""从 public/data.json 生成小程序内嵌快照数据 utils/fallback.js
运行: python build_fallback.py（每次刷新快照后可重新运行以更新内嵌数据）
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "public", "data.json")
DST = os.path.join(HERE, "fallback.js")

with open(SRC, "r", encoding="utf-8") as f:
    d = json.load(f)

# 只保留前端需要的字段，精简体积
stations = []
for s in d.get("data", []):
    if not s.get("ok", True):
        continue
    stations.append({
        "code": s["code"],
        "name": s.get("name", ""),
        "total": s.get("total", 0),
        "free": s.get("free", 0),
        "busy": s.get("busy", 0),
        "ports": [{"num": p.get("num", i + 1), "state": p.get("state")}
                  for i, p in enumerate(s.get("ports", []))],
    })

output = {
    "code": 200,
    "data": stations,
    "stats": d.get("stats", {}),
    "count": len(stations),
    "timestamp": d.get("timestamp"),
}

with open(DST, "w", encoding="utf-8") as f:
    f.write("// 内嵌快照数据（由 build_fallback.py 从 public/data.json 自动生成，勿手改）\n")
    f.write("module.exports = ")
    f.write(json.dumps(output, ensure_ascii=False, separators=(",", ":")))
    f.write(";\n")

print(f"已生成 {DST}: {len(stations)} 站")
