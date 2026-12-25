import fs from 'node:fs';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const file = new URL('./.env', import.meta.url);
let current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const get = name => {
  const match = current.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return match ? match[1].trim() : '';
};
const rl = readline.createInterface({ input, output });
try {
  let composioKey = get('COMPOSIO_API_KEY');
  let accessToken = get('O_ACCESS_TOKEN');
  if (!composioKey) {
    console.log('\nO needs your Composio project API key. It will be stored only in this local .env file, not in the HTML.\n');
    composioKey = (await rl.question('Paste Composio API key: ')).trim();
    if (!composioKey) throw new Error('Composio API key cannot be empty.');
  }
  let newToken = false;
  if (!accessToken) {
    accessToken = crypto.randomBytes(32).toString('hex');
    newToken = true;
  }
  const lines = current.split(/\r?\n/).filter(Boolean).filter(line => !/^(COMPOSIO_API_KEY|O_ACCESS_TOKEN|PORT)=/.test(line));
  lines.push('COMPOSIO_API_KEY=' + composioKey, 'O_ACCESS_TOKEN=' + accessToken, 'PORT=3000');
  fs.writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600 });
  console.log('\nO backend configuration is ready.');
  if (newToken) {
    console.log('\nCOPY THIS O ACCESS TOKEN INTO O WEBLLM → SECURE VAULT. It is shown only now:');
    console.log('\n' + accessToken + '\n');
    console.log('The token is also saved in the local .env file. Do not share it.');
  } else {
    console.log('Existing backend secrets were kept. If you need a new access token, delete .env and run START-O.bat again.');
  }
} finally {
  rl.close();
}
