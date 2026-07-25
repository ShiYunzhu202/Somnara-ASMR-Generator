#!/bin/bash
# 本地 C++ 语法检查脚本
# 使用最小 Arduino/SPI 桩，验证固件代码无语法错误。
# 注意：这不替代真实 TuyaOpen BSP 编译，仅作为前置筛查。

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
STUB_DIR="$SCRIPT_DIR/.syntax-stubs"

echo "Running firmware syntax check..."
g++ -std=c++17 -fsyntax-only \
  -I"$STUB_DIR" \
  -I"$SCRIPT_DIR" \
  "$SCRIPT_DIR"/*.cpp \
  "$STUB_DIR/stub_impl.cpp"

echo "OK: no syntax errors found."
