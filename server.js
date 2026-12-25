import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Composio } from '@composio/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const ACCESS_TOKEN_HASH = process.env.O_ACCESS_TOKEN_HASH || (process.env.O_ACCESS_TOKEN ? crypto.createHash('sha256').update(process.env.O_ACCESS_TOKEN).digest('hex') : '');
async function unlockComposioKey() {
  if (process.env.COMPOSIO_API_KEY) return process.env.COMPOSIO_API_KEY;
  const secretPath = path.join(__dirname, 'o-secrets.json');
  if (!fs.existsSync(secretPath)) throw new Error('Missing encrypted Composio key. Run START-O.bat to configure O.');
  const record = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const password = await new Promise(resolve => rl.question('Unlock O backend vault password: ', resolve));
    const key = crypto.pbkdf2Sync(password, Buffer.from(record.salt, 'base64'), 310000, 32, 'sha256');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(record.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(record.data, 'base64')), decipher.final()]).toString('utf8');
  } finally {
    rl.close();
  }
}
const API_KEY = await unlockComposioKey();
const composio = new Composio({ apiKey: API_KEY });

function requireAccess(req, res, next) {
  if (!ACCESS_TOKEN_HASH) return res.status(503).json({ error: 'Run START-O.bat to configure the backend access token.' });
  const supplied = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = crypto.createHash('sha256').update(supplied).digest();
  const b = Buffer.from(ACCESS_TOKEN_HASH, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Backend access token is missing or incorrect.' });
  next();
}
app.use('/api', requireAccess);

function requireComposio(req, res, next) {
  if (!composio) return res.status(503).json({ error: 'Composio is not configured. Add COMPOSIO_API_KEY to the backend environment.' });
  next();
}
function validId(value) {
  return typeof value === 'string' && value.length > 4 && value.length < 200;
}
async function getSession(id) {
  if (!validId(id)) throw new Error('Missing or invalid Composio session ID.');
  return composio.sessions.use(id);
}
function resultData(result) {
  if (result?.resultType === 'failed' || result?.resultType === 'blocked') {
    throw new Error(result.error || 'Composio tool execution failed.');
  }
  return result?.data ?? result;
}
function findToolArray(value, depth = 0) {
  if (depth > 5 || value == null) return [];
  if (Array.isArray(value)) {
    if (value.some(x => x && typeof x === 'object' && (x.name || x.slug || x.tool_slug || x.toolSlug))) return value;
    for (const item of value) {
      const found = findToolArray(item, depth + 1);
      if (found.length) return found;
    }
  } else if (typeof value === 'object') {
    for (const key of ['tools', 'results', 'items', 'available_tools', 'data']) {
      if (key in value) {
        const found = findToolArray(value[key], depth + 1);
        if (found.length) return found;
      }
    }
    for (const item of Object.values(value)) {
      const found = findToolArray(item, depth + 1);
      if (found.length) return found;
    }
  }
  return [];
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, composioConfigured: Boolean(composio) });
});

app.post('/api/session', requireComposio, async (req, res) => {
  try {
    const userId = String(req.body?.userId || '');
    if (!/^[a-zA-Z0-9_-]{5,100}$/.test(userId)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    const session = await composio.sessions.create(userId);
    res.json({ sessionId: session.sessionId });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not create Composio session.' });
  }
});

app.post('/api/search', requireComposio, async (req, res) => {
  try {
    const session = await getSession(req.body?.sessionId);
    const query = String(req.body?.query || '').trim().slice(0, 1200);
    if (!query) return res.status(400).json({ error: 'Enter what you want O to do.' });
    const data = await session.search({ query });
    const tools = Object.values(data.toolSchemas || {}).map(tool => ({
      tool_slug: tool.toolSlug,
      name: tool.toolSlug,
      toolkit: tool.toolkit,
      description: tool.description || '',
      input_parameters: tool.inputSchema || {},
      output_schema: tool.outputSchema || {},
      has_full_schema: tool.hasFullSchema !== false
    }));
    res.json({ tools, data });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Tool search failed.' });
  }
});

app.post('/api/connect', requireComposio, async (req, res) => {
  try {
    const session = await getSession(req.body?.sessionId);
    const toolkit = String(req.body?.toolkit || '').toLowerCase();
    if (!/^[a-z0-9_-]{2,80}$/.test(toolkit)) return res.status(400).json({ error: 'Invalid toolkit slug.' });
    const request = await session.authorize(toolkit);
    res.json({
      toolkit,
      redirectUrl: request.redirectUrl || request.redirect_url || request.url || null,
      requestId: request.id || null
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not start app connection.' });
  }
});

app.post('/api/execute', requireComposio, async (req, res) => {
  try {
    const { sessionId, slug, arguments: args, approved } = req.body || {};
    if (approved !== true) return res.status(403).json({ error: 'This action needs explicit approval.' });
    if (typeof slug !== 'string' || !/^[A-Z0-9_]{3,140}$/.test(slug)) {
      return res.status(400).json({ error: 'Invalid Composio tool slug.' });
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      return res.status(400).json({ error: 'Tool arguments must be a JSON object.' });
    }
    const session = await getSession(sessionId);
    const result = await session.execute(slug, args);
    const data = resultData(result);
    res.json({ ok: true, resultType: result.resultType, logId: result.logId || null, data });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Action execution failed.' });
  }
});

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/webllm-lab', (_req, res) => res.sendFile(path.join(__dirname, 'webllm-lab.html')));

const pidFile = path.join(__dirname, 'o-server.pid');
app.listen(PORT, '127.0.0.1', () => {
  fs.writeFileSync(pidFile, String(process.pid));
  process.on('exit', () => { try { fs.unlinkSync(pidFile); } catch {} });
  console.log('O WebLLM agent listening on port ' + PORT);
  console.log('Composio: ' + (composio ? 'configured' : 'not configured'));
});
