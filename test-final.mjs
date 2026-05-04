import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';

console.log('=== Testing userDataStream with Different Timestamp Formats ===\n');

// Test 1: Milliseconds
const msTimestamp = Date.now().toString();
const msTarget = apiKey + msTimestamp;
const msSig = createHmac('sha256', apiSecret).update(msTarget).digest('hex');
const msUrl = `${baseUrl}?signature=${encodeURIComponent(msSig)}&timestamp=${msTimestamp}`;

console.log('Test 1: MILLISECONDS');
console.log('  Timestamp:', msTimestamp);
console.log('  Target:', msTarget);
console.log('  Signature:', msSig.substring(0, 20) + '...');

try {
  const res1 = await fetch(msUrl, {
    method: 'POST',
    headers: {
      'X-MEXC-APIKEY': apiKey,
      'Content-Type': 'application/json',
    },
  });
  const text1 = await res1.text();
  console.log('  Status:', res1.status);
  if (res1.status === 200) {
    console.log('  ✅ SUCCESS!');
    console.log('  Response:', text1);
  } else {
    const json = JSON.parse(text1);
    console.log('  Response:', json.msg);
  }
} catch (e) {
  console.log('  Error:', e.message);
}

// Test 2: Seconds
console.log('\nTest 2: SECONDS');
const secTimestamp = Math.floor(Date.now() / 1000).toString();
const secTarget = apiKey + secTimestamp;
const secSig = createHmac('sha256', apiSecret).update(secTarget).digest('hex');
const secUrl = `${baseUrl}?signature=${encodeURIComponent(secSig)}&timestamp=${secTimestamp}`;

console.log('  Timestamp:', secTimestamp);
console.log('  Target:', secTarget);
console.log('  Signature:', secSig.substring(0, 20) + '...');

try {
  const res2 = await fetch(secUrl, {
    method: 'POST',
    headers: {
      'X-MEXC-APIKEY': apiKey,
      'Content-Type': 'application/json',
    },
  });
  const text2 = await res2.text();
  console.log('  Status:', res2.status);
  if (res2.status === 200) {
    console.log('  ✅ SUCCESS!');
    console.log('  Response:', text2);
  } else {
    const json = JSON.parse(text2);
    console.log('  Response:', json.msg);
  }
} catch (e) {
  console.log('  Error:', e.message);
}

// Test 3: Maybe the body needs to be in params?
console.log('\nTest 3: With empty string parameter in query');
const ms3Timestamp = Date.now().toString();
const ms3Target = apiKey + ms3Timestamp + '';  // Add empty param
const ms3Sig = createHmac('sha256', apiSecret).update(ms3Target).digest('hex');
const ms3Url = `${baseUrl}?signature=${encodeURIComponent(ms3Sig)}&timestamp=${ms3Timestamp}`;

console.log('  Timestamp:', ms3Timestamp);
console.log('  Target (with empty param):', ms3Target);
console.log('  Signature:', ms3Sig.substring(0, 20) + '...');

try {
  const res3 = await fetch(ms3Url, {
    method: 'POST',
    headers: {
      'X-MEXC-APIKEY': apiKey,
      'Content-Type': 'application/json',
    },
  });
  const text3 = await res3.text();
  console.log('  Status:', res3.status);
  if (res3.status === 200) {
    console.log('  ✅ SUCCESS!');
    console.log('  Response:', text3);
  } else {
    const json = JSON.parse(text3);
    console.log('  Response:', json.msg);
  }
} catch (e) {
  console.log('  Error:', e.message);
}
