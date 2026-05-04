import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

function createHmacSha256(secret: string, message: string): string {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

export async function GET(request: NextRequest) {
  try {
    // Get credentials from cookies
    const apiKey = request.cookies.get('mexc_api_key')?.value;
    const apiSecret = request.cookies.get('mexc_api_secret')?.value;

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        {
          status: '❌ No credentials found in cookies',
          apiKey: 'Not set',
          apiSecret: 'Not set',
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      status: '✅ Credentials found',
      apiKey: apiKey.slice(0, 8) + '...' + apiKey.slice(-4),
      apiSecret: '***' + apiSecret.slice(-4),
      message: 'Credentials stored securely. Now test "Get from MEXC" button.',
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: '❌ Error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
