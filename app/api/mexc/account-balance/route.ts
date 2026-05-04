import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

function createHmacSha256(secret: string, message: string): string {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

export async function GET(request: NextRequest) {
  try {
    const mode = request.nextUrl.searchParams.get('mode') || 'futures';
    console.log('🔍 [balance] Request received - mode:', mode);

    // Get credentials from httpOnly cookies (secure, not exposed in client)
    const apiKey = request.cookies.get('mexc_api_key')?.value;
    const apiSecret = request.cookies.get('mexc_api_secret')?.value;

    console.log('🔍 [balance] Credentials check - apiKey exists:', !!apiKey, 'apiSecret exists:', !!apiSecret);

    if (!apiKey || !apiSecret) {
      console.error('❌ [balance] Missing credentials');
      return NextResponse.json(
        { error: 'MEXC credentials not found. Please set them up first.' },
        { status: 401 },
      );
    }

    let totalBalance = 0;

    if (mode === 'futures') {
      try {
        // Futures: https://contract.mexc.com/api/v1/private/account/assets
        const timestamp = Date.now();
        const paramString = `timestamp=${timestamp}`;
        const signatureMessage = apiKey + timestamp + paramString;
        const signature = createHmacSha256(apiSecret, signatureMessage);

        const url = `https://contract.mexc.com/api/v1/private/account/assets?${paramString}`;

        console.log('📊 [balance] Fetching Futures Balance...');
        console.log('📊 [balance] URL:', url);
        console.log('📊 [balance] Request headers:', {
          ApiKey: apiKey.slice(0, 8) + '...',
          'Request-Time': timestamp,
          Signature: signature.slice(0, 16) + '...',
        });

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'ApiKey': apiKey,
            'Request-Time': timestamp.toString(),
            'Signature': signature,
            'Content-Type': 'application/json',
          },
        });

        console.log('📊 [balance] Response status:', response.status, response.statusText);

        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ [balance] MEXC API Error (status ' + response.status + '):', errorText);
          return NextResponse.json(
            { error: `MEXC API error: ${errorText}` },
            { status: response.status },
          );
        }

        const data = await response.json();
        console.log('📊 [balance] Response data - keys:', Object.keys(data), 'full response:', JSON.stringify(data).slice(0, 1000));

        // MEXC returns success: false in the response body even with HTTP 200
        if (data.success === false) {
          console.error('❌ [balance] MEXC API returned error:', data.message, 'code:', data.code);
          return NextResponse.json(
            { error: `MEXC API Error: ${data.message}` },
            { status: 400 },
          );
        }

        // Futures format: { data: [{ currency, cashBalance, ... }] }
        if (data.data && Array.isArray(data.data)) {
          console.log('📊 [balance] Found', data.data.length, 'assets');
          const usdtAsset = data.data.find((asset: any) => asset.currency === 'USDT');
          console.log('📊 [balance] USDT asset:', JSON.stringify(usdtAsset).slice(0, 300));
          totalBalance = usdtAsset ? Number(usdtAsset.cashBalance || usdtAsset.availableBalance || 0) : 0;
          console.log('✅ [balance] Futures Balance:', totalBalance);
        } else {
          console.error('❌ [balance] Unexpected response format - data.data:', data.data, 'is array:', Array.isArray(data.data));
          throw new Error('Unexpected response format from MEXC API');
        }
      } catch (futuresError) {
        console.error('Futures balance fetch error:', futuresError);
        throw new Error(
          futuresError instanceof Error ? futuresError.message : 'Failed to fetch futures balance',
        );
      }
    } else {
      try {
        // Spot: https://api.mexc.com/api/v3/account
        const timestamp = Date.now();
        const paramString = `timestamp=${timestamp}`;
        const signature = createHmacSha256(apiSecret, paramString);

        const url = `https://api.mexc.com/api/v3/account?${paramString}&signature=${signature}`;

        console.log('📊 [balance] Fetching Spot Balance...');
        console.log('📊 [balance] URL:', url);

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'X-MEXC-APIKEY': apiKey,
            'Content-Type': 'application/json',
          },
        });

        console.log('📊 [balance] Response status:', response.status, response.statusText);

        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ [balance] MEXC API Error (status ' + response.status + '):', errorText);
          return NextResponse.json(
            { error: `MEXC API error: ${errorText}` },
            { status: response.status },
          );
        }

        const data = await response.json();
        console.log('📊 [balance] Response data - keys:', Object.keys(data), 'full response:', JSON.stringify(data).slice(0, 1000));

        // MEXC returns success: false in the response body even with HTTP 200
        if (data.success === false) {
          console.error('❌ [balance] MEXC API returned error:', data.message, 'code:', data.code);
          return NextResponse.json(
            { error: `MEXC API Error: ${data.message}` },
            { status: 400 },
          );
        }

        // Spot format: { balances: [{ asset, free, locked }] }
        if (data.balances && Array.isArray(data.balances)) {
          console.log('📊 [balance] Found', data.balances.length, 'balances');
          const usdtBalance = data.balances.find((b: any) => b.asset === 'USDT');
          console.log('📊 [balance] USDT balance:', JSON.stringify(usdtBalance).slice(0, 300));
          totalBalance = usdtBalance ? Number(usdtBalance.free) + Number(usdtBalance.locked) : 0;
          console.log('✅ [balance] Spot Balance:', totalBalance);
        } else {
          console.error('❌ [balance] Unexpected response format - data.balances:', data.balances, 'is array:', Array.isArray(data.balances));
          throw new Error('Unexpected response format from MEXC API');
        }
      } catch (spotError) {
        console.error('❌ [balance] Spot balance fetch error:', spotError);
        throw new Error(spotError instanceof Error ? spotError.message : 'Failed to fetch spot balance');
      }
    }

    return NextResponse.json({
      balance: totalBalance,
      mode,
    });
  } catch (error) {
    console.error('❌ Error fetching MEXC balance:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 },
    );
  }
}
