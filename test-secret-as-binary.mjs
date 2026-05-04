import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecretHex = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';

// Convert hex to binary
const apiSecretBinary = Buffer.from(apiSecretHex, 'hex');

console.log('=== Test with API Secret as Binary (Hex Decoded) ===\n');

const timestamp = Date.now().toString();
const target = apiKey + timestamp;

const tests = [
  {
    name: 'Secret as string (original)',
    secret: apiSecretHex,
  },
  {
    name: 'Secret as buffer (hex decoded)',
    secret: apiSecretBinary,
  },
];

for (const test of tests) {
  const signature = createHmac('sha256', test.secret).update(target).digest('hex');
  const url = `${baseUrl}?signature=${signature}&timestamp=${timestamp}`;

  console.log(`Testing: ${test.name}`);
  console.log(`  Secret type: ${typeof test.secret}`);
  console.log(`  Secret length: ${test.secret.length}`);
  console.log(`  Target: ${target}`);
  console.log(`  Signature: ${signature}`);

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
      console.log(`  ✅ SUCCESS!`);
      console.log(`  Response: ${text}`);
    } else {
      try {
        const json = JSON.parse(text);
        console.log(`  Response: ${json.msg}`);
      } catch {
        console.log(`  Response: ${text}`);
      }
    }
  } catch (e) {
    console.log(`  Error: ${e.message}`);
  }

  console.log('');
}
