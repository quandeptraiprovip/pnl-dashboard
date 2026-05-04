import { NextRequest, NextResponse } from 'next/server';

const endpoints = [
  'https://contract.mexc.com/api/v1/contract/symbols',
  'https://contract.mexc.com/api/v1/contract/public/symbols',
  'https://api.mexc.com/api/v3/exchangeInfo',
  'https://api.mexc.com/api/v1/market/symbols',
  'https://www.mexc.com/open/api/v2/market/symbols',
  'https://api.mexc.com/api/v1/contracts/public/symbols',
];

export async function GET(_request: NextRequest) {
  const tryResults: Array<any> = [];

  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      let body: any;
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }

      tryResults.push({ url, status: res.status, ok: res.ok, body });

      // Heuristic: if the body looks like a symbol list, return immediately
      if (res.ok && (Array.isArray(body) || body?.data || body?.symbols || (body?.success === true && body?.data))) {
        return NextResponse.json({ source: url, body, tryResults });
      }
    } catch (error) {
      tryResults.push({ url, error: String(error) });
    }
  }

  return NextResponse.json({ success: false, message: 'No public symbols endpoint returned a symbol list', tryResults }, { status: 502 });
}
