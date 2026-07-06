$ErrorActionPreference = "Stop"

Clear-Host
Write-Host ""
Write-Host "  💰 Finio — 個人財務報表" -ForegroundColor White
Write-Host "  ─────────────────────────────────────" -ForegroundColor DarkGray
Write-Host ""

# ── 1. Node.js ────────────────────────────────────────────────────────────────
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host "  ❌ 找不到 Node.js" -ForegroundColor Red
    Write-Host ""
    Write-Host "  請先安裝 Node.js 18 以上版本："
    Write-Host "  👉 https://nodejs.org/zh-tw/"
    Write-Host ""
    exit 1
}

$nodeVer = node -e "process.stdout.write(process.versions.node)"
Write-Host "  ✓ Node.js $nodeVer" -ForegroundColor Green

# ── 2. npm install ────────────────────────────────────────────────────────────
if (-not (Test-Path "node_modules")) {
    Write-Host "  → 安裝套件中（第一次需要一點時間）..." -ForegroundColor Yellow
    npm install --silent
    Write-Host "  ✓ 套件安裝完成" -ForegroundColor Green
} else {
    Write-Host "  ✓ 套件已安裝" -ForegroundColor Green
}

# ── 3. .env.local ─────────────────────────────────────────────────────────────
if (-not (Test-Path ".env.local")) {
    Write-Host ""
    Write-Host "  設定 Anthropic API Key" -ForegroundColor White
    Write-Host "  用於 AI 分類和消費分析。" -ForegroundColor DarkGray
    Write-Host "  取得方式：https://console.anthropic.com → API Keys" -ForegroundColor DarkGray
    Write-Host ""
    $apiKey = Read-Host "  請貼上你的 API Key（留空可跳過，AI 功能將停用）"
    Write-Host ""

    $lines = @('DATABASE_URL="file:./dev.db"')
    if ($apiKey) {
        $lines += "ANTHROPIC_API_KEY=`"$apiKey`""
    }
    $lines | Set-Content -Path ".env.local" -Encoding UTF8

    Write-Host "  ✓ .env.local 已建立" -ForegroundColor Green
} else {
    Write-Host "  ✓ 環境設定已存在" -ForegroundColor Green
}

# ── 4. database ───────────────────────────────────────────────────────────────
if (-not (Test-Path "dev.db")) {
    Write-Host "  → 建立資料庫..." -ForegroundColor Yellow
    npm run db:push --silent
    Write-Host "  → 匯入預設分類..." -ForegroundColor Yellow
    npm run db:seed --silent
    Write-Host "  ✓ 資料庫準備完成" -ForegroundColor Green
} else {
    Write-Host "  ✓ 資料庫已存在" -ForegroundColor Green
}

# ── 5. launch ─────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "  ─────────────────────────────────────" -ForegroundColor DarkGray
Write-Host "  🚀 啟動中...  http://localhost:3000" -ForegroundColor Green
Write-Host "  按 Ctrl + C 可停止" -ForegroundColor DarkGray
Write-Host ""

Start-Job -ScriptBlock {
    Start-Sleep -Seconds 4
    Start-Process "http://localhost:3000"
} | Out-Null

npm run dev
