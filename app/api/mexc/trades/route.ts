import { NextRequest, NextResponse } from 'next/server';
import { buildSignedRequest } from '@/lib/mexc-server';
import { MexcTrade } from '@/lib/mexc';

async function fetchTradesChunk(
  baseUrl: string,
  symbol: string,
  startTime: number,
  endTime: number,
  apiKey: string,
  apiSecret: string,
  mode: string,
): Promise<any[]> {
  const signatureInHeader = mode === 'futures';
  const params: Record<string, string | number> = {
    symbol,
    pageSize: 1000,
  };

  if (mode === 'futures') {
    params.start_time = startTime;
    params.end_time = endTime;
  } else {
    params.startTime = startTime;
    params.limit = 1000;
  }

  const { url, headers, body } = buildSignedRequest(baseUrl, params, apiKey, apiSecret, 'GET', signatureInHeader);

  const response = await fetch(url, { headers, body });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('MEXC chunk fetch error:', errorText);
    throw new Error(`Failed to fetch chunk: ${errorText}`);
  }

  const responseData = await response.json();
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData;
  if (Array.isArray(responseData.data)) return responseData.data;
  return [];
}

async function getAllFuturesTrades(
  baseUrl: string,
  symbol: string,
  lookbackDays: number,
  apiKey: string,
  apiSecret: string,
  mode: string,
): Promise<any[]> {
  const allTrades: any[] = [];
  const endTime = Date.now();
  const startTime = endTime - lookbackDays * 24 * 60 * 60 * 1000;

  const CHUNK_DAYS = 7;
  const chunkMs = CHUNK_DAYS * 24 * 60 * 60 * 1000;

  let chunkStart = startTime;

  while (chunkStart < endTime) {
    const chunkEnd = Math.min(chunkStart + chunkMs, endTime);

    console.log(`Fetching trades from ${new Date(chunkStart).toISOString()} to ${new Date(chunkEnd).toISOString()}`);

    const trades = await fetchTradesChunk(baseUrl, symbol, chunkStart, chunkEnd, apiKey, apiSecret, mode);
    allTrades.push(...trades);

    chunkStart = chunkEnd;
  }

  return allTrades;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const symbol = searchParams.get('symbol');
  const lookbackDays = searchParams.get('lookbackDays');
  const mode = searchParams.get('mode') || 'spot';

  const apiKey = request.headers.get('x-mexc-api-key');
  const apiSecret = request.headers.get('x-mexc-api-secret');

  if (!symbol || !apiKey || !apiSecret || !lookbackDays) {
    return NextResponse.json(
      { error: 'Missing required parameters' },
      { status: 400 },
    );
  }

  try {
    console.log('=== MEXC Trades Request ===');
    console.log('Symbol:', symbol);
    console.log('LookbackDays:', lookbackDays);
    console.log('Mode:', mode);

    const baseUrl = mode === 'futures'
      ? 'https://contract.mexc.com/api/v1/private/order/list/order_deals/v3'
      : 'https://api.mexc.com/api/v3/myTrades';

    // Format symbol: Spot = BTCUSDT, Futures = BTC_USDT
    let formattedSymbol = symbol;
    if (mode === 'futures') {
      // Remove underscore if present, then add it back properly
      formattedSymbol = symbol.replace(/_/g, '').replace(/USDT$/, '_USDT');
    }

    let rawTrades: any[] = [];

    if (mode === 'futures') {
      // Futures: Fetch multiple chunks (7 days each)
      rawTrades = await getAllFuturesTrades(baseUrl, formattedSymbol, Number(lookbackDays), apiKey, apiSecret, mode);
    } else {
      // Spot: Single request
      const params: Record<string, string | number> = {
        symbol: formattedSymbol,
        startTime: Date.now() - Number(lookbackDays) * 24 * 60 * 60 * 1000,
        limit: 1000,
      };

      const { url, headers } = buildSignedRequest(baseUrl, params, apiKey, apiSecret, 'GET', false);

      const response = await fetch(url, { headers });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('MEXC API error:', errorText);
        return NextResponse.json(
          { error: 'Failed to fetch trades from MEXC' },
          { status: response.status },
        );
      }

      const responseData = await response.json();
      rawTrades = Array.isArray(responseData) ? responseData : (responseData.data || []);
    }

    console.log('Fetched raw trades:', rawTrades.length);

    let trades: MexcTrade[] = [];

    if (mode === 'futures') {
      // Parse Futures response format
      // Side: 1=Open Long, 2=Close Short, 3=Open Short, 4=Close Long
      trades = rawTrades.map((t: any) => ({
        id: t.id?.toString() || '',
        orderId: t.orderId?.toString() || '',
        symbol: t.symbol,
        price: t.price?.toString() || '0',
        qty: t.vol?.toString() || '0',
        quoteQty: (Number(t.price) * Number(t.vol)).toString(),
        commission: t.fee?.toString() || '0',
        commissionAsset: t.feeCurrency || 'USDT',
        time: t.timestamp || Date.now(),
        // Buy side: 1 (Open Long) or 2 (Close Short)
        isBuyer: t.side === 1 || t.side === 2,
        isMaker: t.taker === false,
        profit: Number(t.profit) || 0,
        side: t.side,
      }));
    } else {
      // Parse Spot response format
      trades = rawTrades;
    }

    console.log('Parsed trades:', trades.length, 'trades');
    return NextResponse.json({ trades });
  } catch (error) {
    console.error('Error fetching MEXC trades:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
