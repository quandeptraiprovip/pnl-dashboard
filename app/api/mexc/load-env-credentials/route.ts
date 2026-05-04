import { NextResponse } from 'next/server';

export async function POST() {
  try {
    console.log('🔍 [load-env-credentials] Route called');
    const apiKey = process.env.MEXC_API_KEY;
    const apiSecret = process.env.MEXC_API_SECRET;

    console.log('🔍 [load-env-credentials] MEXC_API_KEY from env:', apiKey ? apiKey.slice(0, 8) + '...' : 'NOT FOUND');
    console.log('🔍 [load-env-credentials] MEXC_API_SECRET from env:', apiSecret ? apiSecret.slice(0, 8) + '...' : 'NOT FOUND');

    if (!apiKey || !apiSecret) {
      console.error('❌ [load-env-credentials] Missing credentials');
      return NextResponse.json(
        { error: 'MEXC credentials not found in .env.local' },
        { status: 400 },
      );
    }

    // Store in httpOnly cookie
    const response = NextResponse.json({
      success: true,
      message: 'Credentials loaded from .env',
      apiKey: apiKey.slice(0, 8) + '...',
    });

    response.cookies.set('mexc_api_key', apiKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    response.cookies.set('mexc_api_secret', apiSecret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    console.log('✅ [load-env-credentials] Cookies set successfully');
    return response;
  } catch (error) {
    console.error('❌ [load-env-credentials] Error:', error);
    return NextResponse.json(
      { error: 'Failed to load credentials' },
      { status: 500 },
    );
  }
}
