<p align="center">
  <img src="docs/assets/nexus-mascot.png" width="130" alt="Nexus Mascot" style="border-radius: 20px; box-shadow: 0 8px 30px rgba(0,0,0,0.15);" />
</p>

<h1 align="center">Nexus</h1>

<p align="center">
  <strong>The Local Execution Layer for AI</strong><br>
  Persistent execution with checkpoints and rollback for web AI, local LLMs, and MCP agents, on your own machine.<br>
  <i>Action Ledger WAL · Checkpoint Rollback · Persistent Tasks · Token Guardrail · 3 Meta-Tools · 330 Canonical Capabilities · User-Controlled Security</i>
</p>

<p align="center">
  <strong><a href="https://github.com/ysunyang4/Nexus/releases/latest">Download Nexus</a></strong> · <strong><a href="#3-quick-start">Quick Start</a></strong> · <strong><a href="#4-live-demonstrations">Watch Demos</a></strong><br>
  <a href="#5-built-for-context-efficient-ai-agents">Three Meta-Tools</a> · <a href="#6-what-you-can-build">Showcase</a> · <a href="#8-known-limitations--platform-compatibility">Limitations</a> · <a href="https://github.com/ysunyang4/webagent">WebAgent</a> · <a href="PRIVACY.md">Privacy</a> · <a href="LICENSE">License</a>
</p>

<p align="center">
  <a href="README.zh-CN.md">简体中文 README</a> · <a href="docs/gemini-key-door-tutorial.zh-CN.md">中文教程：让网页版 Gemini 用上你的 Nexus（钥匙门）</a>
</p>

<p align="center">
  <a href="https://m8ven.ai/mcp/ysunyang4-nexus-9j6zw4?s=readme"><img src="https://m8ven.ai/badge/mcp/ysunyang4-nexus-9j6zw4?variant=verified&v=1e0eb455a089a7be305d42fcbb972652" alt="M8ven Verified" height="20"></a>
  <img src="https://img.shields.io/badge/Action_Ledger-WAL-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="Action Ledger WAL">
  <img src="https://img.shields.io/badge/Checkpoint-Rollback-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="Checkpoint Rollback">
  <img src="https://img.shields.io/badge/MCP_Tools-330_Canonical-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="330 MCP Tools">
  <img src="https://img.shields.io/badge/Meta--Tools-3_Universal-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="3 Universal Meta-Tools">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="License AGPL-3.0"></a>
</p>
<p align="center">
  <a href="https://trendshift.io/repositories/358532?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-358532" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/358532/daily?language=TypeScript" alt="ysunyang4%2FNexus | Trendshift" width="250" height="55"/></a>
</p>

---

## 1. Overview

**Nexus** separates AI model reasoning from local tool execution. It connects browser-based AI assistants, local open-source models (via compatible MCP clients), and native MCP coding agents to a shared, user-governed execution environment—covering **ComfyUI, Blender, Unity, Playwright**, Git repositories, terminals, and external MCP servers.

Nexus is a local runtime that keeps tasks, memory and rollback state outside the chat window. MCP is one of the ways AI clients reach it.

Nexus brings together four complementary layers:
- **Universal Connectivity** — Connect supported web AI assistants, local LLMs, and native MCP clients.
- **Execution Intelligence** — Discover, compose, and execute tools through a context-efficient 3-meta-tool architecture.
- **Persistent Runtime** — Maintain task state, project memory, checkpoints, and reusable skills beyond individual conversations.
- **Real-World Capabilities** — Operate development environments, desktop applications, browsers, creative software, and external MCP services.

> *Nexus does not replace your favorite AI. It extends what your AI can actually do.*

---

## 2. Works with Your Favorite AI

