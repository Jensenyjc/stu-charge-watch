#!/bin/zsh
set -e
cd "$(dirname "$0")"

if ! command -v xcodebuild >/dev/null 2>&1 || ! xcodebuild -version >/dev/null 2>&1; then
  cat <<'MSG'
未检测到 Xcode。构建 iOS App 必须先安装 Xcode：
  1) 打开 App Store，搜索 “Xcode”，安装（约 12GB，需登录 Apple ID）
  2) 首次安装后运行一次： sudo xcode-select -s /Applications/Xcode.app
     并同意许可：        sudo xcodebuild -license accept
  3) 重新运行本脚本
MSG
  exit 1
fi

MODE="${1:-sim}"
DD="$PWD/build"

case "$MODE" in
  sim)
    echo "==> 构建 iOS 模拟器版本…"
    xcodebuild -project STUCharge.xcodeproj -scheme STUCharge -configuration Debug \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath "$DD" \
      CODE_SIGNING_ALLOWED=NO build
    APP="$DD/Build/Products/Debug-iphonesimulator/STUCharge.app"
    echo
    echo "构建成功： $APP"
    echo "在模拟器中预览："
    echo "  open -a Simulator"
    echo "  xcrun simctl install booted \"$APP\""
    echo "  xcrun simctl launch booted com.stu.chargewatch.ios"
    ;;
  device)
    echo "==> 构建真机版本（需要在 Xcode 里选好签名团队，或设置 DEVELOPMENT_TEAM）…"
    xcodebuild -project STUCharge.xcodeproj -scheme STUCharge -configuration Debug \
      -destination 'generic/platform=iOS' -derivedDataPath "$DD" \
      ${DEVELOPMENT_TEAM:+DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM} build
    APP="$DD/Build/Products/Debug-iphoneos/STUCharge.app"
    echo "构建成功： $APP"
    echo "接下来用 Xcode 打开工程，选中你的 iPhone，点运行(⌘R)安装到手机。"
    ;;
  *)
    echo "用法: ./build.sh [sim|device]"
    exit 1
    ;;
esac
