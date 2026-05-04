import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const timestamp = Date.now().toString();

function sign(paramString) {
  const targetString = apiKey + timestamp + paramString;
  return createHmac('sha256', apiSecret).update(targetString).digest('hex');
}

const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';
const paramString = '';
const signature = sign(paramString);

console.log('=== Test 1: Headers Only (Signature in header) ===');
try {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'ApiKey': apiKey,
      'Request-Time': timestamp,
      'Signature': signature,
      'Content-Type': 'application/json',
    },
  });
  const text = await response.text();
  console.log('Status:', response.status);
  console.log('Response:', text);
} catch (error) {
  console.error('Error:', error.message);
}

console.log('\n=== Test 2: Query String (Signature in URL) ===');
try {
  const qsUrl = `${baseUrl}?timestamp=${timestamp}&signature=${signature}`;
  const response = await fetch(qsUrl, {
    method: 'POST',
    headers: {
      'ApiKey': apiKey,
      'Content-Type': 'application/json',
    },
  });
  const text = await response.text();
  console.log('Status:', response.status);
  console.log('Response:', text);
} catch (error) {
  console.error('Error:', error.message);
}

console.log('\n=== Test 3: Headers + Query String ===');
try {
  const qsUrl = `${baseUrl}?timestamp=${timestamp}&signature=${signature}`;
  const response = await fetch(qsUrl, {
    method: 'POST',
    headers: {
      'ApiKey': apiKey,
      'Request-Time': timestamp,
      'Signature': signature,
      'Content-Type': 'application/json',
    },
  });
  const text = await response.text();
  console.log('Status:', response.status);
  console.log('Response:', text);
} catch (error) {
  console.error('Error:', error.message);
}

console.log('\n=== Debug Info ===');
console.log('API Key:', apiKey);
console.log('Timestamp:', timestamp);
console.log('Signature:', signature);
console.log('Target String:', apiKey + timestamp + paramString);
