import { createHmac } from 'crypto';
import { buildQueryString } from './mexc';

export function signRequest(accessKey: string, timestamp: string, paramString: string, apiSecret: string): string {
  const targetString = accessKey + timestamp + paramString;
  return createHmac('sha256', apiSecret).update(targetString).digest('hex');
}

export function buildSignedRequest(
  baseUrl: string,
  params: Record<string, string | number>,
  accessKey: string,
  apiSecret: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  signatureInHeader: boolean = false,
): { url: string; headers: Record<string, string>; body?: string } {
  // Timestamp must be in milliseconds as a string per MEXC OPEN-API
  const timestamp = Date.now().toString();

  let paramString: string;
  let body: string | undefined;

  if (method === 'POST' || method === 'PUT') {
    // For POST/PUT: use JSON body as parameter string for signing
    paramString = Object.keys(params).length > 0 ? JSON.stringify(params) : '';
    body = paramString;
  } else {
    // For GET/DELETE: use query string (dictionary sorted)
    paramString = buildQueryString(params);
  }

  const signature = signRequest(accessKey, timestamp, paramString, apiSecret);

  console.log('Method:', method);
  console.log('AccessKey:', accessKey);
  console.log('Timestamp (ms):', timestamp);
  console.log('Param String:', paramString);
  console.log('Target String:', accessKey + timestamp + paramString);
  console.log('Signature:', signature);

  let url: string;
  const headers: Record<string, string> = {
    ApiKey: accessKey,
    'Request-Time': timestamp,
    'Content-Type': 'application/json',
  };

  if (signatureInHeader) {
    // For Futures: signature in header
    headers.Signature = signature;
    url = paramString && (method === 'GET' || method === 'DELETE') ? `${baseUrl}?${paramString}` : baseUrl;
  } else {
    // For Spot: signature in query string
    if (method === 'GET' || method === 'DELETE') {
      url = paramString ? `${baseUrl}?${paramString}` : baseUrl;
    } else {
      url = `${baseUrl}?signature=${encodeURIComponent(signature)}&timestamp=${timestamp}`;
    }
  }

  return {
    url,
    headers,
    ...(body !== undefined && { body }),
  };
}
