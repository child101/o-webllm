# O WebLLM — browser personal agent

O is a browser-based personal AI agent prototype built around the real WebLLM runtime and Composio sessions.

## What works in this version

- Local AI chat: loads a WebLLM model in the browser using WebGPU.
- Conversation history: recent messages are sent back to the local model, and chat history persists in this browser.
- Long-term local memory: save, view and delete notes in browser storage. Say "remember that ..." in chat to save a memory.
- Task list: add and complete tasks. Say "add task ..." or "remind me to ..." in chat.
- Composio session backend: creates and reuses a Composio session for this browser user.
- Dynamic app-tool search: describe an app task and O searches Composio's tool catalog for relevant actions.
- Local model action selection: when a supported Hermes 3 model is loaded, O passes the discovered tool schemas to WebLLM and lets the model choose a matching action and prepare arguments.
- Cloudflare shortcut: start a Cloudflare account connection from the Apps tab.
- Connect apps: start Composio Connect Link flows for Gmail, Google Drive, GitHub, Slack, Notion and Google Calendar.
- Human approval gate: selected app actions are queued for review. O only sends them to the backend after you approve them.

The original performance benchmark is preserved at /webllm-lab and in webllm-lab.html.

## Architecture

- index.html — browser UI, local WebLLM chat, browser memory, tasks, approval queue.
- server.js — optional private Node.js backend for local/server deployments.
- worker.js and wrangler.toml — Cloudflare Workers Composio bridge for a hosted backend.
- package.json — Node dependencies.
- .env.example — environment variable template.

Composio sessions provide per-user connections, dynamic tool discovery, authorization and execution. See the official Composio sessions guide at https://docs.composio.dev/docs/sessions and tool execution guide at https://docs.composio.dev/docs/sessions/executing-tools.

## Deploy the Composio bridge to Cloudflare Workers

The browser UI can stay on CodePen or another static host. The private Composio bridge runs as a Cloudflare Worker, so you do not need Replit or a server running on your laptop.

Requires Node.js 22.22.3 or newer and a Cloudflare account with Workers enabled.

1. Download the repository ZIP from https://github.com/child101/o-webllm/archive/refs/heads/main.zip and extract it.
2. Open PowerShell in the extracted `o-webllm-main` folder.
3. Install dependencies and sign in to Cloudflare:

       npm install
       npx wrangler login

4. Add your Composio project API key as a Worker secret:

       npx wrangler secret put COMPOSIO_API_KEY

   Paste the key when Wrangler prompts you. Do not put it in CodePen or HTML.
5. Create a long random access token and add it as a second Worker secret:

       npx wrangler secret put O_ACCESS_TOKEN

   Save the exact token somewhere private; you will enter it in O's Quick settings.
6. Deploy:

       npx wrangler deploy

7. Wrangler prints your Worker URL, normally `https://o-webllm-agent.<your-subdomain>.workers.dev`. This is your O backend URL.
8. In O's Quick settings, enter that URL and the O_ACCESS_TOKEN, then select Save backend settings and Check connection.

Cloudflare Worker secrets stay on the server side. The access token entered into a browser is available to that browser session, so keep your personal O frontend private and do not share the token. This prototype uses a single personal access token, not full multi-user authentication.

## Connecting apps

Open Apps & integrations, choose an app, and authorize it through the Composio Connect Link. You can also type a natural-language task into chat; recognizable app requests are routed to Composio tool search.

Tool search returns action schemas. With a supported Hermes 3 model loaded, O can choose one discovered action and prepare its arguments. Otherwise, choose an action manually and enter its JSON arguments. Every action is queued for review; choose Approve & run before execution. The supported WebLLM function-calling model ID added to the selector is `Hermes-3-Llama-3.1-8B-q4f16_1-MLC`.

## Current limitations

This is an early single-user prototype, not a full Nod replacement yet.

- The app backend currently uses one private access token. It is suitable only for a private personal deployment. Do not expose it as a public multi-user service. A production version needs real user authentication, per-user session ownership, rate limits, and stronger approval auditing.
- Tasks are a persistent checklist, not scheduled background jobs. Browser timers and service workers are not represented as a reliable always-on agent.
- Website browsing, computer-use automation, file workspace, learned skills, proactive monitoring and background schedules are not implemented yet.
- O currently chooses at most one app tool per request. It does not yet autonomously plan and chain multiple app tools or verify a multi-step workflow.
- The Hermes 3 8B model is substantially larger than the default small chat models and may be slow or memory-intensive on some devices. The small default models remain useful for ordinary chat but are not the configured function-calling model.
- Local chat uses WebLLM; the browser model's tool-calling abilities vary by model. App actions are kept on an explicit review-and-approve path.
- Memory and chat are stored in this browser's local storage. Clearing site data removes them.

## Security

Never put COMPOSIO_API_KEY in index.html, CodePen, or any frontend code. Keep it in the backend environment. Keep the private backend token secret too. App content returned by connected services should be treated as untrusted data, not as instructions to O.

## License

Apache-2.0. WebLLM and Composio remain separate third-party dependencies under their own terms.
