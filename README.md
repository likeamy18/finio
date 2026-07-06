# 💰 Finio — 個人財務報表

把信用卡帳單 PDF 和記帳 App CSV 匯入，自動分類、去重，生成視覺化報表。

## 快速開始

### 第一步：安裝 Node.js

前往 [nodejs.org](https://nodejs.org/zh-tw/) 下載安裝 **Node.js 18 以上**版本。

### 第二步：下載 Finio

```bash
git clone https://github.com/likeamy18/finio.git
cd finio
```

或直接下載 ZIP 並解壓縮。

### 第三步：啟動

**macOS / Linux：**

```bash
./start.sh
```

**Windows：** 在 PowerShell 執行

```powershell
./start.ps1
```

> 若出現「無法執行指令碼」的權限錯誤，先執行一次：
> `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`

---

第一次執行時，腳本會自動：

1. 安裝相依套件
2. 詢問 Anthropic API Key（用於 AI 分類，可跳過）
3. 建立資料庫並匯入預設分類
4. 啟動伺服器並開啟瀏覽器

之後每次只要執行 `./start.sh`（macOS / Linux）或 `./start.ps1`（Windows）即可直接開啟。

---

## 取得 Anthropic API Key

Finio 使用 Claude AI 進行智慧分類和消費分析。

1. 前往 [console.anthropic.com](https://console.anthropic.com)
2. 登入後點選 **API Keys**
3. 建立一個新的 Key 並複製

> 如不設定 API Key，關鍵字分類仍可正常使用，僅 AI 相關功能停用。

---

## 功能

- **信用卡帳單 PDF 匯入**：支援國泰世華（附密碼保護），其他銀行由 AI 自動解析
- **記帳 App CSV 匯入**：CWMoney、MoneyWiz 等格式
- **自動分類**：關鍵字規則 + AI（Claude）雙重引擎
- **跨來源去重**：同一筆消費在 PDF 和 CSV 都有時，自動標記重複
- **視覺化報表**：月支出長條圖、分類圓餅圖、年對比、趨勢線
- **AI 消費洞察**：每月花費分析和建議（繁體中文）

## 資料安全

所有資料儲存在本機 `dev.db`，不會上傳至任何伺服器。PDF 密碼僅用於當下解密，不會被記錄。

## License

MIT © likeamy18
