import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/myTrades';

console.log('=== Test Different Hash Algorithms ===\n');

const timestamp = Date.now().toString();
const params = 'limit=10&symbol=BTCUSDT';
const target = apiKey + timestamp + params;

const algorithms = ['sha256', 'sha1', 'md5', 'sha512'];

for (const algo of algorithms) {
  try {
    const signature = createHmac(algo, apiSecret).update(target).digest('hex');
    const url = `${baseUrl}?${params}&signature=${signature}&timestamp=${timestamp}`;

    console.log(`Testing: HMAC-${algo.toUpperCase()}`);
    console.log(`  Signature: ${signature.substring(0, 20)}...`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-MEXC-APIKEY': apiKey,
      },
    });

    const text = await response.text();

    if (response.status === 200) {
      console.log(`  ✅ SUCCESS!`);
      console.log(`  Response: ${text.substring(0, 100)}`);
    } else {
      try {
        const json = JSON.parse(text);
        console.log(`  Status: ${response.status} - ${json.msg}`);
      } catch {
        console.log(`  Status: ${response.status}`);
      }
    }
  } catch (e) {
    console.log(`  Error: ${e.message}`);
  }

  console.log('');
}
