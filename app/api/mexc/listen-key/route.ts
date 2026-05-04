import { NextRequest, NextResponse } from 'next/server';
import { buildSignedRequest } from '@/lib/mexc-server';

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get('x-mexc-api-key');
  const apiSecret = request.headers.get('x-mexc-api-secret');
  const mode = request.headers.get('x-mexc-mode') || 'spot';

  if (!apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Missing API key or secret' }, { status: 400 });
  }

  try {
    console.log('=== Create Listen Key ===');
    console.log('Mode:', mode);
    console.log('API Key:', apiKey?.substring(0, 5) + '...');

    const baseUrl = mode === 'futures'
      ? 'https://contract.mexc.com/api/v1/private/listen_key'
      : 'https://api.mexc.com/api/v3/userDataStream';

    const { url, headers, body } = buildSignedRequest(baseUrl, {}, apiKey, apiSecret, 'POST');

    console.log('Final request to MEXC:');
    console.log('Method: POST');
    console.log('URL:', url);
    console.log('Headers:', JSON.stringify(headers, null, 2));
    console.log('Body:', body);

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
    });

    console.log('MEXC Response Status:', response.status);

    const responseText = await response.text();
    console.log('MEXC Response Text:', responseText);
    console.log('MEXC Response Status:', response.status);

    if (!response.ok) {
      console.error('MEXC listen key error:', responseText);
      return NextResponse.json(
        { error: `Failed to create listen key: ${responseText}` },
        { status: response.status },
      );
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      console.error('Failed to parse response:', responseText);
      return NextResponse.json(
        { error: `Invalid response format: ${responseText}` },
        { status: 500 },
      );
    }

    console.log('Parsed response data:', JSON.stringify(data, null, 2));

    // Try different key names (listenKey, listen_key, etc)
    const listenKey = data.listenKey || data.listen_key || data.data?.listenKey;
    if (!listenKey) {
      console.error('No listenKey found in response:', data);
      return NextResponse.json(
        { error: `No listen key in response: ${JSON.stringify(data)}`, fullResponse: data },
        { status: 400 },
      );
    }

    return NextResponse.json({ listenKey });
  } catch (error) {
    console.error('Error creating listen key:', error);
    return NextResponse.json(
      { error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown'}` },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const apiKey = request.headers.get('x-mexc-api-key');
  const apiSecret = request.headers.get('x-mexc-api-secret');
  const listenKey = request.headers.get('x-mexc-listen-key');
  const mode = request.headers.get('x-mexc-mode') || 'spot';

  if (!apiKey || !apiSecret || !listenKey) {
    return NextResponse.json(
      { error: 'Missing API key, secret or listen key' },
      { status: 400 },
    );
  }

  try {
    const baseUrl = mode === 'futures'
      ? 'https://contract.mexc.com/api/v1/private/listen_key'
      : 'https://api.mexc.com/api/v3/userDataStream';

    const { url, headers, body } = buildSignedRequest(
      baseUrl,
      { listenKey },
      apiKey,
      apiSecret,
      'PUT',
    );

    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('MEXC listen key keepalive error:', errorText);
      return NextResponse.json(
        { error: `Failed to extend listen key: ${errorText}` },
        { status: response.status },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error extending listen key:', error);
    return NextResponse.json(
      { error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown'}` },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const apiKey = request.headers.get('x-mexc-api-key');
  const apiSecret = request.headers.get('x-mexc-api-secret');
  const listenKey = request.headers.get('x-mexc-listen-key');
  const mode = request.headers.get('x-mexc-mode') || 'spot';

  if (!apiKey || !apiSecret || !listenKey) {
    return NextResponse.json(
      { error: 'Missing API key, secret or listen key' },
      { status: 400 },
    );
  }

  try {
    const baseUrl = mode === 'futures'
      ? 'https://contract.mexc.com/api/v1/private/listen_key'
      : 'https://api.mexc.com/api/v3/userDataStream';

    const { url, headers } = buildSignedRequest(
      baseUrl,
      { listenKey },
      apiKey,
      apiSecret,
      'DELETE',
    );

    const response = await fetch(url, {
      method: 'DELETE',
      headers,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('MEXC listen key delete error:', errorText);
      return NextResponse.json(
        { error: `Failed to delete listen key: ${errorText}` },
        { status: response.status },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting listen key:', error);
    return NextResponse.json(
      { error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown'}` },
      { status: 500 },
    );
  }
}
