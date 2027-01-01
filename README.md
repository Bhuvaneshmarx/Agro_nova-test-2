# AGRO NOVA — Smart Agriculture

AGRO NOVA v2.4 AI update for the existing GitHub project. This archive contains the complete dashboard frontend, Node.js/SQLite backend, and regression tests. It deliberately does not replace your ESP32 firmware.

## File structure

- docs/index.html — website entry point
- docs/style.css — entire dashboard styling and responsive layout
- docs/app.js — sensors, graphs, weather, market tools, irrigation, voice, OLED preview, USB serial
- docs/upgrade.js — crop/soil/disease catalog, recommendation rules, file import, admin and hardware settings
- docs/manifest.json — web app manifest
- docs/sw.js — offline caching (only static website assets)
- server/server.mjs — HTTP server and server-side password/session authentication
- server/api.mjs — validated database and configuration API
- server/schema.sql — SQLite schema
- docs/ai.js — AI assistant, camera capture, image upload, context and personal API key setup
- server/ai.mjs — personal AI session and protected multimodal proxy
- server/providers.mjs — fixed per-provider request adapters and model allowlist
- tests/ — verification tests
- .env.example — server configuration template, no real credentials
- .gitignore — excludes credentials and runtime databases

## Option A: GitHub Pages (static website)

1. Create a GitHub repository, for example agro-nova.
2. Extract this ZIP and upload its contents to the repository, preserving the folders.
3. In the repository, open Settings → Pages.
4. Choose Deploy from a branch, then the main branch and the /docs folder. Save.
5. Open your published GitHub Pages URL after deployment.

The website works with a repository subpath (no root-only paths). There is no build step for Pages. You can also edit the docs/ files and push updates.

**Limitations:** Pages runs only static HTML/CSS/JavaScript. It cannot run the Node.js backend. The static site displays explicit demo data by default and can receive serial readings, evaluate sample rules, render charts, perform basic image screening, and access online services when available. Admin editing and persistent shared database are disabled without the backend. For hardware, use desktop Chrome/Edge Web Serial on HTTPS, or connect the ESP32 hotspot and open the separate board-hosted dashboard. A secure remote Wi-Fi bridge needs separate setup.

## Option B: full website with a persistent database and administrator portal

Requires Node.js 24 or later. The server uses built-in SQLite and has no external npm dependencies.

1. Copy .env.example to .env (do not commit .env).
2. Set AGRO_ADMIN_PASSWORD to a unique password of at least 14 characters. For local testing keep HOST and PUBLIC_ORIGIN at their defaults.
3. From the repository root, run:

    npm start

4. Open http://localhost:4173 and go to Administration. Sign in with the password you set.
5. Upload your verified crop, soil or disease references with their source fields. Configure the battery percentage and advisory thresholds. Data is stored in data/agro-nova.sqlite by default, not in browser storage alone.

For public full-stack deployment, deploy the Node server on a host that supports Node 24, set a strong admin password via that host's secret manager, set PUBLIC_ORIGIN to the actual HTTPS origin, set HOST=0.0.0.0 if required by the host, set PORT to its assigned port, and configure the host's HTTPS reverse proxy. Use a persistent disk for AGRO_DB_PATH. Serve the website and API from the same origin; the GitHub Pages URL and the full-stack URL are distinct. Do not expose the raw HTTP service to the Internet. Do not put credentials in JavaScript or a public repo. The portable server has one administrator account, an HttpOnly SameSite=Strict cookie, origin checks, a login rate limit and session expiry. Sessions are in memory and revoked on restart or a new login. This is a project prototype, not an independently audited production security system.

Normal users can read the shared catalogue and the manually configured battery percentage but cannot modify them. The new SQLite database starts with no uploaded records. Existing hosted data and credentials are not exported. Add records in the admin portal, or explicitly choose the illustrative built-in examples. Database contents are not synchronized with the original hosted site or the ESP32's LittleFS database.

## AI workspace (new in v2.4)

The existing sensor dashboard, database, crop/soil/disease rule tools, manual irrigation, USB, weather, selling and water-efficiency features remain in place. New AI shortcuts appear on those pages. The AI assistant has nine task modes and English, Tamil, Hindi and Telugu output using the header language selector.

### Connect the API without changing code
1. Run/deploy the included Node server (Option B above). Open the website from that server, not the purely static GitHub Pages URL.
2. Open AI Farm Assistant directly. No administrator login is required.
3. Use AI provider setup at the top of the page. Select a provider, choose a model, and paste that provider’s API key into the password field. Select a vision model and click Connect API key.
4. Open AI farm assistant. Select a task, add notes if desired, then check the consent box and choose Analyze field.
5. To remove the credential, choose Remove key under AI provider setup.

