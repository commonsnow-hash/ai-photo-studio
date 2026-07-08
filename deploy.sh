#!/bin/bash

echo "=== AI Photo Studio 部署脚本 ==="
echo ""
echo "请确保你已经在 GitHub 创建了仓库: https://github.com/commonsnow-hash/ai-photo-studio"
echo ""
read -p "按 Enter 键继续..."

cd /Users/blacksheep/AI/AI-studio-demo

echo ""
echo "1. 配置 git 用户信息..."
git config user.name "commonsnow-hash"
git config user.email "commonsnow@gmail.com"

echo ""
echo "2. 添加远程仓库..."
git remote add origin https://github.com/commonsnow-hash/ai-photo-studio.git

echo ""
echo "3. 添加所有文件..."
git add .

echo ""
echo "4. 提交代码..."
git commit -m "Initial commit - AI Photo Studio"

echo ""
echo "5. 推送到 GitHub..."
git push -u origin main

echo ""
echo "=== 部署完成 ==="
echo ""
echo "请在 GitHub 仓库设置中启用 Pages:"
echo "https://github.com/commonsnow-hash/ai-photo-studio/settings/pages"
echo ""
echo "访问地址: https://commonsnow-hash.github.io/ai-photo-studio/"