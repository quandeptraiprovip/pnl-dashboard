# MongoDB Setup Guide

## 1. Tạo MongoDB Account & Cluster

1. Đăng ký tại [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Tạo cluster (free tier có sẵn)
3. Tạo Database User (Username + Password)
4. Whitelist IP address (hoặc cho phép all IPs)
5. Lấy Connection String

## 2. Connection String Format

```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/pnl?retryWrites=true&w=majority
```

## 3. Thêm vào .env.local

```bash
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/pnl?retryWrites=true&w=majority
```

## 4. Install MongoDB Package (nếu chưa)

```bash
npm install mongoose
```

## 5. Collections sẽ được tạo tự động

- **transactions** - Lưu các lệnh chốt taker
  - Unique index: mexcTradeId (không trùng)
  - Index: symbol, timestamp, userId

- **syncmetadatas** - Lưu sync state
  - Unique index: userId + symbol + mode
  - Lưu lastSyncTime để biết lần cuối sync khi nào

## API Endpoints

### Save Transactions
```
POST /api/transactions/save
Body: {
  "userId": "user123",
  "symbol": "BTC_USDT",
  "mode": "futures",
  "trades": [array of trades from MEXC API]
}
```

### Get All-Time Stats
```
GET /api/transactions/stats?symbol=BTC_USDT&userId=user123
```

Returns:
- totalProfit / totalCommission / netProfit
- Win rate, profitable count, max/min profit
- Daily breakdown

## Usage Flow

1. User selects symbol + lookbackDays
2. Fetch trades from MEXC API
3. Click "Save to DB" → POST /api/transactions/save
   - Auto filters close taker orders
   - Skips duplicates
   - Updates sync metadata
4. View all-time stats → GET /api/transactions/stats
   - Shows cumulative PnL from all time
   - Daily breakdown
