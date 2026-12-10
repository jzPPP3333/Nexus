# Gemini Key Door (Open Edition)

A Gemini-only connection door for the Nexus MCP Bridge, following the
URL-key pattern used by small Gemini gateways: Google Gemini's Developer
Mode registers a Custom MCP App by URL only and cannot attach a custom
Authorization header, so the bridge exposes one dedicated route whose URL
carries a secret key.

```
POST / GET / DELETE  <baseUrl>/mcp/gemini/<urlKey>
```

- `<urlKey>` is a 43-character random secret generated locally by the
  bridge (32 random bytes, base64url). It is not a credential anywhere
  else.
- A request with the current key is rewritten internally to `/mcp` and
  authenticated with a dedicated OAuth access token that lives only in
  the bridge's OAuth store (`client_id: nexus-gemini-key-door`, scopes:
  `nexus:read nexus:write nexus:project nexus:git` — no `nexus:runtime`,
  so the door cannot run scripts or commands). Every downstream check
  (auth validation, scopes, sessions) therefore behaves exactly as it
  does for any other OAuth client.
- Unknown, rotated-out, or disabled keys return the same plain `404` as
  any unknown path; the door does not advertise itself.
- Rotating the key also rotates the backing access token, so a leaked
  URL dies completely.
- The door is **disabled by default**. Other clients and routes
  (lb_ tokens, OAuth pairing, WebAgent) are unaffected.

State is stored in `<dataDir>/data/gemini-key.json` next to
`oauth-storage.json`.

## Enabling

Desktop management endpoints (loopback + management token required):

| Endpoint | Effect |
| --- | --- |
| `GET /gemini/key` | Status: `{ enabled, url, scopes }` |
| `POST /gemini/key/enable` | Enable and generate a key |
| `POST /gemini/key/rotate` | New key + new backing token |
| `POST /gemini/key/disable` | Disable and revoke the token |

Headless / environment bootstrap:

- `NEXUS_GEMINI_KEY_ENABLED=1` — enable on first start.
- `NEXUS_GEMINI_KEY=<43-char key>` — pin a specific URL key.

## User setup (Gemini side)

1. Expose the bridge through an HTTPS tunnel (cloudflared or ngrok);
   Gemini requires a public HTTPS Streamable HTTP endpoint.
2. Enable the door (above) and copy the full URL, e.g.
   `https://<your-domain>/mcp/gemini/<urlKey>`.
3. In Gemini, open Developer Mode and add a Custom MCP App with that
   URL. Mention `@<App Name>` in the first message of a new chat to
   activate the tools.

Google-side prerequisites for Developer Mode (set by Google, not by
Nexus): the Google account UI language must be English (US), account
and network in the US region, 18+, personal Google account, and Gemini
Apps Activity enabled.

## Security notes

- Treat the URL like a password: anyone who has it can use the door
  until it is rotated or disabled.
- The backing token never leaves the machine; only the URL key travels.
- If a URL leaks, rotate once from the management endpoint — the old
  key and the old backing token stop working immediately.


## Public base URL override

The door URL is normally built from the bridge public base URL. A
door-specific override can be set instead (desktop Settings card, or
POST /gemini/key/base-url with {"baseUrl": "https://your-tunnel-host"}),
so the door can wear its own tunnel address (for example an ngrok URL)
without changing the bridge public address used by everything else.
The override is stored in gemini-key.json and survives key rotation;
saving an empty value clears it.


## Gemini-only client check

The door answers only requests whose User-Agent is Google's MCP
fetcher ("Google"). Google's fetcher sends no Origin header, so the
User-Agent is the signal it actually presents. Any other client --
other AI apps, browsers, command-line tools -- receives the same
plain 404 as a wrong key, even with a valid key.


## One-click tunnel (ngrok)

The Settings card can run the tunnel for the user. The user pastes
their own ngrok authtoken once (stored only in the local data dir;
status endpoints report only whether one is stored), then Start
spawns `ngrok http <bridge port>` detached, reads the public URL
from the agent API, and points the door URL at it automatically.
An already-running agent with a tunnel to the bridge port is
adopted instead of duplicated; Stop only kills an agent the bridge
spawned itself. If the tunnel was on, it is restarted on bridge
boot. Management endpoints: GET /gemini/tunnel, POST
/gemini/tunnel/token, /gemini/tunnel/start, /gemini/tunnel/stop.
