# 汕大充电桩 · STU Charge Watch

出发前，在校园地图上查找汕头大学的电动车充电点，点开地点就能看到每台设备的空闲插座和编号。Web 和 Android 版的[设备目录](Android/stu-charge-watch-main/docs/设备地址对照表.md)收录了 **8 个地点、14 台设备、280 个插座**。

工具仅用于查询，无法预约、支付或启动充电。空位会随时变化，请留意页面上的更新时间，以现场情况为准。

![Web 版校园地图与充电点状态](Android/stu-charge-watch-main/docs/images/web.png)

## 在浏览器中试用

准备 Python 3.10 或更高版本，在仓库根目录运行以下命令。

```sh
cd Android/stu-charge-watch-main/web
python3 server.py --host 127.0.0.1 --port 8766
```

打开 [本机预览页面](http://127.0.0.1:8766/)，搜索地点或点击地图标记，再选择设备查看插座。使用期间保持终端运行，按 Ctrl+C 停止服务。实时查询依赖 Python 服务，单独打开 HTML 文件无法获取最新状态。

Web 和 Android 版用颜色标记空闲比例。绿色表示超过 25%，黄色表示有空位且不超过 25%，红色表示已满，灰色表示数据不完整。前台每 60 秒更新一次，超过 120 秒未更新的设备不计入当前空闲总数。网络异常时，历史快照仅供参考。

## 各端入口

| 平台 | 目录与说明 | 使用方式 |
| --- | --- | --- |
| Web | [使用说明](Android/stu-charge-watch-main/web/使用说明.md) | 本机运行 Python 服务，支持搜索、收藏和备注 |
| Android | [构建说明](Android/stu-charge-watch-main/android/README.md) · [界面截图](Android/stu-charge-watch-main/docs/images/android.png) | Android 8.0 及以上，手机可独立联网，支持后台空位提醒 |
| macOS | [Swift 源码](mac/Sources/main.swift) | SwiftUI 与 WebKit 展示地图和详情，调用本机 Python 查询状态 |
| iOS | [移植说明](ios/README.md) | 当前仅有说明和构建脚本，缺少 Swift 源码和 Xcode 工程，暂时无法构建 |
| 微信小程序及其他部署方案 | [参考项目](Android/stu-charger-master/overview.md) | 独立的参考实现，运行上面的 Web 版无需部署它 |

## 构建 macOS 应用

安装 Xcode 命令行工具，确认能运行 `swiftc` 和 `/usr/bin/python3`。从仓库根目录执行以下命令。

```sh
zsh mac/build.sh
open "mac/build/汕大充电.app"
```

## 维护设备目录

在 [Web 目录文件](Android/stu-charge-watch-main/web/data/catalog.json) 中修改地点、设备编号和地图坐标，核对每台设备所属地点后，从仓库根目录运行以下命令同步 Android 资源。

```sh
cd Android/stu-charge-watch-main
python3 tools/sync_android_assets.py
```

macOS 版的资源单独保存在 [mac/Resources](mac/Resources/)，更新目录时也要核对该目录下的设备数据。

## 来源与授权

设备资料及历史快照参考 [aiuanrou-hub/stu-charger](https://github.com/aiuanrou-hub/stu-charger)。校园示意图依据署名 Zagniki_ 的校图重绘，底图来源为高德。仓库未统一授予开源许可，公开分发前请先核对[来源与授权记录](Android/stu-charge-watch-main/NOTICE.md)及各项素材的使用范围。
