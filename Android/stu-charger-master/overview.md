# 汕大充电桩监控App - 交付报告

## 项目概述

汕头大学充电桩实时监控Web应用，可查看全校69个充电站、1070个充电口的空闲状态。

## 访问方式

| 方式 | 地址 | 说明 |
|------|------|------|
| 🌐 **云端访问** | https://795bcbd12b074e828f0d2a26e4a920b7.app.codebuddy.work | 开箱即用，手机直接打开 |
| 💻 **本地运行** | `cd stu-charger && npm start` → http://localhost:3000 | 实时数据，需电脑开机 |

## 技术方案

- **前端**：原生HTML/CSS/JS，移动端优先，PWA可安装到桌面
- **后端**：Node.js + Express（本地模式API代理，解决CORS）
- **云端模式**：data.json快照 + CORS代理实时刷新（双重保障）
- **数据源**：逆向「汕大单车充」微信小程序API（`wx.isfdz.com`）
- **关键发现**：API不校验签名，可直接调用

## API信息

- 接口：`POST https://wx.isfdz.com/api/equi/afterProtocol/getLineInfo`
- 请求体：`{"code":"4GR00008498","parentCode":null,"timestamp":<ts>,"app_id":"1ff95d3fcfe75503","sign":"fake"}`
- 响应：state=1→空闲, state=2→占用

## 充电站扫描结果

- 20口充电站：约38个（编号4GR00008480-4GR00008519范围）
- 10口充电站：约31个（编号4GR00009480-4GR00009519范围）
- 总计：69个站点，1070个充电口

## 文件结构

```
stu-charger/
├── server.js          # Node.js后端（API代理+静态服务）
├── package.json       # 依赖（express）
├── vercel.json        # Vercel部署配置
├── api/
│   └── stations.js    # Vercel Serverless Function（API代理）
├── public/
│   ├── index.html     # 主页面
│   ├── style.css      # 样式（移动端优先，校园清新风）
│   ├── app.js         # 前端逻辑（双模式：后端代理/CORS代理/快照）
│   ├── data.json      # 数据快照（保证云端也能显示数据）
│   ├── manifest.json  # PWA manifest
│   └── sw.js          # Service Worker（离线缓存）
```

## 运行模式

| 模式 | 触发条件 | 数据来源 | 实时性 |
|------|---------|---------|--------|
| 本地后端 | localhost/127.0.0.1 | Express代理直接调API | ⭐⭐⭐⭐⭐ 实时 |
| 云端快照 | 非本地部署 | data.json + CORS代理刷新 | ⭐⭐⭐ 快照+增量 |
| Vercel部署 | 部署到Vercel | Serverless Function | ⭐⭐⭐⭐⭐ 实时 |

## 功能清单

1. 总览页面：站点卡片（颜色编码、进度条、空闲数）
2. 详情弹窗：每个充电口状态（绿=空闲/红=占用）
3. 三种排序：空闲优先/占用优先/编号排序
4. 30秒自动刷新 + 手动刷新 + 下拉刷新
5. PWA支持：可安装到安卓/iOS桌面
6. 数据快照兜底：即使CORS代理不通也能看数据

## 手机安装方式

**云端版（推荐）**：
1. 手机浏览器打开 https://795bcbd12b074e828f0d2a26e4a920b7.app.codebuddy.work
2. 安卓Chrome：菜单 → "添加到主屏幕"
3. iPhone Safari：分享 → "添加到主屏幕"

**本地版**：
1. 电脑运行 `npm start`
2. 手机浏览器访问 `http://<电脑IP>:3000`（需同WiFi）
3. 同上添加到主屏幕

## Vercel部署（可选，获得实时数据）

1. 注册 vercel.com
2. `cd stu-charger && npx vercel`
3. 按提示完成部署，获得永久URL