Create a key via the Get API key link shown for your selected provider. API billing and access are separate from ChatGPT subscriptions. The provider selector offers Google Gemini, OpenAI, Anthropic Claude, Groq, Mistral, xAI Grok, OpenRouter and DeepSeek. Choose one of the listed model IDs available to your account. The DeepSeek adapter in this release is explicitly text-only; the other seven have vision-enabled model presets. Models and access may change. The key is never stored in the public repository, browser storage, database or returned by an API response; it exists only in server RAM, isolated by a random HttpOnly cookie per browser profile, until removed, an hour has passed, or the server restarts. Connection only stores the key; the first real request verifies provider access. HTTPS is required for production. AI requests are open to visitors who connect their own key; database and hardware configuration still require administrator authentication. The server uses fixed, allowlisted official HTTPS endpoints, limits output tokens, allows one simultaneous request per session, up to 6 requests/minute and 60/day per session, plus global concurrency and creation limits (all memory-based, not account-level billing caps), and requests store=false for Responses API providers. Other providers may have different data handling policies. Provider data policies still apply. Each analysis may incur separate charges: set a project budget and review usage. There is no automatic pump control.

### Soil photos and live camera
On AI farm assistant, select Soil photo & sensor analysis or Plant health & disease screening. Start camera, allow permission, capture a still and stop the camera (or upload a JPEG, PNG or WebP). The selected image is resized locally. The feed remains local; only the selected still image, question and context are sent after explicit consent and Analyze. You can remove the selected image. The camera stops when leaving the AI page. Camera requires HTTPS or localhost and permission. The ESP32 hotspot's plain HTTP page is separate and is not updated by this archive. It cannot be assumed to support the live camera or internet AI.

Context includes the latest source-labelled readings plus history, user-entered crop/soil, available forecast, manually entered market data and a bounded set of matching reference records. AI may suggest visual features, plausible soil characteristics or likely causes of plant symptoms. It cannot measure pH, NPK, EC or numerical moisture from an image or confirm pathogens. Use measurements and agronomic verification. No real market or forecast retrieval is added to the model; it only uses the data supplied by the existing dashboard.

### Update the GitHub repo
Replace the docs/, server/, tests/, package.json and README.md files with this archive's corresponding files. Preserve your current firmware and your local .env and data/ directories. GitHub Pages remains configured to main /docs. GitHub Pages can display the AI workspace and camera preview, but cannot safely hold API credentials or run paid AI requests. Deploy the Node app from this same repository and open its HTTPS address for full AI functionality.

## ESP32 hotspot

Keep your current working ESP32 firmware; this update changes only the website and backend. The previously distributed firmware is an independent sketch for the classic ESP32 Dev Module. Before uploading, change the placeholder ADMIN_PASSWORD and the default AP_PASSWORD. Install ArduinoJson 7, DHT sensor library, Adafruit Unified Sensor, Adafruit GFX, and Adafruit SSD1306. Use a flash partition with a filesystem.

Connect to AGRO-NOVA and visit http://192.168.4.1. The board directly serves its own copy of the dashboard; it does not require GitHub or Node. It retains manual relay controls, 115200-baud USB serial, joystick navigation, and OLED pages. Calibrate the soil sensor before running the relay. Disconnect the pump during the first relay polarity test. The pump needs its own suitable supply and relay driver; never power a motor from an ESP32 GPIO.

The hotspot is private HTTP, not public HTTPS. Real internet weather/market services or external AI need internet. Plant image analysis is basic visual screening unless a separately configured compatible AI endpoint is available. Disease and crop recommendations are rule-based assessments of data, not a diagnosis or validated model. Forecast rainfall in mm is not supplied by a binary rain sensor. Water usage estimates depend on administrator-configured flow. No physical ESP32 or external service was tested for this export.

## Test

    npm test

Tests cover dashboard templates, sample crop/disease rule evaluation, CSV parser, administrator UI, anonymous and forged-identity write rejection, origin checks, persistent SQLite records/configuration, dataset validation, and public assets. Additional tests cover independent visitor sessions, key isolation, expiry, all eight provider adapters using mocked API responses, administrator access protection, request limits and AI UI templates. The live browser test could not launch Chromium in the available environment, and no paid API calls or physical webcam tests were made. Actual sensors, relay/pump, browser-specific capabilities (USB, Excel import, speech, camera), remote hosting, and internet services need real-device/deployment testing.

## Personal keys on shared devices
Visitors use separate browser-profile sessions. If sharing a computer or browser profile, click Remove key before letting another person use it. Do not give a visitor your personal API key. Hosting on GitHub Pages alone cannot process the key securely; the full Node site must run over HTTPS for public use. No live GitHub deployment is performed by this archive.

## Render update

Commit the updated docs/, server/ (including providers.mjs), tests/, package.json and README.md to your existing repository. Keep the current firmware, database and secrets. Render should redeploy from the connected branch, or use Manual Deploy. Existing PUBLIC_ORIGIN still takes precedence. If it is unset, the server now uses Render's RENDER_EXTERNAL_URL automatically. Use HOST=0.0.0.0 and Node 24. Do not set a personal provider key in Render environment variables; enter it in the website. Open the Render HTTPS site instead of GitHub Pages for AI.

## Provider coverage

Image and camera-frame screening: Google Gemini, OpenAI, Claude, Groq, Mistral, Grok and OpenRouter (listed vision model presets). Text-only adapter: DeepSeek. OpenRouter is a gateway with separate keys and many model choices; this version lists a curated subset rather than claiming to support every model. Model access and billing are controlled by each provider. Switching providers replaces the current temporary session key. No automatic provider fallback: the selected key and field context are sent only to the selected fixed API endpoint. No custom server URL is accepted.
