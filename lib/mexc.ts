export type MexcCredentials = {
  apiKey: string;
  apiSecret: string;
};

export type MexcTrade = {
  id: string;
  orderId: string;
  symbol: string;
  price: string;
  qty: string;
  quoteQty: string;
  commission: string;
  commissionAsset: string;
  time: number;
  isBuyer: boolean;
  isMaker: boolean;
  profit?: number;
  side?: number; // 1=Open Long, 2=Close Short, 3=Open Short, 4=Close Long
};

export type MexcDailyPnL = {
  date: string;
  symbol: string;
  realizedPnl: number;
  totalBuyQty: number;
  totalSellQty: number;
  totalBuyCost: number;
  totalSellProceeds: number;
  netCommission: number;
  tradeCount: number;
};

export type MexcOrderFillEvent = {
  e: 'executionReport';
  s: string;
  S: 'BUY' | 'SELL';
  q: string;
  p: string;
  X: string;
  l: string;
  L: string;
  T: number;
};

export const MEXC_CREDENTIALS_KEY = 'mexc-credentials-v1';
export type TradeMode = 'spot' | 'futures';

export function buildQueryString(params: Record<string, string | number>): string {
  const keys = Object.keys(params).sort();
  return keys.map((key) => `${key}=${encodeURIComponent(params[key])}`).join('&');
}

export function computeDailyPnl(trades: MexcTrade[], symbol: string): MexcDailyPnL[] {
  const grouped = new Map<string, MexcTrade[]>();

  trades.forEach((trade) => {
    // Match both formats (with and without underscore)
    const tradeSymbolNormalized = trade.symbol.replace(/_/g, '');
    const symbolNormalized = symbol.replace(/_/g, '');
    if (tradeSymbolNormalized !== symbolNormalized) return;
    const dateStr = new Date(trade.time).toLocaleDateString('en-CA');
    if (!grouped.has(dateStr)) {
      grouped.set(dateStr, []);
    }
    grouped.get(dateStr)!.push(trade);
  });

  const result: MexcDailyPnL[] = [];

  grouped.forEach((dayTrades, date) => {
    const buys = dayTrades.filter((t) => t.isBuyer);
    const sells = dayTrades.filter((t) => !t.isBuyer);

    const totalBuyCost = buys.reduce((sum, t) => sum + Number(t.quoteQty), 0);
    const totalSellProceeds = sells.reduce((sum, t) => sum + Number(t.quoteQty), 0);
    const totalBuyQty = buys.reduce((sum, t) => sum + Number(t.qty), 0);
    const totalSellQty = sells.reduce((sum, t) => sum + Number(t.qty), 0);

    let netCommission = 0;
    const base = symbol.slice(0, -4);
    const quote = symbol.slice(-4);

    dayTrades.forEach((trade) => {
      const commission = Number(trade.commission);
      if (trade.commissionAsset === quote) {
        netCommission += commission;
      } else if (trade.commissionAsset === base) {
        const price = Number(trade.price);
        netCommission += commission * price;
      }
    });

    let realizedPnl = 0;
    if (totalBuyQty > 0) {
      const proportionalCost = (totalBuyCost * totalSellQty) / totalBuyQty;
      realizedPnl = totalSellProceeds - proportionalCost - netCommission;
    } else {
      realizedPnl = -netCommission;
    }

    result.push({
      date,
      symbol,
      realizedPnl,
      totalBuyQty,
      totalSellQty,
      totalBuyCost,
      totalSellProceeds,
      netCommission,
      tradeCount: dayTrades.length,
    });
  });

  return result.sort((a, b) => a.date.localeCompare(b.date));
}

export function computeFuturesDailyPnl(trades: MexcTrade[], symbol: string): MexcDailyPnL[] {
  const grouped = new Map<string, MexcTrade[]>();

  // Normalize symbol for comparison (remove/add underscore)
  const normalizedSymbol = symbol.includes('_') ? symbol : symbol.replace(/USDT$/, '_USDT');

  trades.forEach((trade) => {
    // Compare with both formats
    if (trade.symbol !== symbol && trade.symbol !== normalizedSymbol) return;
    const dateStr = new Date(trade.time).toLocaleDateString('en-CA');
    if (!grouped.has(dateStr)) {
      grouped.set(dateStr, []);
    }
    grouped.get(dateStr)!.push(trade);
  });

  const result: MexcDailyPnL[] = [];

  grouped.forEach((dayTrades, date) => {
    let realizedPnl = 0;
    let netCommission = 0;
    const opens = dayTrades.filter((t) => t.isBuyer);
    const closes = dayTrades.filter((t) => !t.isBuyer);

    dayTrades.forEach((trade) => {
      const commission = Number(trade.commission);
      netCommission += commission;
    });

    const totalQty = opens.reduce((sum, t) => sum + Number(t.qty), 0);
    const totalOpenCost = opens.reduce((sum, t) => sum + Number(t.quoteQty), 0);
    const totalCloseProceeds = closes.reduce((sum, t) => sum + Number(t.quoteQty), 0);
    const totalCloseQty = closes.reduce((sum, t) => sum + Number(t.qty), 0);

    if (totalQty > 0) {
      const avgOpenPrice = totalOpenCost / totalQty;
      const totalCloseCost = avgOpenPrice * totalCloseQty;
      realizedPnl = totalCloseProceeds - totalCloseCost - netCommission;
    } else {
      realizedPnl = -netCommission;
    }

    result.push({
      date,
      symbol,
      realizedPnl,
      totalBuyQty: totalQty,
      totalSellQty: totalCloseQty,
      totalBuyCost: totalOpenCost,
      totalSellProceeds: totalCloseProceeds,
      netCommission,
      tradeCount: dayTrades.length,
    });
  });

  return result.sort((a, b) => a.date.localeCompare(b.date));
}
