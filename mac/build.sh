#!/bin/zsh
set -e
cd "$(dirname "$0")"
APP="$PWD/build/汕大充电.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc Sources/main.swift -o "$APP/Contents/MacOS/STUCharge" -framework Cocoa -framework SwiftUI -framework WebKit
cp -R Resources/* "$APP/Contents/Resources/"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleExecutable</key><string>STUCharge</string><key>CFBundleIdentifier</key><string>com.stu.chargewatch.mac.preview</string><key>CFBundleName</key><string>汕大充电</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>0.1.0</string><key>NSHighResolutionCapable</key><true/></dict></plist>
PLIST
codesign --force --deep --sign - "$APP"
echo "$APP"
