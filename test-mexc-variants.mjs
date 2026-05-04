import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';
const baseUrl = 'https://api.mexc.com/api/v3/userDataStream';

console.log('=== Testing URL encoding and timestamp placement ===\n');

// Test 1: Exact order in URL - signature then timestamp
const timestamp1 = Date.now().toString();
const target1 = apiKey + timestamp1;
const sig1 = createHmac('sha256', apiSecret).update(target1).digest('hex');
const url1 = `${baseUrl}?signature=${sig1}&timestamp=${timestamp1}`;

console.log('Test 1: signature first in URL, timestamp second');
try {
  const response = await fetch(url1, {
    method: 'POST',
    headers: {
      'ApiKey': apiKey,
      'Content-Type': 'application/json',
    },
  });
  console.log(`Status: ${response.status}`);
  console.log(`Response: ${await response.text()}`);
} catch (e) {
  console.log(`Error: ${e.message}`);
}

// Test 2: Separate tests with each timestamp format
console.log('\n\nTest 2: Different timestamp in query vs used for signing\n');

const formats = [
  { name: 'Sign with ms, query with ms', signTs: Date.now().toString(), queryTs: Date.now().toString() },
  { name: 'Sign with sec, query with sec', signTs: Math.floor(Date.now() / 1000).toString(), queryTs: Math.floor(Date.now() / 1000).toString() },
];

for (const fmt of formats) {
  const target = apiKey + fmt.signTs;
  const sig = createHmac('sha256', apiSecret).update(target).digest('hex');
  const url = `${baseUrl}?signature=${sig}&timestamp=${fmt.queryTs}`;

  console.log(`\n${fmt.name}`);
  console.log(`  Target for signing: ${target}`);
  console.log(`  Signature: ${sig}`);
  console.log(`  Query timestamp: ${fmt.queryTs}`);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'ApiKey': apiKey,
        'Content-Type': 'application/json',
      },
    });
    console.log(`  Status: ${response.status}`);
    const resp = await response.text();
    if (response.status === 200) {
      console.log(`  ✅ SUCCESS: ${resp}`);
    } else {
      console.log(`  Response: ${resp.substring(0, 150)}`);
    }
  } catch (e) {
    console.log(`  Error: ${e.message}`);
  }
}

// Test 3: Maybe API key needs to be in query too?
console.log('\n\nTest 3: API key in query string\n');

const ts3 = Date.now().toString();
const target3 = apiKey + ts3;
const sig3 = createHmac('sha256', apiSecret).update(target3).digest('hex');
const url3 = `${baseUrl}?apiKey=${apiKey}&signature=${sig3}&timestamp=${ts3}`;

console.log(`URL: ${url3}`);

try {
  const response = await fetch(url3, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  console.log(`Status: ${response.status}`);
  console.log(`Response: ${await response.text()}`);
} catch (e) {
  console.log(`Error: ${e.message}`);
}
