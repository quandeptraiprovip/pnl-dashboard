import { NextResponse } from 'next/server';

export async function GET() {
  const apiKey = process.env.MEXC_API_KEY;
  const apiSecret = process.env.MEXC_API_SECRET;

  if (!apiKey || !apiSecret) {
    return NextResponse.json(null);
  }

  return NextResponse.json({
    apiKey,
    apiSecret,
  });
}
