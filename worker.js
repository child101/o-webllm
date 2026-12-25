import { Composio } from '@composio/core';

const encoder = new TextEncoder();
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function safeEqual(a, b) {
  const x = encoder.encode(String(a));
  const y = encoder.encode(String(b));
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

function findToolArray(value, depth = 0) {
  if (depth > 6 || value == null) return [];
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

function resultData(result) {
  if (result?.resultType === 'failed' || result?.resultType === 'blocked') {
    throw new Error(result.error || 'Composio tool execution failed.');
  }
  return result?.data ?? result;
}

function validSessionId(value) {
  return typeof value === 'string' && value.length > 4 && value.length < 200;
}

async function readBody(request) {
  try { return await request.json(); } catch { return {}; }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (url.pathname === '/' && request.method === 'GET') {
      return new Response('O WebLLM Composio bridge is online. Use the /api endpoints.', { headers: cors });
    }
    if (!url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    if (!env.O_ACCESS_TOKEN) return json({ error: 'Set O_ACCESS_TOKEN as a Worker secret.' }, 503);
    const supplied = String(request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!safeEqual(supplied, env.O_ACCESS_TOKEN)) return json({ error: 'Backend access token is missing or incorrect.' }, 401);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({ ok: true, composioConfigured: Boolean(env.COMPOSIO_API_KEY) });
    }
    if (!env.COMPOSIO_API_KEY) return json({ error: 'Set COMPOSIO_API_KEY as a Worker secret.' }, 503);

    try {
      const composio = new Composio({ apiKey: env.COMPOSIO_API_KEY });
      const body = await readBody(request);

      if (url.pathname === '/api/session' && request.method === 'POST') {
        const userId = String(body.userId || '');
        if (!/^[a-zA-Z0-9_-]{5,100}$/.test(userId)) return json({ error: 'Invalid user ID.' }, 400);
        const session = await composio.sessions.create(userId);
        return json({ sessionId: session.sessionId });
      }

      if (url.pathname === '/api/search' && request.method === 'POST') {
        if (!validSessionId(body.sessionId)) return json({ error: 'Missing or invalid Composio session ID.' }, 400);
        const query = String(body.query || '').trim().slice(0, 1200);
        if (!query) return json({ error: 'Enter what you want O to do.' }, 400);
        const session = await composio.sessions.use(body.sessionId);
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
        return json({ tools, data });
      }

      if (url.pathname === '/api/connect' && request.method === 'POST') {
        if (!validSessionId(body.sessionId)) return json({ error: 'Missing or invalid Composio session ID.' }, 400);
        const toolkit = String(body.toolkit || '').toLowerCase();
        if (!/^[a-z0-9_-]{2,80}$/.test(toolkit)) return json({ error: 'Invalid toolkit slug.' }, 400);
        const session = await composio.sessions.use(body.sessionId);
        const auth = await session.authorize(toolkit);
        return json({
          toolkit,
          redirectUrl: auth.redirectUrl || auth.redirect_url || auth.url || null,
          requestId: auth.id || null
        });
      }

      if (url.pathname === '/api/execute' && request.method === 'POST') {
        const { sessionId, slug, arguments: args, approved } = body;
        if (approved !== true) return json({ error: 'This action needs explicit approval.' }, 403);
        if (!validSessionId(sessionId)) return json({ error: 'Missing or invalid Composio session ID.' }, 400);
        if (typeof slug !== 'string' || !/^[A-Z0-9_]{3,140}$/.test(slug)) return json({ error: 'Invalid Composio tool slug.' }, 400);
        if (!args || typeof args !== 'object' || Array.isArray(args)) return json({ error: 'Tool arguments must be a JSON object.' }, 400);
        const session = await composio.sessions.use(sessionId);
        const result = await session.execute(slug, args);
        const data = resultData(result);
        return json({ ok: true, resultType: result.resultType, logId: result.logId || null, data });
      }

      return json({ error: 'Not found.' }, 404);
    } catch (error) {
      return json({ error: error?.message || 'Composio request failed.' }, 500);
    }
  }
};
