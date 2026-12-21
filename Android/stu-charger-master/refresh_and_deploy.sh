#!/bin/bash
# 汕大充电桩 - 一键刷新数据 + 重新部署
# 用法: bash refresh_and_deploy.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# 自动探测 Python：优先 WorkBuddy 托管 Python，其次系统 python
if [ -x "$HOME/.workbuddy/binaries/python/versions/3.13.12/python.exe" ]; then
    PYTHON="$HOME/.workbuddy/binaries/python/versions/3.13.12/python.exe"
elif [ -x "$HOME/.workbuddy/binaries/python/versions/3.13.12/bin/python3" ]; then
    PYTHON="$HOME/.workbuddy/binaries/python/versions/3.13.12/bin/python3"
else
    PYTHON="$(command -v python3 || command -v python)"
fi

echo "========================================="
echo "🔋 汕大充电桩 - 刷新数据 & 部署"
echo "========================================="
echo ""

# Step 1: 运行 Python 脚本获取最新数据并生成 embedded_data.js
echo "📥 [1/3] 正在查询充电桩 API..."
cd "$SCRIPT_DIR"
"$PYTHON" generate_snapshot.py
echo ""

# Step 2: 验证生成文件
EMBEDDED="$SCRIPT_DIR/public/embedded_data.js"
if [ ! -f "$EMBEDDED" ]; then
    echo "❌ 错误: embedded_data.js 未生成！"
    exit 1
fi

FILE_SIZE=$(wc -c < "$EMBEDDED")
echo "✅ [2/3] embedded_data.js 已生成 (${FILE_SIZE} bytes)"
echo ""

# Step 3: 输出部署提示
echo "🌐 [3/3] 准备部署..."
echo "   目录: $SCRIPT_DIR/public"
echo ""
echo "⏰ 完成时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo "========================================="
