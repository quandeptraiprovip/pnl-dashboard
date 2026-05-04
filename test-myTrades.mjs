import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';

// Test spot trades endpoint instead
const baseUrl = 'https://api.mexc.com/api/v3/myTrades';

console.log('=== Test Spot Trades Endpoint (API Verification) ===\n');

const timestamp = Date.now().toString();

// Build query string: symbol=BTCUSDT&limit=10
const params = 'limit=10&symbol=BTCUSDT';
const target = apiKey + timestamp + params;
const signature = createHmac('sha256', apiSecret).update(target).digest('hex');

const url = `${baseUrl}?${params}&signature=${signature}&timestamp=${timestamp}`;

console.log('URL:', url);
console.log('Target for signing:', target);
console.log('Signature:', signature);
console.log('');

try {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'X-MEXC-APIKEY': apiKey,
    },
  });

  const text = await response.text();
  console.log(`Status: ${response.status}`);

  if (response.status === 200) {
    const data = JSON.parse(text);
    console.log(`✅ SUCCESS! Got ${Array.isArray(data) ? data.length : 'response'} trades`);
    console.log('First few lines:', text.substring(0, 200));
  } else {
    try {
      const json = JSON.parse(text);
      console.log(`Response: ${json.msg} (code: ${json.code})`);
    } catch {
      console.log(`Response: ${text}`);
    }
  }
} catch (e) {
  console.log(`Error: ${e.message}`);
}
