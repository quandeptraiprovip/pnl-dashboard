import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';

// Test different target string formats
const timestamp = Date.now().toString();
const paramString = '';

const targetFormats = [
  { name: 'accessKey + timestamp + paramString', value: apiKey + timestamp + paramString },
  { name: 'paramString + timestamp + accessKey', value: paramString + timestamp + apiKey },
  { name: 'timestamp + accessKey + paramString', value: timestamp + apiKey + paramString },
  { name: 'accessKey + timestamp', value: apiKey + timestamp },
  { name: 'timestamp', value: timestamp },
  // With delimiters
  { name: 'accessKey|timestamp|paramString', value: `${apiKey}|${timestamp}|${paramString}` },
  { name: 'accessKey&timestamp&paramString', value: `${apiKey}&${timestamp}&${paramString}` },
  // Try paramString = empty string vs no param
  { name: 'just accessKey and timestamp (seconds)', value: apiKey + Math.floor(Date.now() / 1000).toString() },
];

console.log('=== Testing Different Target String Formats ===\n');

for (const format of targetFormats) {
  const signature = createHmac('sha256', apiSecret).update(format.value).digest('hex');

  const qsUrl = `${baseUrl}?timestamp=${timestamp}&signature=${encodeURIComponent(signature)}`;

  try {
    const response = await fetch(qsUrl, {
      method: 'POST',
      headers: {
        'ApiKey': apiKey,
        'Content-Type': 'application/json',
      },
    });
    const text = await response.text();
    const status = response.status;
    const isSuccess = status === 200;

    console.log(`${isSuccess ? '✅ SUCCESS' : '❌ FAILED'} - ${format.name}`);
    console.log(`  Target: ${format.value}`);
    console.log(`  Signature: ${signature}`);
    console.log(`  Status: ${status}`);
    console.log(`  Response: ${text.substring(0, 100)}`);
    console.log();
  } catch (error) {
    console.log(`❌ ERROR - ${format.name}`);
    console.log(`  Target: ${format.value}`);
    console.log(`  Error: ${error.message}`);
    console.log();
  }
}
