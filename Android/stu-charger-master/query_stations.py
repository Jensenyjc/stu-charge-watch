#!/usr/bin/env python3
"""
汕头大学充电桩状态查询脚本
直接调用 API，无需微信小程序
"""

import json
import time
import sys
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime

try:
    import urllib.request
    import urllib.error
except ImportError:
    print("需要 urllib 模块")
    sys.exit(1)

# ===== 配置 =====
API_URL = "https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo"
APP_ID = "1ff95d3fcfe75503"
CONCURRENCY = 12  # 并发请求数

# 汕头大学充电桩编号（tplId=7612 筛选确认）
# 来源：通过 getChargeRate API 按 tplId 分组，确认汕大项目 projectId=3798
# 位置参考：汕大公众号2022年文章《充电桩已投入使用》确认8个位置
# 命名规则：位置名 + 缩写-编号（如"至诚书院 ZC-1"已从HAR确认）
STU_STATIONS = {
    # ── 学生宿舍区 ──
    "4GR00008495": "敬一书院 JY-1",     # 猜测
    "4GR00008489": "明德书院 MD-1",     # 猜测
    "4GR00008490": "明德书院 MD-2",     # 猜测
    "4GR00008498": "至诚书院 ZC-1",     # ✅ 已确认(HAR抓包)
    "4GR00008497": "至诚书院 ZC-2",     # 猜测(与8498编号相邻)
    # ── 教工宿舍与学生宿舍共用区 ──
    "4GR00008480": "弘毅书院 HY-1",     # 猜测
    "4GR00008484": "弘毅书院 HY-2",     # 猜测
    "4GR00008485": "思源书院 SY-1",     # 猜测
    "4GR00008488": "运动场中路 YDC-1",   # ✅ 已确认(用户实测)
    "4GR00008493": "滑冰场 HBC-1",      # 猜测
    "4GR00008494": "滑冰场 HBC-2",      # 猜测(离线)
    # ── 教学办公区 ──
    "4GR00008491": "图书馆 TS-1",       # 猜测
    "4GR00008492": "文南楼 WN-1",       # 猜测
}

ALL_CODES = list(STU_STATIONS.keys())


