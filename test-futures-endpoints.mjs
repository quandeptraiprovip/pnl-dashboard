import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';

// Possible Futures listen key endpoints
const endpoints = [
  'https://api.mexc.com/api/v1/private/listen_key',
  'https://api.mexc.com/api/v1/listenKey',
  'https://api.mexc.com/api/v1/listen_key',
  'https://api.mexc.com/api/v1/userDataStream',
  'https://contract.mexc.com/api/v1/private/listen_key',
  'https://futures.mexc.com/api/v1/private/listen_key',
];

console.log('=== Testing Futures Listen Key Endpoints ===\n');

for (const endpoint of endpoints) {
  const timestamp = Date.now().toString();
  const target = apiKey + timestamp;
  const signature = createHmac('sha256', apiSecret).update(target).digest('hex');
  const url = `${endpoint}?signature=${encodeURIComponent(signature)}&timestamp=${timestamp}`;

  console.log(`Testing: ${endpoint}`);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-MEXC-APIKEY': apiKey,
        'Content-Type': 'application/json',
      },
    });

    const text = await response.text();
    console.log(`  Status: ${response.status}`);

    if (response.status === 200) {
      try {
        const json = JSON.parse(text);
        console.log(`  ✅ SUCCESS!`);
        console.log(`  Response:`, JSON.stringify(json, null, 2));
      } catch {
        console.log(`  Response (raw):`, text);
      }
    } else {
      try {
        const json = JSON.parse(text);
        console.log(`  Response: ${json.message || json.msg}`);
      } catch {
        console.log(`  Response: ${text.substring(0, 100)}`);
      }
    }
  } catch (e) {
    console.log(`  Error: ${e.message}`);
  }

  console.log('');
}