| AI / Client | Integration Method | Notes |
| :--- | :--- | :--- |
| **ChatGPT** | MCP Tunnel (built into Nexus) | OpenAI tunnel, outbound only; see [ChatGPT setup](#chatgpt-mcp-tunnel) |
| **Google AI Studio** | WebAgent | Direct local workspace & script execution |
| **Gemini** | WebAgent | Supported browser workflows |
| **DeepSeek / Kimi / Qwen / Z.ai / Duck.ai** | WebAgent | Browser-to-local execution |
| **OpenCode** | Streamable HTTP MCP | Cloud models and local Ollama / LM Studio models |
| **Claude Code** | Streamable HTTP MCP | One-line `claude mcp add` setup |
| **Cursor / Windsurf / Antigravity / Codex CLI** | Streamable HTTP MCP | Standard `mcpServers` JSON or CLI setup |
| **Local Open-Source LLMs** | Compatible MCP Clients | Connect Ollama, LM Studio, or vLLM via OpenCode, Cline, or Roo Code |

Integration notes are based on each client's documented MCP support; not every client listed has been tested end to end.

---

## 3. Quick Start

**First, pick your way in** — the options below are three doors into the same local runtime: **Option A** installs the desktop app (Nexus Control Center), **Option B** connects your AI client (ChatGPT via the built-in MCP tunnel, other web AIs via WebAgent, or MCP clients such as OpenCode and Claude Code), and **Option C** builds from source. Choose the one that matches how you work, then follow its steps.

### Option A: Desktop Installer
1. Download the latest installer from **[GitHub Releases](https://github.com/ysunyang4/Nexus/releases/latest)** (`.exe` for Windows, `.dmg` for macOS, `.deb` / `.AppImage` for Linux).
2. Launch **Nexus Control Center**. The bundled runtime, MCP gateway (`http://127.0.0.1:8787/mcp`), and background runner start automatically.

### Option B: Connect Your AI Client

> **Security Tip**: Start with **`Read-Only` (default)** when testing a new client or lightweight local model. Verify your workspace boundaries before enabling `Read & Write` or `Full Control`.
>
> **Access rules for `/mcp` (since v1.5.1)**: a request may omit the token only when it comes from this machine (loopback address, no tunnel or proxy forwarding headers, loopback `Host`) and its browser origin, if any, is the WebAgent extension, the desktop app, a loopback page or a supported AI site. WebAgent uses this path. Everything else needs a token. `lb_` token scopes are enforced on both `8787` and `18080`: a Read-Only token cannot call write tools, and a Read & Write token cannot run scripts or commands. Requests without a token are not scope-limited, so any program on your machine, or a script on a supported AI site if that site were compromised, can use Nexus fully while it runs. Details: [HTTP_ROUTES.md](docs/HTTP_ROUTES.md#mcp-access-rules-since-v151).

1. **Authorize a workspace**: In **Nexus Control Center → Workspace → Projects**, click **Authorize Project** and select your folder (start with `read-only` to test).
2. **Copy your local token**: Go to **Settings → AI Connections**, select **`Read-Only (Default)`** (or `Read & Write` / `Full Control` once verified), and copy the `lb_...` token.

**OpenCode (Cloud or Local Ollama / LM Studio Models)**:
```bash
opencode mcp add nexus --url http://127.0.0.1:8787/mcp --header "Authorization=Bearer <YOUR_NEXUS_TOKEN>"
opencode mcp list
```

**Claude Code**:
```bash
claude mcp add --transport http nexus http://127.0.0.1:8787/mcp --header "Authorization: Bearer <YOUR_NEXUS_TOKEN>"
claude mcp list
```

**Standard MCP Clients (`mcpServers` JSON — Cursor / Windsurf / Cline)**:
```json
{
  "mcpServers": {
    "nexus": {
      "url": "http://127.0.0.1:8787/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_NEXUS_TOKEN>",
        "MCP-Protocol-Version": "2024-11-05"
      }
    }
  }
}
```

**WebAgent (Browser AI)**:

**WebAgent** is the companion browser extension that connects web AI chats to Nexus. Install it in Chrome / Edge, open a supported web AI — DeepSeek, Gemini, AI Studio, Kimi, Qwen, Z.ai or Duck.ai — and the extension links that chat to your local Nexus runtime at `http://127.0.0.1:8787`, so the AI can work in the workspace you authorized. Nexus runs on your machine and does not upload your files itself; WebAgent is only the bridge between the chat and the runtime. The AI service you chat with still receives whatever content the model reads or returns. The full, up-to-date list of supported sites lives in the [WebAgent repository](https://github.com/ysunyang4/webagent). ChatGPT does not use WebAgent; see below.

1. Install **[WebAgent](https://github.com/ysunyang4/webagent/releases/latest)** in Chrome / Edge.
2. Confirm the endpoint in WebAgent settings is `http://127.0.0.1:8787`, then open your web AI tab.
3. **Verify the connection**: ask the web AI to list the files in your authorized workspace folder. If it answers with the real listing, you are connected.

<a id="chatgpt-mcp-tunnel"></a>
**ChatGPT (MCP Tunnel)**:

ChatGPT connects to Nexus directly, without WebAgent. The desktop app ships OpenAI's tunnel client, which makes only outbound connections to OpenAI's tunnel service; you do not expose a port to the internet and do not need ngrok or cloudflared. Full guide with screenshots: [Tutorial 05, section 6](https://blog.ycu.de5.net/2026/11/30/nexus-tutorial-05-pro-clients/).

1. At OpenAI, create an API key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys) and a tunnel at [platform.openai.com/settings/organization/tunnels](https://platform.openai.com/settings/organization/tunnels) (you get a Tunnel ID starting with `tunnel_`).
2. In Nexus, open **Settings → AI Connections → ChatGPT & Tunnel**, pick token scopes (start with **Read-Only**), and click **Auto-Generate Token & Save to DPAPI**.
3. Click **Configure Tunnel**, enter the Tunnel ID and the API key as **Runtime API Key**, click **Save & Connect**, then **Test Readiness** until it shows **ChatGPT Ready**. If you need a proxy, pick **System Proxy** or **Custom Proxy** under Outbound Network.
4. In ChatGPT, open **Plugins → Add → Add custom MCP server**, name it `Nexus`, choose **Tunnel** and your tunnel, set **Authentication** to **No authentication**, accept the warning and click **Create as a plugin**.

Security: ChatGPT can reach Nexus only through the tunnel in your own OpenAI organization. From v1.5.1, a request that arrives through a tunnel or proxy must carry a valid token: without one it gets `401 MISSING_TOKEN` (or `403 ORIGIN_NOT_ALLOWED` if it does not come from an allowed origin or the ChatGPT connector), with an unknown one `401 TOKEN_NOT_FOUND`. A request with an `lb_` token is limited to that token's scopes; for example, a Read-Only token calling a write tool gets `403` with `MCP_SCOPE_DENIED`. While a **Full Control (Extended)** session is active (the session mode, not the Full Control token preset), the token temporarily has full permissions. Anyone who can use your ChatGPT account can call these tools within the token's scopes. The Runtime API Key and the token are stored with Windows DPAPI and passed only to the tunnel client. **Stop Tunnel** stops it on its own; closing the Nexus main window shuts down Nexus and the tunnel. On Windows 11 with a 1.5.0 build (December 2, 2026), ChatGPT discovered tools, listed projects and ran actions through the tunnel, and every forwarded request carried the `lb_` token. Requests with any `X-Forwarded-*` header count as forwarded and need a token.

### Try Your First Nexus Task

For this example, authorize a dedicated test workspace with **Read & Write** permissions and enable the required code execution permissions. Then send this prompt to your AI client:

```text
Create a small Python application with app.py, README.md, and config.json in a single local workflow. Run the application, verify its output, introduce a deliberate code error, restore the previous working version, and re-run app.py to verify recovery.
```

This exercises local scripting, filesystem operations, command execution, SHA-256 concurrency protection, and rollback in one workflow.

### Troubleshooting

- **Unauthorized / `403` / scope errors (`lb_...` token)**: Confirm the bearer token is active in the Desktop Control Center and that its authorized workspace and capability scopes include the target folder or action.
- **Port `8787` or `18080` already in use**: `8787` is the external MCP Gateway / WebAgent port and `18080` is the internal Core Server port. Stop any lingering instance or override `NEXUS_BRIDGE_PORT` / `NEXUS_CORE_URL` before launching.
- **The ChatGPT tunnel page shows a Local Endpoint on `18080`**: that is the address the tunnel client uses inside your machine. All other clients keep using `http://127.0.0.1:8787/mcp`.
- **Client cannot reach `http://127.0.0.1:8787/mcp`**: Verify the Nexus desktop app or local runner is running, and ensure local firewall rules or proxy settings are not blocking `127.0.0.1` loopback traffic.
- **macOS says Nexus can't be opened on first launch**: The macOS builds are not notarized yet. Right-click (or Control-click) **Nexus** in Applications and choose **Open**, then confirm. You only need to do this once.
- **Blank window on Linux (AppImage)**: Fixed for the reported Wayland setup ([#7](https://github.com/ysunyang4/Nexus/issues/7)). If you still see it, open an issue with your distro, desktop session and startup log.

### Option C: Build & Run from Source
Prerequisites: **Node.js >= 24**, **pnpm >= 10**, **Rust stable**.
```powershell
git clone https://github.com/ysunyang4/Nexus.git
cd Nexus
pnpm install
pnpm run build
pnpm --filter @localbridge/desktop dev
```

---

## 4. Live Demonstrations

- **OpenCode + Nexus + Skill** *(1-line setup, single-turn `nexus_run_script`, and SHA-256 verified `localbridge_file_restore`)*:

https://github.com/user-attachments/assets/cc99a4f3-3c26-4562-b285-9a2b3e52339e

- **ChatGPT Web → Live Local VS Code Workspace** *(recorded with the WebAgent extension, before ChatGPT moved to the MCP tunnel)*:

https://github.com/user-attachments/assets/98ad56b1-cb68-4e2f-99e4-72da59f9c7ba

- **Google AI Studio → Live Code Generation, Execution & Rollback**:

https://github.com/user-attachments/assets/03b8ed20-e98a-4847-a789-442e8bcc199a

### Desktop Control Center Showcase

<div align="center">
  <img src="docs/assets/showcase/desktop-overview-143.png" alt="Nexus Desktop Control Center Overview" width="850" />
  <p><i>Nexus Control Center: Engine status, MCP gateway readiness, runner state, and authorized workspaces.</i></p>
</div>

<br>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-chatgpt.png" alt="AI Connections & DPAPI Token Scopes" />
        <p align="center"><b>AI Connections & Token Scopes</b><br>DPAPI-secured local tokens with Read-Only, Read & Write, and Full Control presets.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/skills-center.png" alt="Skills Center & Hot-Reload Engine" />
        <p align="center"><b>Skills Center & Hot-Reload</b><br>Modular `SKILL.md` workflows paired with Nexus MCP.</p>
      </td>
    </tr>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-webagent.png" alt="WebAgent Browser Extension Bridge" />
        <p align="center"><b>WebAgent Browser Bridge</b><br>Connect Gemini, AI Studio, and DeepSeek web tabs to your local workstation.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/mcp-plugin-center.png" alt="MCP Plugin Center & Ecosystem" />
        <p align="center"><b>MCP Plugin Center</b><br>Unify ComfyUI, Blender, Unity, Playwright, and external MCP servers under one gateway.</p>
      </td>
    </tr>
  </table>
</div>

---

## 5. Built for Context-Efficient AI Agents

More tools should not mean more context overhead. Nexus exposes 330 capabilities through **three universal meta-tools**:

| Meta-Tool | Purpose |
| :--- | :--- |
| `nexus_discover_tools` | Search relevant capabilities and compact signatures on demand |
| `nexus_execute_action` | Execute a targeted operation or controlled orchestrator |
| `nexus_run_script` | Compose and execute multi-step Python / Node.js workflows locally |

### Designed for Local and Lightweight Models
Powerful AI execution should not require massive context windows. Through its three-meta-tool architecture, local scripting, structured results, and persistent project memory, Nexus reduces the operational complexity that local and lightweight models must handle.

*Mechanism illustration (conceptual comparison, not a benchmark measurement):*

```text
Traditional Step-by-Step Tool Calling         Nexus Local Batch / Script Mode
─────────────────────────────────────         ───────────────────────────────
AI requests file read                         AI submits multi-step script
  └─▶ returns full file content                 └─▶ Nexus executes locally:
AI requests file edit                                 • reads file & passes contentHash
  └─▶ returns edit result                             • edits file with CAS protection
AI requests test run                                  • runs tests & inspects output
  └─▶ returns raw test logs                     └─▶ returns concise summary to AI
AI evaluates result
```

### Observed Single-Task Example (with Scope & Conditions)
- **T13 paired comparison (Antigravity + Gemini 4 Hydrogen Medium, Windows 11)**: Same model, run against Nexus v1.4.3 in two separate clean sandbox subdirectories (`t13_native` vs `t13_nex`). Measured on v1.4.3. Later releases changed the script runner; these numbers have not been re-measured on the latest version.
  - **Task (T13)**: Create 5 files (`f1.txt`–`f5.txt`) with 1 line each, read all 5 files, count total lines, and write `summary.txt`.
  - **Native mode (`t13_native`)**: 11 tool calls, 252 returned characters.
  - **Nexus mode (`t13_nex`, `nexus_run_script`)**: 1 tool call, 19 returned characters.
- **Separate workflow demo (OpenCode 1.19.3 + DeepSeek V4.1 Flash, Windows 11)**: Verified a single-turn multi-file script + rollback workflow (separate from the T13 paired comparison).
- **Not yet tested**: Systematic quantitative benchmarking on local **Ollama 7B/8B** models has not been completed. See **[docs/BENCHMARKS.md](docs/BENCHMARKS.md)** for full details.

---

## 6. What You Can Build

- **AI Software Engineering**: Codebase analysis, CAS-protected multi-file edits (`expectedHash`), builds, tests, Git worktree isolation, LSP symbol navigation, and `localbridge_file_restore` / checkpoint rollback.
- **AI Computer Use & Browser Automation**: Windows desktop interaction (WinRT OCR, UI Automation, human takeover and execution interruption controls) and Playwright browser automation.
- **Creative & External MCP Workflows**: Unified access to **ComfyUI, Blender, Unity**, documents, and external MCP servers.

### AI 3D Creation (Blender 4.x / 5.x)

<div align="center">
  <img src="docs/assets/showcase/blender-cottage-render.png" alt="Stylized Cartoon Cottage - Procedural Render" width="850" />
  <p><i>Procedural 3D modeling, geometry nodes, and PBR shader synthesis via Blender MCP.</i></p>
</div>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/blender-cottage-wireframe.png" alt="Blender Quad Topology & Wireframe" />
        <p align="center"><b>Clean Quad Topology</b><br>Optimized edge flow and non-destructive modifiers.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/blender-bottle-generator.png" alt="Blender Steampunk Bottle Generator" />
        <p align="center"><b>Procedural Hard-Surface & PBR</b><br>Real-time procedural glass and liquid shaders.</p>
      </td>
    </tr>
  </table>
</div>

### AI Game Development (Unity Editor)

<div align="center">
  <img src="docs/assets/showcase/unity-blackhole-scene.png" alt="Unity Deep Space Black Hole Scene" width="850" />
  <p><i>In-editor Unity scene construction, HLSL/Shader Graph authoring, and gameplay validation.</i></p>
</div>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/unity-blackhole-shader.png" alt="Custom Shader Properties & AI Game Developer Tab" />
        <p align="center"><b>AI Game Developer Tab & Shaders</b><br>Interactive shader parameter tuning inside Unity.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/unity-gameplay-preview.png" alt="Unity Viewport & Gameplay Real-Time Simulation" />
        <p align="center"><b>Scene Hierarchy & Simulation</b><br>Automated GameObject hierarchy and camera setup.</p>
      </td>
    </tr>
  </table>
</div>

---

## 7. Security & Architecture

### Terminology
- **Nexus**: The product and Desktop Control Center application.
- **LocalBridge (`@localbridge/*`, `lb_...`)**: The underlying workspace packages, local runner daemon, and MCP client token prefix.
- **`nx-xxxxxxxx`**: Short handle prefix generated by `nexus_session_handoff` for cross-session resumption.

### Key Engineering Safeguards
- **Schema-Validated Execution**: 330 canonical tools defined in `@localbridge/protocol` with strict input schemas and behavior hints.
- **WAL-Based Action Ledger & Recovery**: Pre-execution logging for crash recovery, idempotent replay, `localbridge_file_restore`, and checkpoints.
- **Persistent Intelligence & Secret Redaction**: SQLite memory with automatic, pattern-based credential redaction before disk persistence (pattern matching does not guarantee detection of every credential format), plus `nx-xxxxxxxx` handoff handles.
- **Command Risk & Path Sandboxing**: AST command classification (`SAFE`, `CAUTION`, `DANGEROUS`), Windows Job Objects, `fs.realpathSync.native` canonical containment, symlink/junction escape prevention, and sensitive file masking (`.env*`, `*.pem`, `*.key`).
- **Local HTTP Routes**: Some local routes do not require a token and are protected by origin and Host checks instead. See [HTTP_ROUTES.md](docs/HTTP_ROUTES.md) and [THREAT_MODEL.md](docs/THREAT_MODEL.md), and check that **Global MCP Safety** shows **PROTECTED** on the **MCP Servers** page of the desktop app.

### Architecture

```text
  Web AI (WebAgent)   |   Local Open-Source LLMs   |   Native MCP Clients (OpenCode / Claude Code / Cursor)
                                          │
                                          │ Streamable HTTP (http://127.0.0.1:8787/mcp)
                                          │
                                          │      ChatGPT ── OpenAI tunnel (outbound only) ──► 127.0.0.1:18080/mcp
                                          ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Nexus Desktop Control Center (Tauri 2)               │
│  Integrated MCP Gateway (8787) · Internal Core Server (18080) · SQLite │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ Bidirectional JSON-RPC 2.0 (WebSocket)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Nexus Local Runner Daemon                            │
│  330 Canonical Tools · Action Ledger WAL · Worktrees · LSP · Skills    │
│  Windows Computer Use · Browser Engine · External MCP Providers        │
└────────────────────────────────────────────────────────────────────────┘
```

*(Note: `127.0.0.1:8787` is the external MCP gateway endpoint; `127.0.0.1:18080` is the internal Core Server / Control Center API port.)*

### Monorepo Layout

```text
Nexus/
├── apps/
│   ├── desktop/          # Tauri 2 + React + Vite Desktop Control Center
│   ├── runner/           # Local execution daemon (330 tools, Action Ledger, Computer Use)
│   ├── server/           # Fastify Core Server (18080) & MCP Gateway (8787)
│   └── bridge/           # Nexus MCP Bridge & 3-meta-tool gateway
├── packages/
│   ├── protocol/         # Protocol types, 330 Canonical tool definitions, RPC schemas
│   ├── security/         # Sandboxing, path verification, and command risk engine
│   └── shared/           # Structured logger (Pino), config loader, crypto utilities
├── tests/                # Compliance, contract, and runtime test suites
├── docs/                 # Benchmarks, architectural specs, and guides
└── scripts/              # Build automation, bundling tools, and release scripts
```

---

## 8. Known Limitations & Platform Compatibility

- **Primary Test Environment**: Live hardware and end-to-end verification was primarily performed on **Windows 11**.
- **Platform-Specific Features**: Windows UI Automation, WinRT OCR, and DPAPI credential storage are Windows-only (`N/A` on macOS/Linux).
- **External Software Plugins**: Blender and Unity integrations require installing their respective editor plugins/bridges.
- **Local Small Models**: Systematic quantitative benchmarks on local **Ollama 7B/8B** models have not been run yet.

| Capability | Windows | macOS | Linux |
| :--- | :---: | :---: | :---: |
| **MCP Gateway & 3 Meta-Tools** | Supported | Builds published (reported working by users) | Builds published (reported working by users) |
| **Local Runner & Filesystem / Git / LSP** | Supported | Builds published (reported working by users) | Builds published (reported working by users) |
| **Persistent Memory & Session Handoff** | Supported | Builds published (reported working by users) | Builds published (reported working by users) |
| **Windows UI Automation & WinRT OCR** | Supported | N/A | N/A |
| **DPAPI Credential Vault** | Supported | N/A | N/A |
| **Blender / Unity MCP** | Plugin-dependent | Plugin-dependent | Plugin-dependent |

macOS and Linux builds are published on the Releases page and are in community use. Reported issues are tracked on [GitHub Issues](https://github.com/ysunyang4/Nexus/issues). The author's own end-to-end verification is on Windows 11, as noted above.

---

## 9. Development & Verification

```powershell
pnpm run typecheck
pnpm run build
pnpm run test
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
```

---

## 10. Community & Discussions

- **Blog & Tutorials**: [https://blog.ycu.de5.net/](https://blog.ycu.de5.net/)
- **X (Twitter)**: [@yngstein](https://x.com/yngstein)
- **LINUX DO**: [yang_sunny](https://linux.do/u/yang_sunny/summary)
- **Reddit**: [u/OutrageousRabbit3296](https://www.reddit.com/user/OutrageousRabbit3296)
- **Issues & Discussions**: [GitHub Issues](https://github.com/ysunyang4/Nexus/issues) · [GitHub Discussions](https://github.com/ysunyang4/Nexus/discussions)
- **Commercial Licensing**: `ysunyang4@gmail.com`

---

## Custom Script Tools

Nexus lets you turn local scripts (`python`, `node`, `powershell`, or `exe`) into MCP tools by placing a `tool.json` manifest and script file under `<AppData>/LocalBridge/custom-tools/<name>/` (or `~/.localbridge/custom-tools/<name>/`).

### Directory & `tool.json` Format

```json
{
  "name": "count_lines",
  "description": "Count non-empty lines in a UTF-8 text string passed via stdin.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "text": { "type": "string", "description": "Text content to count lines for" }
    },
    "required": ["text"],
    "additionalProperties": false
  },
  "runtime": "python",
  "entry": "main.py",
  "timeoutMs": 15000,
  "maxOutputBytes": 65536,
  "env": ["PATH"],
  "risk": "read"
}
```

- `name`: `[a-z0-9_]` only; exposed to MCP as `custom_<name>` (built-in collisions are rejected).
- `entry`: relative path inside the tool folder (`..`, absolute paths, and escaping symlinks are blocked).
- `risk`: `read` | `write` | `exec`. `write`/`exec` require approval (or Unrestricted Mode); `exec` is blocked in Safety Mode.
- See [`examples/custom-tools/count_lines`](examples/custom-tools/count_lines) for a runnable example.

### Security Model

- **Runs with your current OS user privileges**: Only enable custom scripts that you have written or personally reviewed.
- **Disabled by default & SHA-256 locked**: Newly discovered or scaffolded (`custom_tool_scaffold`) tools stay disabled until manually enabled in **Nexus Desktop → Custom Tools**. Any edit to `tool.json` or the entry script changes the SHA-256 hash and automatically disables the tool until re-approved.
- **No shell interpolation**: Arguments are validated against `inputSchema` and written as JSON to `stdin`; processes spawn with `shell: false`, timeout process-tree termination, `maxOutputBytes` truncation, allowlisted `env`, and credential redaction.

---

## 11. 💖 Support & Sponsorship

If **Nexus** has accelerated your workflow, voluntary donations help sustain open-source maintenance:
[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/ryansun)

<p>
  <a href="https://afdian.com/a/ysunyang4"><img src="https://img.shields.io/badge/Afdian-ysunyang4-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="Afdian"></a>
</p>

| 🟢 WeChat Pay | 🔵 Alipay | 🟡 Binance Pay | ☕ Ko-fi |
| :---: | :---: | :---: | :---: |
| <img src="docs/assets/wechat-pay.jpg" width="210" alt="WeChat Pay" /> | <img src="docs/assets/alipay.jpg" width="210" alt="Alipay" /> | <img src="docs/assets/binance-pay.jpg" width="210" alt="Binance Pay" /> | <img src="docs/assets/ko-fi-qr.png" width="210" alt="Ko-fi" /> |

| Method | Network / Platform | Address / Account | Notes |
| :--- | :--- | :--- | :--- |
| **USDT (on-chain)** | **TRON (TRC-20)** | `TPRrDW8DGsrDmcnWvanTbFz7XEJuywu21i` | Send only on the TRON (TRC-20) network |
| **Binance Pay** | Internal Transfer | **UID: `1292741809`** | Internal transfer between Binance users |
| **Ko-fi** | Web (PayPal) | [https://ko-fi.com/ryansun](https://ko-fi.com/ryansun) | Buy me a coffee |

---

## 12. License & Security Disclaimer

- **License ([GNU AGPL-3.0](LICENSE))**: Nexus is distributed under the GNU Affero General Public License v3.0 (`AGPL-3.0-only`). See [Brand Guidelines](BRAND_GUIDELINES.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for branding and dependency notices.
- **WebAgent ([GPL-3.0](https://github.com/ysunyang4/webagent/blob/main/LICENSE))**: WebAgent, the browser extension, is a separate project licensed under GPL-3.0; see [its repository](https://github.com/ysunyang4/webagent).
- **Security ([SECURITY.md](SECURITY.md))**: Nexus defaults to `read-only` access with command execution `disabled`; `safe-only` mode runs only inspection commands and SAFE tests, and `project-code` runs most toolchain commands, including shells, without per-command approval (see [THREAT_MODEL](docs/THREAT_MODEL.md)). If you explicitly enable `read-write`, `project-code`, or Unrestricted Mode, you assume responsibility for commands executed and files modified.

### Commercial Licensing

Nexus is dual licensed.

- **AGPL-3.0 (free):** anyone, including companies, can use Nexus for personal or commercial purposes at no cost. If you modify Nexus and distribute it, or let users interact with a modified version over a network, the AGPL-3.0 requires you to make the source of that modified version available to those users under the same license.
- **Commercial license (paid):** for companies that want to build Nexus into a closed-source or proprietary product, or keep their modifications private, without the AGPL-3.0 source-sharing obligations. Terms are agreed case by case. Contact the author at `ysunyang4@gmail.com`.

Dual licensing is possible because the author holds the copyright to the Nexus code. Outside contributions may require a Contributor License Agreement (CLA) before they can be merged, so that the project can continue to offer both licenses.

If Nexus is useful to you, you can support its development on [Ko-fi](https://ko-fi.com/ryansun).

This section is general information only. It does not set prices or terms and is not legal advice.
