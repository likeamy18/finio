#!/bin/bash
set -e

# ── colours ──────────────────────────────────────────────────────────────────
BOLD='\033[1m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
DIM='\033[2m'
NC='\033[0m'

clear
echo ""
echo -e "${BOLD}  💰 Finio — 個人財務報表${NC}"
echo -e "${DIM}  ─────────────────────────────────────${NC}"
echo ""

# ── 1. Node.js ────────────────────────────────────────────────────────────────
if ! command -v node &> /dev/null; then
  echo -e "${RED}  ❌ 找不到 Node.js${NC}"
  echo ""
  echo "  請先安裝 Node.js 18 以上版本："
  echo "  👉 https://nodejs.org/zh-tw/"
  echo ""
  exit 1
fi

NODE_VER=$(node -e "process.stdout.write(process.versions.node)")
echo -e "  ${GREEN}✓${NC} Node.js ${NODE_VER}"

# ── 2. npm install ────────────────────────────────────────────────────────────
if [ ! -d "node_modules" ]; then
  echo -e "  ${YELLOW}→${NC} 安裝套件中（第一次需要一點時間）..."
  npm install --silent
  echo -e "  ${GREEN}✓${NC} 套件安裝完成"
else
  echo -e "  ${GREEN}✓${NC} 套件已安裝"
fi

# ── 3. .env.local ─────────────────────────────────────────────────────────────
if [ ! -f ".env.local" ]; then
  echo ""
  echo -e "  ${BOLD}設定 Anthropic API Key${NC}"
  echo -e "  ${DIM}用於 AI 分類和消費分析。${NC}"
  echo -e "  ${DIM}取得方式：https://console.anthropic.com → API Keys${NC}"
  echo ""
  read -p "  請貼上你的 API Key（留空可跳過，AI 功能將停用）: " api_key
  echo ""

  {
    echo "DATABASE_URL=\"file:./dev.db\""
    if [ -n "$api_key" ]; then
      echo "ANTHROPIC_API_KEY=\"$api_key\""
    fi
  } > .env.local

  echo -e "  ${GREEN}✓${NC} .env.local 已建立"
else
  echo -e "  ${GREEN}✓${NC} 環境設定已存在"
fi

# ── 4. database ───────────────────────────────────────────────────────────────
if [ ! -f "dev.db" ]; then
  echo -e "  ${YELLOW}→${NC} 建立資料庫..."
  npm run db:push --silent 2>&1 | grep -v "^$" | sed 's/^/     /' || true
  echo -e "  ${YELLOW}→${NC} 匯入預設分類..."
  npm run db:seed --silent 2>&1 | grep -E "(Seeded|complete)" | sed 's/^/     /' || true
  echo -e "  ${GREEN}✓${NC} 資料庫準備完成"
else
  echo -e "  ${GREEN}✓${NC} 資料庫已存在"
fi

# ── 5. launch ─────────────────────────────────────────────────────────────────
echo ""
echo -e "  ${DIM}─────────────────────────────────────${NC}"
echo -e "  ${BOLD}${GREEN}🚀 啟動中...${NC}  http://localhost:3000"
echo -e "  ${DIM}按 Ctrl + C 可停止${NC}"
echo ""

# open browser after server is up
(sleep 4 && open "http://localhost:3000" 2>/dev/null || true) &

npm run dev
