import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'crypto';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { apiKey, apiSecret } = body;

  if (!apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Missing apiKey or apiSecret' }, { status: 400 });
  }

  // Test signature with myTrades endpoint
  const timestamp = Date.now().toString();
  const params = 'limit=10&symbol=BTCUSDT';
  const targetString = apiKey + timestamp + params;
  const signature = createHmac('sha256', apiSecret).update(targetString).digest('hex');

  const url = `https://api.mexc.com/api/v3/myTrades?${params}&signature=${signature}&timestamp=${timestamp}`;

  console.log('Debug Test:');
  console.log('  API Key:', apiKey);
  console.log('  API Secret:', apiSecret);
  console.log('  Target String:', targetString);
  console.log('  Signature:', signature);
  console.log('  URL:', url);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-MEXC-APIKEY': apiKey,
      },
    });

    const text = await response.text();
    let responseData;
    try {
      responseData = JSON.parse(text);
    } catch {
      responseData = text;
    }

    return NextResponse.json({
      status: response.status,
      success: response.status === 200,
      response: responseData,
      debug: {
        apiKey: apiKey.substring(0, 5) + '...',
        timestamp,
        targetString,
        signature: signature.substring(0, 20) + '...',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
