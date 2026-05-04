import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const endpoint = 'https://api.mexc.com/api/v1/private/listen_key';

console.log('=== Testing Different Target String Formats for Futures ===\n');

const timestamp = Date.now().toString();

// Different target string formats
const formats = [
  { name: 'accessKey + timestamp', target: apiKey + timestamp },
  { name: 'timestamp + accessKey', target: timestamp + apiKey },
  { name: 'timestamp alone', target: timestamp },
  { name: 'accessKey alone', target: apiKey },
  { name: 'empty string', target: '' },
  { name: 'accessKey + timestamp (seconds)', target: apiKey + Math.floor(Date.now() / 1000).toString() },
];

for (const fmt of formats) {
  const signature = createHmac('sha256', apiSecret).update(fmt.target).digest('hex');
  const url = `${endpoint}?signature=${encodeURIComponent(signature)}&timestamp=${timestamp}`;

  console.log(`Testing: ${fmt.name}`);
  console.log(`  Target: "${fmt.target}"`);
  console.log(`  Signature: ${signature.substring(0, 20)}...`);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-MEXC-APIKEY': apiKey,
        'Content-Type': 'application/json',
      },
    });

    const text = await response.text();
    if (response.status === 200) {
      try {
        const json = JSON.parse(text);
        if (json.success) {
          console.log(`  ✅ SUCCESS!`);
          console.log(`  listenKey: ${json.listenKey || json.listen_key}`);
        } else {
          console.log(`  Status: ${response.status}, Code: ${json.code}, Message: ${json.message}`);
        }
      } catch {
        console.log(`  Response: ${text}`);
      }
    } else {
      console.log(`  Status: ${response.status}`);
    }
  } catch (e) {
    console.log(`  Error: ${e.message}`);
  }

  console.log('');
}
