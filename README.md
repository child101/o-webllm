# O WebLLM — local browser AI agent

O runs its WebLLM chat in your browser and uses a small local Node.js backend for Composio integrations.

## Windows quick start (no PowerShell)

1. Download the repository ZIP: https://github.com/child101/o-webllm/archive/refs/heads/main.zip
2. Extract the ZIP to a folder on your computer.
3. Open that folder and double-click **START-O.bat**.
4. If Node.js is missing, the launcher tries to install Node.js LTS using Windows Package Manager. If that is unavailable, it opens the official Node.js download page. Install Node.js 20 or newer, then double-click START-O.bat again.
5. On first run, enter your Composio project API key and create a backend vault password. The setup program encrypts the Composio key into `o-secrets.json` using PBKDF2-SHA256 and AES-256-GCM.
6. Copy the one-time **O access token** printed by setup. In O, open **Secure vault**, enter that token, create a separate browser-vault password, and save it.
7. The O page opens at http://127.0.0.1:3000. Keep the **O WebLLM Backend** window open while using O. Each backend start asks for your backend vault password to decrypt the Composio key into server memory.

The Composio API key is not placed in the HTML, CodePen, or browser storage. The encrypted key file and the SHA-256 hash of the backend access token are local files ignored by Git. The raw access token is shown once and encrypted in the browser vault.

## Remove O from this computer

Double-click **UNINSTALL-O.bat** in the extracted O folder. It asks you to type `DELETE O`, then removes the entire local O folder, including the backend, downloaded Node dependencies, encrypted Composio key, backend access token, settings, and the batch files. It leaves the system-wide Node.js installation in place because other apps may use it.

The uninstaller does not delete the GitHub repository and does not revoke app connections or tokens inside Composio or other services. Revoke those separately from their provider dashboards if you want to disconnect them too.

## Features

- Local WebLLM chat using WebGPU.
- Model choices: Llama 3.2 1B, Qwen 2.5 0.5B, and SmolLM2 360M.
- Composio session creation and dynamic app-tool discovery.
- Connect links for app toolkits such as GitHub, Cloudflare, Dropbox, Gmail, Slack and Discord.
- Review and edit tool arguments before approving an action.
- Local browser chat and UI; Composio API key remains in the backend.
- The original performance lab remains available as `webllm-lab.html`.

## Files

- `START-O.bat` — installs dependencies when needed, runs setup, starts the backend and opens O.
- `UNINSTALL-O.bat` — deletes the complete local extracted O folder after typed confirmation.
- `setup.js` — first-run secret setup and encryption.
- `index.html` — O browser interface.
- `server.js` — local-only Composio backend, bound to 127.0.0.1.
- `package.json` — backend dependencies.
- `.env` — generated local backend access token and port; ignored by Git.
- `o-secrets.json` — encrypted Composio API key; ignored by Git.
- `node_modules` — installed backend packages; ignored by Git.

## Security notes

The Composio API key is encrypted at rest with AES-256-GCM and a key derived using PBKDF2-SHA256. The backend asks for the vault password when it starts and holds the decrypted key in server memory while running. The browser separately encrypts the O backend access token in its local storage.

Use different strong passwords for the backend vault and browser vault. If you forget the backend vault password, the encrypted Composio key cannot be recovered. Keep the O folder private. The backend listens only on 127.0.0.1, so it is not intended to be exposed to your network or the public internet.

This is an early personal-use prototype. It does not yet provide a multi-user login system, background agent schedules, or fully autonomous multi-step workflows. App actions still require your approval.

## License

Apache-2.0. WebLLM and Composio are separate third-party projects under their own terms.
