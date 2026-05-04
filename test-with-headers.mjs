import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';

console.log('=== Test with API key in Header + Signature in Query ===\n');

const timestamp = Date.now().toString();
const target = apiKey + timestamp;
const signature = createHmac('sha256', apiSecret).update(target).digest('hex');

const url = `${baseUrl}?signature=${signature}&timestamp=${timestamp}`;

console.log('URL:', url);
console.log('Headers:');
console.log('  ApiKey:', apiKey);
console.log('  Request-Time:', timestamp);
console.log('  Signature:', signature);
console.log('');

const headerVariants = [
  {
    name: 'With X-MEXC-APIKEY',
    headers: {
      'X-MEXC-APIKEY': apiKey,
      'Request-Time': timestamp,
      'Content-Type': 'application/json',
    },
  },
  {
    name: 'With ApiKey',
    headers: {
      'ApiKey': apiKey,
      'Request-Time': timestamp,
      'Content-Type': 'application/json',
    },
  },
  {
    name: 'With both',
    headers: {
      'X-MEXC-APIKEY': apiKey,
      'ApiKey': apiKey,
      'Request-Time': timestamp,
      'Content-Type': 'application/json',
    },
  },
  {
    name: 'Minimal (only X-MEXC-APIKEY)',
    headers: {
      'X-MEXC-APIKEY': apiKey,
    },
  },
];

for (const variant of headerVariants) {
  console.log(`Testing: ${variant.name}`);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: variant.headers,
    });

    const text = await response.text();
    console.log(`  Status: ${response.status}`);

    if (response.status === 200) {
      console.log(`  ✅ SUCCESS!`);
      console.log(`  Response: ${text}`);
    } else {
      const json = JSON.parse(text);
      console.log(`  Response: ${json.msg}`);
    }
  } catch (e) {
    console.log(`  ❌ Error: ${e.message}`);
  }

  console.log('');
}
