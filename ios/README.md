# 汕大充电 · iOS 版

Mac 版的 iPhone 移植。因为 iOS 禁止 App 启动子进程，平台查询已用原生 Swift（URLSession + CryptoKit）重写，逻辑与 `mac/Resources/platform_client.py` 一致：抓取平台首页 → 解析出 `index.[hash].js` → 提取 `app_id/app_secret` → 按 `md5(排序后的 key=value 拼接 + secret)` 签名 → 调用 `getEquipType` 与 `getLineInfo`。

界面为 iPhone 适配：底部三个标签（地图 / 全部地点 / 收藏），地图标点用红黄绿表示剩余空位，点标点或点列表进入地点详情，详情按设备展示 20 个插座网格。收藏存本地，前台每 30 秒自动刷新。

## 目录结构

```
ios/
  build.sh                      构建脚本（sim=模拟器 / device=真机）
  STUCharge.xcodeproj/          已配好 target、scheme，可直接构建
  STUCharge/
    STUChargeApp.swift          @main 入口
    ContentView.swift           标签页 / 地图页 / 列表 / 搜索
    SiteDetailView.swift        地点详情 + 插座网格
    MapView.swift               WKWebView 渲染 campus-map.svg + 触点标点（iOS 触摸手势）
    Live.swift                  ObservableObject 状态、刷新、汇总
    PlatformClient.swift        actor，原生签名查询层
    Models.swift                Catalog / Record / PortState 数据模型
    Resources/catalog.json      设备与地点目录（从 mac 版复制）
    Resources/campus-map.svg    校园地图（从 mac 版复制）
```

## 前置条件：安装 Xcode（必须）

这台 Mac 当前没有 Xcode，构建 iOS App、模拟器预览、装进 iPhone 都需要它，只能你本人安装：

1. App Store 搜索 **Xcode** → 安装（约 12GB，需登录 Apple ID）。
2. 安装后在终端执行一次：
   ```
   sudo xcode-select -s /Applications/Xcode.app
   sudo xcodebuild -license accept
   ```

## 方式一：模拟器预览（最快，不需要 iPhone）

```
cd ios
./build.sh sim          # 构建模拟器版本
open -a Simulator
xcrun simctl install booted "build/Build/Products/Debug-iphonesimulator/STUCharge.app"
xcrun simctl launch booted com.stu.chargewatch.ios
```

## 方式二：装进 iPhone，再用「iPhone 镜像」查看

「iPhone 镜像」（手机镜像）只能镜像**你的真实 iPhone**，所以 App 要先装进手机。iPhone 需 iOS 18+、Mac 需 macOS 15+，且两者登录同一 Apple ID、开启蓝牙/Wi‑Fi。

1. 用数据线把 iPhone 连到 Mac，首次点在手机上「信任此电脑」。
2. 用 Xcode 打开工程：`open ios/STUCharge.xcodeproj`。
3. 选中 STUCharge target → **Signing & Capabilities** → Team 选你的 Apple ID（免费个人账号即可，Personal Team）。
4. 顶部设备选择你的 iPhone，点运行 ▶（⌘R）。Xcode 会构建并安装到手机。
   - 免费账号首次可能提示在 iPhone「设置 → 通用 → VPN 与设备管理」里信任该开发者证书。
5. 打开 Mac 的「iPhone 镜像」App，即可在电脑上看到并操作手机里的「汕大充电」。

也可命令行构建真机包（仍需先在 Xcode 里配好签名团队）：
```
DEVELOPMENT_TEAM=你的TeamID ./build.sh device
```

## 若工程无法在 Xcode 打开（兜底方案）

极少数情况下手写的 `.xcodeproj` 可能与你的 Xcode 版本不完全兼容。此时：
1. Xcode → File → New → Project → iOS App，Product Name 填 `STUCharge`，Interface 选 SwiftUI，语言 Swift。
2. 删除模板生成的 `ContentView.swift` 与 `*App.swift`。
3. 把本目录 `STUCharge/` 下所有 `.swift` 文件和 `Resources/` 文件夹拖进新工程（勾选 Copy items if needed、Add to target）。
4. 运行即可。

## 说明与限制

- 地图为方位示意，不含 GPS 定位与导航。
- 每次前台刷新会向充电平台发起约 30 个请求；30 秒一次属于较激进档位，若频繁出现「平台暂时未能响应」，把 `ContentView.swift` 里的 `Timer.publish(every: 30…)` 调回 60。
- 平台网页或接口若改版，`PlatformClient` 的解析（`index.[hash].js`、`app_id/app_secret` 正则）可能需要更新。
- 个人只读工具，仅查询状态，不涉及登录、下单、支付或启动充电。
