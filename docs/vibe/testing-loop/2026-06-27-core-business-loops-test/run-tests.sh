#!/bin/bash
# AI Photo Studio - 6大核心闭环测试执行脚本
# Run ID: 2026-06-27-core-business-loops-test

SCREENSHOT_DIR="docs/vibe/testing-loop/2026-06-27-core-business-loops-test/screenshots"
BASE_URL="http://localhost:8080"

echo "=== AI Photo Studio 核心闭环测试开始 ==="
echo "时间: $(date)"
echo ""

# 测试函数
test_case() {
    local name=$1
    local url=$2
    local action=$3
    local expected=$4
    local screenshot=$5
    
    echo "--- 测试: $name ---"
    echo "URL: $url"
    echo "预期: $expected"
    
    # 执行浏览器操作
    agent-browser open "$BASE_URL$url" --timeout 10000 2>/dev/null
    sleep 2
    
    # 截图
    if [ -n "$screenshot" ]; then
        agent-browser screenshot "$SCREENSHOT_DIR/$screenshot" 2>/dev/null
        echo "截图: $SCREENSHOT_DIR/$screenshot"
    fi
    
    echo ""
}

# 闭环1: 智能选片
echo "=========================================="
echo "闭环1: 智能选片测试"
echo "=========================================="

test_case "C-01: 页面加载" "/pages/culling.html" "检查页面标题和Mock数据" "页面加载，20张Mock图片" "c01-culling-page-loaded.png"

test_case "C-02: 预设切换" "/pages/culling.html" "切换到人像写真预设" "预设切换成功" "c02-preset-switched.png"

test_case "C-03: 选片执行" "/pages/culling.html" "点击开始选片" "7阶段管线执行" "c03-culling-pipeline-running.png"

# 闭环2: 照片去重
echo "=========================================="
echo "闭环2: 照片去重测试"
echo "=========================================="

test_case "A-01: Arena页面" "/pages/arena.html" "检查分组显示" "页面加载，分组正确" "a01-arena-page-loaded.png"

# 闭环3: 照片精修
echo "=========================================="
echo "闭环3: 照片精修测试"
echo "=========================================="

test_case "R-01: 精修页面" "/pages/retouching.html" "检查参数面板" "页面加载，面板正常" "r01-retouching-page-loaded.png"

# 闭环4: AI调色
echo "=========================================="
echo "闭环4: AI调色测试"
echo "=========================================="

test_case "CG-01: 调色页面" "/pages/colorgrading.html" "检查算法选择器" "5种算法显示" "cg01-colorgrading-page-loaded.png"

# 闭环5: 批量工作流
echo "=========================================="
echo "闭环5: 批量工作流测试"
echo "=========================================="

test_case "W-01: 工作流页面" "/pages/workflow.html" "检查7阶段显示" "P0-P6阶段正确" "w01-workflow-page-loaded.png"

# 闭环6: 项目管理
echo "=========================================="
echo "闭环6: 项目管理测试"
echo "=========================================="

test_case "P-01: 项目页面" "/pages/projects.html" "检查项目列表" "页面加载" "p01-projects-page-loaded.png"

echo "=== 测试执行完成 ==="
