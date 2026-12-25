import fs from 'node:fs';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const envPath = new URL('./.env', import.meta.url);
const secretsPath = new URL('./o-secrets.json', import.meta.url);
let envText = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const getEnv = name => {
  const match = envText.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return match ? match[1].trim() : '';
};
const rl = readline.createInterface({ input, output });
try {
  let accessToken = getEnv('O_ACCESS_TOKEN');
  let accessTokenHash = getEnv('O_ACCESS_TOKEN_HASH');
  let generatedToken = false;
  let composioKey = getEnv('COMPOSIO_API_KEY');
  let createdSecrets = false;
  if (!fs.existsSync(secretsPath)) {
    if (!composioKey) {
      console.log('\nEnter your Composio project API key. It will be encrypted before being saved.\n');
      composioKey = (await rl.question('Composio API key: ')).trim();
    }
    if (!composioKey) throw new Error('Composio API key cannot be empty.');
    const password = await rl.question('Create a backend vault password (8+ characters): ');
    if (password.length < 8) throw new Error('Vault password must be at least 8 characters.');
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const key = crypto.pbkdf2Sync(password, salt, 310000, 32, 'sha256');
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(composioKey, 'utf8'), cipher.final()]);
    const record = { version: 1, kdf: 'PBKDF2-SHA256-310000', cipher: 'AES-256-GCM', salt: salt.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: encrypted.toString('base64') };
    fs.writeFileSync(secretsPath, JSON.stringify(record, null, 2) + '\n', { mode: 0o600 });
    createdSecrets = true;
  }
  if (!accessTokenHash) {
    if (!accessToken) { accessToken = crypto.randomBytes(32).toString('hex'); generatedToken = true; }
    accessTokenHash = crypto.createHash('sha256').update(accessToken).digest('hex');
  }
  const lines = envText.split(/\r?\n/).filter(Boolean).filter(line => !/^(COMPOSIO_API_KEY|O_ACCESS_TOKEN|O_ACCESS_TOKEN_HASH|PORT)=/.test(line));
  lines.push('O_ACCESS_TOKEN_HASH=' + accessTokenHash, 'PORT=3000');
  fs.writeFileSync(envPath, lines.join('\n') + '\n', { mode: 0o600 });
  console.log('\nO backend configuration is ready. The Composio key is encrypted on disk.');
  if (createdSecrets) console.log('Your Composio key was encrypted into o-secrets.json. Keep your backend vault password safe.');
  if (generatedToken) {
    console.log('\nCOPY THIS O ACCESS TOKEN INTO O WEBLLM → SECURE VAULT. It is shown only now:');
    console.log('\n' + accessToken + '\n');
    console.log("Only its SHA-256 hash is stored in .env. The raw token is shown once; save it in O's encrypted browser vault.");
  }
} finally {
  rl.close();
}