def query_station(code):
    """查询单个充电站状态"""
    ts = int(time.time() * 1000)
    body = json.dumps({
        "code": code,
        "parentCode": None,
        "timestamp": ts,
        "app_id": APP_ID,
        "sign": "fake"  # POST 接口不验证 sign
    }).encode("utf-8")

    req = urllib.request.Request(
        API_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    name = STU_STATIONS.get(code, code)

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("code") == 200 and data.get("data"):
                ports = data["data"]
                free = sum(1 for p in ports if p.get("state") == 1)
                busy = sum(1 for p in ports if p.get("state") == 2)
                fault = sum(1 for p in ports if p.get("state") not in (1, 2))
                return {
                    "code": code,
                    "name": name,
                    "total": len(ports),
                    "free": free,
                    "busy": busy,
                    "fault": fault,
                    "ports": ports,
                    "ok": True
                }
            else:
                return {"code": code, "name": name, "ok": False, "error": f"API返回: {data.get('msg', 'unknown')}"}
    except Exception as e:
        return {"code": code, "name": name, "ok": False, "error": str(e)}


def query_all():
    """并发查询所有充电站"""
    results = []
    with ThreadPoolExecutor(max_workers=CONCURRENCY) as executor:
        futures = {executor.submit(query_station, code): code for code in ALL_CODES}
        for future in as_completed(futures):
            result = future.result()
            results.append(result)

    # 按编号排序
    results.sort(key=lambda x: x["code"])
    return results


def format_summary(results, verbose=False):
    """格式化输出摘要"""
    ok_stations = [r for r in results if r.get("ok")]
    fail_stations = [r for r in results if not r.get("ok")]

    total_ports = sum(r["total"] for r in ok_stations)
    total_free = sum(r["free"] for r in ok_stations)
    total_busy = sum(r["busy"] for r in ok_stations)
    total_fault = sum(r["fault"] for r in ok_stations)

    lines = []
    lines.append(f"🔋 汕头大学充电桩状态")
    lines.append(f"⏰ {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"")
    lines.append(f"📊 总览：{len(ok_stations)}个站 / {total_ports}个口")
    lines.append(f"   🟢 空闲 {total_free}  🔴 占用 {total_busy}  ⚠️ 故障 {total_fault}")
    lines.append(f"")

    if total_free == 0:
        lines.append(f"🚨 全部占满！没有空闲充电口！")
    elif total_free <= 20:
        lines.append(f"⚠️ 空闲位不多，仅剩 {total_free} 个")
    else:
        lines.append(f"✅ 充电口充足，{total_free} 个空闲")

    lines.append(f"")

    # 按空闲数排序，空闲少的排前面（最关心的）
    sorted_stations = sorted(ok_stations, key=lambda x: x["free"])

    lines.append(f"{'站点':<20} {'空闲':>4} {'占用':>4} {'总计':>4}  状态条")
    lines.append(f"{'─'*20} {'─'*4} {'─'*4} {'─'*4}  {'─'*20}")

    for s in sorted_stations:
        bar_free = "🟢" * min(s["free"], 10)
        bar_busy = "🔴" * min(s["busy"], 10)
        bar = bar_free + bar_busy
        if len(bar) > 20:
            bar = bar[:17] + "..."

        status = ""
        if s["free"] == 0:
            status = " ❌满"
        elif s["fault"] > 0:
            status = f" ⚠️{s['fault']}故障"

        name = s.get("name", s["code"])
        lines.append(f"{name:<20} {s['free']:>4} {s['busy']:>4} {s['total']:>4}  {bar}{status}")

    if fail_stations:
        lines.append(f"")
        lines.append(f"❌ 查询失败 {len(fail_stations)} 个站：")
        for f in fail_stations[:5]:
            lines.append(f"   {f['code']}: {f.get('error', '未知错误')}")
        if len(fail_stations) > 5:
            lines.append(f"   ... 还有 {len(fail_stations)-5} 个")

    return "\n".join(lines)


def format_compact(results):
    """紧凑格式，适合自动化通知"""
    ok_stations = [r for r in results if r.get("ok")]
    total_free = sum(r["free"] for r in ok_stations)
    total_busy = sum(r["busy"] for r in ok_stations)
    total_ports = sum(r["total"] for r in ok_stations)

    # 找出有空位的站
    free_stations = [s for s in ok_stations if s["free"] > 0]
    full_stations = [s for s in ok_stations if s["free"] == 0]

    lines = []
    lines.append(f"🔋 汕大充电桩 {datetime.now().strftime('%H:%M')}")
    lines.append(f"🟢{total_free} 🔴{total_busy} / 共{total_ports}口")

    if total_free == 0:
        lines.append("🚨 全满！")
    elif total_free <= 10:
        lines.append(f"⚠️ 仅剩{total_free}个空位")
        for s in sorted(free_stations, key=lambda x: x["free"])[:5]:
            name = s.get("name", s["code"])
            lines.append(f"  {name}: 🟢{s['free']}/{s['total']}")
    else:
        lines.append(f"✅ 充足")

    return "\n".join(lines)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "full"

    print(f"正在查询 {len(ALL_CODES)} 个充电站...", file=sys.stderr)
    results = query_all()
    ok_count = sum(1 for r in results if r.get("ok"))
    print(f"查询完成: {ok_count}/{len(ALL_CODES)} 个站成功", file=sys.stderr)

    if mode == "compact":
        print(format_compact(results))
    elif mode == "json":
        # 输出 JSON 格式，方便程序处理
        output = {
            "timestamp": datetime.now().isoformat(),
            "stations": results
        }
        print(json.dumps(output, ensure_ascii=False, indent=2))
    else:
        print(format_summary(results))

    # 同时保存结果到文件
    output_dir = os.path.dirname(os.path.abspath(__file__))
    output_file = os.path.join(output_dir, "latest_result.json")
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump({
            "timestamp": datetime.now().isoformat(),
            "query_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "stations": results
        }, f, ensure_ascii=False, indent=2)
    print(f"\n结果已保存到: {output_file}", file=sys.stderr)
