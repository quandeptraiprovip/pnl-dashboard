import { NextRequest, NextResponse } from 'next/server';
import { signRequest, buildQueryString } from '@/lib/mexc-server';

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('x-mexc-api-key');
  const apiSecret = request.headers.get('x-mexc-api-secret');
  if (!apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Missing api key/secret' }, { status: 400 });
  }

  const results: any[] = [];
  const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';
  const params: Record<string, string | number> = {};
  const paramString = buildQueryString(params);

  // variants: {name, timestamp, place}
  const nowMs = Date.now();
  const variants = [
    { name: 'seconds-header', timestamp: Math.floor(nowMs / 1000).toString(), place: 'header' },
    { name: 'seconds-query', timestamp: Math.floor(nowMs / 1000).toString(), place: 'query' },
    { name: 'ms-header', timestamp: nowMs.toString(), place: 'header' },
    { name: 'ms-query', timestamp: nowMs.toString(), place: 'query' },
  ];

  for (const v of variants) {
    try {
      const signature = signRequest(apiKey, v.timestamp, paramString, apiSecret);
      const headers: Record<string, string> = {
        'X-MEXC-APIKEY': apiKey,
        'ApiKey': apiKey,
        'Request-Time': v.timestamp,
        'Signature': signature,
      };

      let url = baseUrl;
      if (v.place === 'query') {
        const qs = paramString ? `${paramString}&timestamp=${encodeURIComponent(v.timestamp)}&signature=${encodeURIComponent(signature)}` : `timestamp=${encodeURIComponent(v.timestamp)}&signature=${encodeURIComponent(signature)}`;
        url = `${baseUrl}?${qs}`;
      }

      const res = await fetch(url, { method: 'POST', headers });
      const text = await res.text();
      let body: any;
      try { body = JSON.parse(text); } catch { body = text; }
      results.push({ variant: v.name, status: res.status, ok: res.ok, body });
    } catch (e) {
      results.push({ variant: v.name, error: String(e) });
    }
  }

  return NextResponse.json({ results });
}
