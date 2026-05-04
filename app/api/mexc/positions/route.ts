import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

function createHmacSha256(secret: string, message: string): string {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

export async function GET(request: NextRequest) {
  try {
    const symbol = request.nextUrl.searchParams.get('symbol');
    console.log('🔍 [positions] Request received - symbol:', symbol);

    const apiKey = request.cookies.get('mexc_api_key')?.value;
    const apiSecret = request.cookies.get('mexc_api_secret')?.value;

    console.log('🔍 [positions] Credentials check - apiKey exists:', !!apiKey, 'apiSecret exists:', !!apiSecret);

    if (!apiKey || !apiSecret) {
      console.error('❌ [positions] Missing credentials');
      return NextResponse.json(
        { error: 'MEXC credentials not found' },
        { status: 401 },
      );
    }

    const timestamp = Date.now();
    const paramString = '';
    const signatureMessage = apiKey + timestamp + paramString;
    const signature = createHmacSha256(apiSecret, signatureMessage);

    let url = `https://contract.mexc.com/api/v1/private/position/open_positions`;
    if (symbol) {
      url += `?symbol=${symbol}`;
    }

    console.log('📊 [positions] Fetching from MEXC:', url);
    console.log('📊 [positions] Headers - ApiKey:', apiKey.slice(0, 8) + '...', 'Request-Time:', timestamp, 'Signature:', signature.slice(0, 16) + '...');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'ApiKey': apiKey,
        'Request-Time': timestamp.toString(),
        'Signature': signature,
        'Content-Type': 'application/json',
      },
    });

    console.log('📊 [positions] Response status:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ [positions] MEXC API Error (status ' + response.status + '):', errorText);
      return NextResponse.json(
        { error: `MEXC API error: ${errorText}` },
        { status: response.status },
      );
    }

    const data = await response.json();
    console.log('📊 [positions] Response data structure - keys:', Object.keys(data), 'full response:', JSON.stringify(data).slice(0, 1000));

    // MEXC returns success: false in the response body even with HTTP 200
    if (data.success === false) {
      console.error('❌ [positions] MEXC API returned error:', data.message, 'code:', data.code);
      return NextResponse.json(
        { error: `MEXC API Error: ${data.message}` },
        { status: 400 },
      );
    }

    if (!data.data || !Array.isArray(data.data)) {
      console.error('❌ [positions] Unexpected MEXC response format:', JSON.stringify(data).slice(0, 500));
      console.error('❌ [positions] data.data type:', typeof data.data, 'is array:', Array.isArray(data.data));
      throw new Error(`Unexpected response format from MEXC API. Got: ${JSON.stringify(Object.keys(data))}`);
    }

    console.log('📊 [positions] Found', data.data.length, 'positions');

    // Fetch mark prices for all symbols
    const symbols = [...new Set(data.data.map((pos: any) => pos.symbol))] as string[];
    console.log('📊 [positions] Fetching mark prices for symbols:', symbols);
    const markPrices: Record<string, number> = {};

    for (const sym of symbols) {
      try {
        const tickerUrl = `https://contract.mexc.com/api/v1/contract/ticker?symbol=${sym}`;
        console.log('🔍 [positions] Fetching ticker for', sym);
        const tickerRes = await fetch(tickerUrl);

        if (tickerRes.ok) {
          const tickerData = await tickerRes.json();
          console.log('📊 [positions] Ticker response for', sym, ':', JSON.stringify(tickerData).slice(0, 200));
          if (tickerData.data) {
            markPrices[sym] = Number(tickerData.data.lastPrice) || 0;
            console.log('📊 [positions] Mark price for', sym, ':', markPrices[sym]);
          }
        } else {
          console.warn(`⚠️ [positions] Failed to fetch ticker for ${sym} (status ${tickerRes.status})`);
        }
      } catch (e) {
        console.warn(`⚠️ [positions] Exception fetching mark price for ${sym}:`, e);
      }
    }

    const positions = data.data.map((pos: any) => {
      const positionType = pos.positionType || 1;
      const holdVol = Number(pos.holdVol) || 0;
      const holdAvgPrice = Number(pos.holdAvgPrice) || 0;
      const markPrice = markPrices[pos.symbol] || holdAvgPrice;
      const initialMargin = Number(pos.im) || 0;

      // Calculate unrealized PnL
      // contractSize = 0.0001 for USDT-margined perpetuals
      const contractSize = 0.0001;
      let unrealizedPnl = 0;

      if (positionType === 1) {
        // Long: PnL = (markPrice - entryPrice) * size * contractSize
        unrealizedPnl = (markPrice - holdAvgPrice) * holdVol * contractSize;
      } else {
        // Short: PnL = (entryPrice - markPrice) * size * contractSize
        unrealizedPnl = (holdAvgPrice - markPrice) * holdVol * contractSize;
      }

      return {
        symbol: pos.symbol,
        side: positionType === 1 ? 'Long' : 'Short',
        size: holdVol,
        entryPrice: holdAvgPrice,
        markPrice,
        unrealizedPnl,
        initialMargin,
        leverage: Number(pos.leverage) || 1,
        liquidatePrice: Number(pos.liquidatePrice) || 0,
        openTime: Number(pos.createTime) || 0,
      };
    });

    console.log('✅ Found positions:', positions.length);

    return NextResponse.json({ positions });
  } catch (error) {
    console.error('❌ Error fetching positions:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
