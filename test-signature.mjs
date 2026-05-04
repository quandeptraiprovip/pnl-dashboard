import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const timestamp = Date.now().toString();

// Para POST với body rỗng
const paramString = ''; // empty body for POST
const targetString = apiKey + timestamp + paramString;
const signature = createHmac('sha256', apiSecret).update(targetString).digest('hex');

console.log('=== MEXC Listen Key Signature Test ===');
console.log('API Key:', apiKey);
console.log('API Secret:', apiSecret);
console.log('Timestamp (ms):', timestamp);
console.log('Param String (empty):', paramString);
console.log('Target String:', targetString);
console.log('Signature:', signature);
console.log('\n=== Test Variants ===');

// Test different timestamp formats
const nowMs = Date.now();
const nowSec = Math.floor(nowMs / 1000);

const variants = [
  { name: 'Milliseconds', ts: nowMs.toString(), param: '' },
  { name: 'Seconds', ts: nowSec.toString(), param: '' },
];

variants.forEach(v => {
  const target = apiKey + v.ts + v.param;
  const sig = createHmac('sha256', apiSecret).update(target).digest('hex');
  console.log(`\n${v.name}:`);
  console.log(`  Timestamp: ${v.ts}`);
  console.log(`  Target: ${target}`);
  console.log(`  Signature: ${sig}`);
});

// Test with query string (in case API expects it)
console.log('\n=== With Query String ===');
const queryString = '';
const targetWithQS = apiKey + timestamp + queryString;
const sigWithQS = createHmac('sha256', apiSecret).update(targetWithQS).digest('hex');
console.log('Query String:', queryString);
console.log('Target:', targetWithQS);
console.log('Signature:', sigWithQS);
