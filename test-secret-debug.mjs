const apiSecret = 'd084e9bf78b244c89ec8742e7a9d39f3';

console.log('=== API Secret Debug ===');
console.log('Length:', apiSecret.length);
console.log('Value:', apiSecret);
console.log('Hex value:', Buffer.from(apiSecret).toString('hex'));
console.log('Has leading space:', apiSecret[0] === ' ');
console.log('Has trailing space:', apiSecret[apiSecret.length - 1] === ' ');
console.log('Trimmed:', apiSecret.trim());
console.log('Trimmed length:', apiSecret.trim().length);

// Check if it's valid hex
const hexRegex = /^[a-f0-9]{32}$/i;
console.log('Is valid 32-char hex:', hexRegex.test(apiSecret));
console.log('Is valid 32-char hex (trimmed):', hexRegex.test(apiSecret.trim()));

// Try with HMAC
import { createHmac } from 'crypto';

const apiKey = 'mx0vglNA8Chf0tDt1l';
const timestamp = '1777463581';

console.log('\n=== HMAC Tests ===');

const tests = [
  { name: 'As is', secret: apiSecret },
  { name: 'Trimmed', secret: apiSecret.trim() },
  { name: 'With newline', secret: apiSecret + '\n' },
];

for (const t of tests) {
  const target = apiKey + timestamp;
  const sig = createHmac('sha256', t.secret).update(target).digest('hex');
  console.log(`\n${t.name} (length: ${t.secret.length})`);
  console.log(`  Secret: "${t.secret}"`);
  console.log(`  Target: ${target}`);
  console.log(`  Signature: ${sig}`);
}
