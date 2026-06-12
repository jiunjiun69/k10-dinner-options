# K10 晚餐決策器

一個給日月光高雄廠 K10 下班時快速決定晚餐的本機前端小工具。它會依照交通方式、預算、心情、飢餓程度、下班時間、雨天狀態與最近吃過的紀錄，從候選清單中加權推薦今晚晚餐。

## 使用方式

直接開啟 `index.html` 即可使用。若想啟用 PWA 快取，可用本機伺服器開啟：

```powershell
python -m http.server 4173
```

然後前往 `http://localhost:4173`。

## 功能

- 一鍵推薦今晚晚餐
- 走路、機車、捷運三種交通時間加權
- 預算、飯麵湯辣、份量、快吃或晚下班情境
- 雨天 / 懶得停車模式
- 最近吃過自動降權
- 今日排除、收藏、停用選項
- 新增自己的常吃店家或餐點
- 每個選項可開 Google Maps 或直接從 K10 導航，推薦卡片內也有地圖入口
- 自訂選項可填 Google Maps 連結；若留空會用店名、區域自動產生地圖搜尋
- localStorage 本機保存
- JSON 匯入 / 匯出
- PWA 基本快取

## 資料說明

預設清單以楠梓科技園區站、加昌路、後昌路、後勁夜市、右昌、德祥路、德賢路等實際周邊晚餐店家為基礎，並為每筆資料提供 Google Maps 查詢目的地。新版預設資料移除了便利商店與量販店，改以餐廳、便當、麵店、火鍋、健康餐盒、夜市、熱炒、海鮮、宵夜店為主。因餐廳營業資訊會變動，建議把你真正常吃的店名或 Google Maps 連結新增到「我的晚餐選項」。

參考節點：

- 日月光高雄總部位於高雄市楠梓區楠梓科技產業園區經三路 26 號：<https://zh.wikipedia.org/wiki/%E6%97%A5%E6%9C%88%E5%85%89%E5%8D%8A%E5%B0%8E%E9%AB%94>
- 楠梓科技園區站位於加昌路及經三路口：<https://zh.wikipedia.org/wiki/%E6%A5%A0%E6%A2%93%E7%A7%91%E6%8A%80%E5%9C%92%E5%8D%80%E7%AB%99>
- 加昌路沿線包含後勁夜市與楠梓科技產業園區：<https://zh.wikipedia.org/wiki/%E5%8A%A0%E6%98%8C%E8%B7%AF>
- 後昌路沿線包含後勁夜市、麥當勞高雄後勁店與莒光市場等節點：<https://zh.wikipedia.org/wiki/%E5%BE%8C%E6%98%8C%E8%B7%AF>

## 檔案

- `index.html`：頁面與 SVG icon sprite
- `styles.css`：響應式介面樣式
- `data.js`：預設晚餐選項
- `app.js`：推薦演算法、localStorage、匯入匯出
- `manifest.webmanifest`：PWA manifest
- `sw.js`：離線快取
- `assets/k10-dinner-icon.svg`：App 圖示
