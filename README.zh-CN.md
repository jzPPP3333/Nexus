<p align="center">
  <img src="docs/assets/nexus-mascot.png" width="130" alt="Nexus 吉祥物" style="border-radius: 20px; box-shadow: 0 8px 30px rgba(0,0,0,0.15);" />
</p>

<h1 align="center">Nexus</h1>

<p align="center">
  <strong>为 AI 而生的本地执行层</strong><br>
  在你自己的机器上，为网页 AI、本地大模型与 MCP 智能体提供带检查点与回滚的持久化执行。<br>
  <i>操作账本 WAL · 检查点回滚 · 持久任务 · Token 护栏 · 3 个元工具 · 330 项标准能力 · 用户可控的安全</i>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="docs/gemini-key-door-tutorial.zh-CN.md">中文教程：Gemini 钥匙门</a>
</p>

<p align="center">
  <strong><a href="https://github.com/ysunyang4/Nexus/releases/latest">下载 Nexus</a></strong> · <strong><a href="#3-快速开始">快速开始</a></strong> · <strong><a href="#4-实况演示">观看演示</a></strong><br>
  <a href="#5-为上下文高效的-ai-智能体而建">三个元工具</a> · <a href="#6-你能构建什么">应用展示</a> · <a href="#8-已知限制与平台兼容性">限制说明</a> · <a href="https://github.com/ysunyang4/webagent">WebAgent</a> · <a href="PRIVACY.md">隐私</a> · <a href="LICENSE">许可证</a>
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
  <a href="https://trendshift.io/repositories/358532?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/358532/daily?language=TypeScript" alt="ysunyang4%2FNexus | Trendshift" width="250" height="55"/></a>
</p>

---

## 1. 概览

**Nexus** 将 AI 模型的推理与本地工具执行分离开来。它把浏览器里的 AI 助手、本地开源模型（通过兼容的 MCP 客户端）以及原生 MCP 编程智能体，连接到一个共享的、由用户治理的执行环境——覆盖 **ComfyUI、Blender、Unity、Playwright**、Git 仓库、终端和外部 MCP 服务器。

Nexus 是一个本地运行时，它把任务、记忆与回滚状态保存在聊天窗口之外。MCP 只是 AI 客户端接入它的方式之一。

Nexus 由四个互补的层组成：
- **通用连接** —— 连接受支持的网页 AI 助手、本地大模型与原生 MCP 客户端。
- **执行智能** —— 通过上下文高效的 3 元工具架构，发现、组合并执行工具。
- **持久运行时** —— 在单次对话之外，维持任务状态、项目记忆、检查点与可复用的技能。
- **真实世界能力** —— 操作开发环境、桌面应用、浏览器、创作软件与外部 MCP 服务。

> *Nexus 不取代你喜欢的 AI。它扩展你的 AI 真正能做到的事。*

---

## 2. 与你喜欢的 AI 一起工作

| AI / 客户端 | 接入方式 | 备注 |
| :--- | :--- | :--- |
| **ChatGPT** | MCP 隧道（Nexus 内置） | OpenAI 隧道，仅出站连接；见 [ChatGPT 设置](#chatgpt-mcp-tunnel) |
| **Google AI Studio** | WebAgent | 直接操作本地工作区与脚本执行 |
| **Gemini** | 钥匙门（v1.5.5 新增）/ WebAgent | 钥匙门见[中文教程](docs/gemini-key-door-tutorial.zh-CN.md)；WebAgent 支持浏览器工作流 |
| **DeepSeek / Kimi / Qwen / Z.ai / Duck.ai** | WebAgent | 浏览器到本地的执行 |
| **OpenCode** | Streamable HTTP MCP | 云端模型与本地 Ollama / LM Studio 模型 |
| **Claude Code** | Streamable HTTP MCP | 一行 `claude mcp add` 完成设置 |
| **Cursor / Windsurf / Antigravity / Codex CLI** | Streamable HTTP MCP | 标准 `mcpServers` JSON 或 CLI 设置 |
| **本地开源大模型** | 兼容的 MCP 客户端 | 通过 OpenCode、Cline 或 Roo Code 连接 Ollama、LM Studio 或 vLLM |

接入说明基于各客户端公开文档中的 MCP 支持情况；并非列表中的每个客户端都经过端到端测试。

---

## 3. 快速开始

**先选你的入口** —— 下面三个选项是通往同一个本地运行时的三扇门：**选项 A** 安装桌面应用（Nexus 控制中心），**选项 B** 连接你的 AI 客户端（ChatGPT 走内置 MCP 隧道，其他网页 AI 走 WebAgent，OpenCode、Claude Code 等 MCP 客户端直接连），**选项 C** 从源码构建。选与你工作方式匹配的那一个，然后按它的步骤来。

### 选项 A：桌面安装包
1. 从 **[GitHub Releases](https://github.com/ysunyang4/Nexus/releases/latest)** 下载最新安装包（Windows 为 `.exe`，macOS 为 `.dmg`，Linux 为 `.deb` / `.AppImage`）。
2. 启动 **Nexus 控制中心**。捆绑的运行时、MCP 网关（`http://127.0.0.1:8787/mcp`）与后台运行器会自动启动。

### 选项 B：连接你的 AI 客户端

> **安全提示**：测试新客户端或轻量本地模型时，先从 **`只读`（默认）** 开始。在启用 `读写` 或 `完全控制` 之前，先核实你的工作区边界。
>
> **`/mcp` 的访问规则（自 v1.5.1 起）**：一个请求可以省略令牌，当且仅当它来自本机（回环地址、无隧道或代理转发头、回环 `Host`），且其浏览器来源（如果有）是 WebAgent 扩展、桌面应用、回环页面或受支持的 AI 站点。WebAgent 走的就是这条路。其他一切请求都需要令牌。`lb_` 令牌的权限范围在 `8787` 与 `18080` 上都会强制执行：只读令牌不能调用写工具，读写令牌不能运行脚本或命令。不带令牌的请求不受范围限制，因此在 Nexus 运行期间，你机器上的任何程序，或受支持 AI 站点上的脚本（假如该站点被攻破），都能完整使用 Nexus。详情见 [HTTP_ROUTES.md](docs/HTTP_ROUTES.md#mcp-access-rules-since-v151)。

1. **授权一个工作区**：在 **Nexus 控制中心 → 工作区 → 项目** 中，点击 **授权项目** 并选择你的文件夹（先用 `只读` 测试）。
2. **复制你的本地令牌**：前往 **设置 → AI 连接**，选择 **`只读（默认）`**（核实之后可选 `读写` / `完全控制`），复制 `lb_...` 令牌。

**OpenCode（云端或本地 Ollama / LM Studio 模型）**：
```bash
opencode mcp add nexus --url http://127.0.0.1:8787/mcp --header "Authorization=Bearer <YOUR_NEXUS_TOKEN>"
opencode mcp list
```

**Claude Code**：
```bash
claude mcp add --transport http nexus http://127.0.0.1:8787/mcp --header "Authorization: Bearer <YOUR_NEXUS_TOKEN>"
claude mcp list
```

**标准 MCP 客户端（`mcpServers` JSON —— Cursor / Windsurf / Cline）**：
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

**WebAgent（浏览器 AI）**：

**WebAgent** 是配套的浏览器扩展，负责把网页 AI 对话连接到 Nexus。在 Chrome / Edge 中安装它，打开一个受支持的网页 AI —— DeepSeek、Gemini、AI Studio、Kimi、Qwen、Z.ai 或 Duck.ai —— 扩展就会把那个对话链接到你在 `http://127.0.0.1:8787` 的本地 Nexus 运行时，AI 于是能在你授权的工作区里工作。Nexus 运行在你自己的机器上，自身不上传你的文件；WebAgent 只是对话与运行时之间的桥。你正在对话的 AI 服务，仍会收到模型读取或返回的任何内容。受支持站点的完整最新列表见 [WebAgent 仓库](https://github.com/ysunyang4/webagent)。ChatGPT 不使用 WebAgent；见下文。

1. 在 Chrome / Edge 中安装 **[WebAgent](https://github.com/ysunyang4/webagent/releases/latest)**。
2. 确认 WebAgent 设置中的端点是 `http://127.0.0.1:8787`，然后打开你的网页 AI 标签页。
3. **验证连接**：让网页 AI 列出你授权工作区文件夹中的文件。如果它回答了真实的文件列表，你们就连上了。

<a id="chatgpt-mcp-tunnel"></a>
**ChatGPT（MCP 隧道）**：

ChatGPT 不通过 WebAgent，而是直接连接 Nexus。桌面应用捆绑了 OpenAI 的隧道客户端，它只向 OpenAI 的隧道服务发起出站连接；你不需要把端口暴露到互联网，也不需要 ngrok 或 cloudflared。带截图的完整指南：[教程 05，第 6 节](https://blog.ycu.de5.net/2026/11/30/nexus-tutorial-05-pro-clients/)。

1. 在 OpenAI 处，于 [platform.openai.com/api-keys](https://platform.openai.com/api-keys) 创建 API 密钥，并在 [platform.openai.com/settings/organization/tunnels](https://platform.openai.com/settings/organization/tunnels) 创建一条隧道（你会得到一个以 `tunnel_` 开头的隧道 ID）。
2. 在 Nexus 中，打开 **设置 → AI 连接 → ChatGPT 与隧道**，选择令牌范围（从 **只读** 开始），点击 **自动生成令牌并保存到 DPAPI**。
3. 点击 **配置隧道**，输入隧道 ID，并把 API 密钥填为 **运行时 API 密钥**，点击 **保存并连接**，然后反复 **测试就绪状态**，直到它显示 **ChatGPT 已就绪**。如果你需要代理，在出站网络下选择 **系统代理** 或 **自定义代理**。
4. 在 ChatGPT 中，打开 **插件 → 添加 → 添加自定义 MCP 服务器**，命名为 `Nexus`，选择 **隧道** 与你的隧道，**身份验证** 设为 **无身份验证**，接受警告并点击 **创建为插件**。

安全说明：ChatGPT 只能通过你自己 OpenAI 组织中的隧道到达 Nexus。自 v1.5.1 起，经隧道或代理到达的请求必须携带有效令牌：没有令牌会得到 `401 MISSING_TOKEN`（如果它不来自允许的来源或 ChatGPT 连接器，则是 `403 ORIGIN_NOT_ALLOWED`），令牌未知会得到 `401 TOKEN_NOT_FOUND`。带 `lb_` 令牌的请求受限于该令牌的范围；例如，只读令牌调用写工具会得到带 `MCP_SCOPE_DENIED` 的 `403`。当 **完全控制（扩展）** 会话处于活动状态时（指会话模式，不是完全控制令牌预设），令牌会临时拥有全部权限。任何能使用你的 ChatGPT 账号的人，都能在令牌范围内调用这些工具。运行时 API 密钥与令牌使用 Windows DPAPI 存储，并且只传递给隧道客户端。**停止隧道** 会单独停掉它；关闭 Nexus 主窗口会关闭 Nexus 与隧道。在 Windows 11 + 1.5.0 构建（2026 年 12 月 2 日）上实测：ChatGPT 经隧道发现了工具、列出了项目并运行了操作，每个被转发的请求都携带 `lb_` 令牌。带任何 `X-Forwarded-*` 头的请求都算作被转发，需要令牌。

### 试试你的第一个 Nexus 任务

在这个例子中，授权一个专门的测试工作区，权限设为 **读写**，并启用所需的代码执行权限。然后把这段提示词发给你的 AI 客户端：

```text
Create a small Python application with app.py, README.md, and config.json in a single local workflow. Run the application, verify its output, introduce a deliberate code error, restore the previous working version, and re-run app.py to verify recovery.
```

它会在一个工作流里练到本地脚本、文件系统操作、命令执行、SHA-256 并发保护与回滚。

### 故障排查

- **未授权 / `403` / 范围错误（`lb_...` 令牌）**：确认桌面控制中心里 bearer 令牌处于活动状态，且其授权工作区与能力范围包含目标文件夹或操作。
- **端口 `8787` 或 `18080` 已被占用**：`8787` 是外部 MCP 网关 / WebAgent 端口，`18080` 是内部核心服务器端口。停掉残留实例，或在启动前覆盖 `NEXUS_BRIDGE_PORT` / `NEXUS_CORE_URL`。
- **ChatGPT 隧道页面显示本地端点在 `18080`**：那是隧道客户端在你机器内部使用的地址。其他所有客户端继续使用 `http://127.0.0.1:8787/mcp`。
- **客户端连不上 `http://127.0.0.1:8787/mcp`**：确认 Nexus 桌面应用或本地运行器正在运行，并确保本地防火墙规则或代理设置没有拦截 `127.0.0.1` 回环流量。
- **macOS 首次启动提示 Nexus 无法打开**：macOS 构建尚未经过公证。在“应用程序”中右键（或 Control 点击）**Nexus** 并选择 **打开**，然后确认。只需做一次。
- **Linux（AppImage）空白窗口**：已针对报告的 Wayland 环境修复（[#7](https://github.com/ysunyang4/Nexus/issues/7)）。如果你仍遇到，请带上你的发行版、桌面会话与启动日志提交 issue。

### 选项 C：从源码构建与运行
前置要求：**Node.js >= 24**、**pnpm >= 10**、**Rust stable**。
```powershell
git clone https://github.com/ysunyang4/Nexus.git
cd Nexus
pnpm install
pnpm run build
pnpm --filter @localbridge/desktop dev
```

---

## 4. 实况演示

- **OpenCode + Nexus + Skill** *（一行设置、单轮 `nexus_run_script`、以及经 SHA-256 验证的 `localbridge_file_restore`）*：

https://github.com/user-attachments/assets/cc99a4f3-3c26-4562-b285-9a2b3e52339e

- **ChatGPT 网页版 → 实时本地 VS Code 工作区** *（用 WebAgent 扩展录制于 ChatGPT 迁移到 MCP 隧道之前）*：

https://github.com/user-attachments/assets/98ad56b1-cb68-4e2f-99e4-72da59f9c7ba

- **Google AI Studio → 实时代码生成、执行与回滚**：

https://github.com/user-attachments/assets/03b8ed20-e98a-4847-a789-442e8bcc199a

### 桌面控制中心展示

<div align="center">
  <img src="docs/assets/showcase/desktop-overview-143.png" alt="Nexus 桌面控制中心概览" width="850" />
  <p><i>Nexus 控制中心：引擎状态、MCP 网关就绪状态、运行器状态与已授权工作区。</i></p>
</div>

<br>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-chatgpt.png" alt="AI 连接与 DPAPI 令牌范围" />
        <p align="center"><b>AI 连接与令牌范围</b><br>由 DPAPI 保护的本地令牌，带只读、读写与完全控制预设。</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/skills-center.png" alt="技能中心与热重载引擎" />
        <p align="center"><b>技能中心与热重载</b><br>模块化的 `SKILL.md` 工作流，与 Nexus MCP 搭配。</p>
      </td>
    </tr>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-webagent.png" alt="WebAgent 浏览器扩展桥" />
        <p align="center"><b>WebAgent 浏览器桥</b><br>把 Gemini、AI Studio 与 DeepSeek 网页标签页连接到你的本地工作站。</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/mcp-plugin-center.png" alt="MCP 插件中心与生态" />
        <p align="center"><b>MCP 插件中心</b><br>在一个网关之下统一 ComfyUI、Blender、Unity、Playwright 与外部 MCP 服务器。</p>
      </td>
    </tr>
  </table>
</div>

---

## 5. 为上下文高效的 AI 智能体而建

工具更多，不该意味着上下文开销更大。Nexus 通过 **三个通用元工具** 暴露 330 项能力：

| 元工具 | 用途 |
| :--- | :--- |
| `nexus_discover_tools` | 按需搜索相关能力与紧凑签名 |
| `nexus_execute_action` | 执行定向操作或受控的编排器 |
| `nexus_run_script` | 在本地组合并执行多步 Python / Node.js 工作流 |

### 为本地与轻量模型而设计
强大的 AI 执行不该要求巨大的上下文窗口。通过三元工具架构、本地脚本、结构化结果与持久项目记忆，Nexus 降低了本地与轻量模型必须处理的操作复杂度。

*机制示意（概念性对比，非基准实测）：*

```text
传统逐步工具调用                              Nexus 本地批处理 / 脚本模式
─────────────────────────────                ─────────────────────────────
AI 请求读取文件                               AI 提交多步脚本
  └─▶ 返回完整文件内容                          └─▶ Nexus 在本地执行：
AI 请求编辑文件                                   • 读取文件并传递 contentHash
  └─▶ 返回编辑结果                                • 用 CAS 保护编辑文件
AI 请求运行测试                                   • 运行测试并检查输出
  └─▶ 返回原始测试日志                            • 向 AI 返回简明摘要
AI 评估结果
```

### 已观察的单任务示例（带范围与条件）
- **T13 配对对比（Antigravity + Gemini 4 Hydrogen Medium，Windows 11）**：同一模型，在两个独立的干净沙箱子目录（`t13_native` 对 `t13_nex`）中对 Nexus v1.4.3 运行。测量于 v1.4.3。后续版本改动了脚本运行器；这些数字尚未在最新版本上重新测量。
  - **任务（T13）**：创建 5 个文件（`f1.txt`–`f5.txt`），每个 1 行，读取全部 5 个文件，统计总行数，并写出 `summary.txt`。
  - **原生模式（`t13_native`）**：11 次工具调用，返回 252 个字符。
  - **Nexus 模式（`t13_nex`，`nexus_run_script`）**：1 次工具调用，返回 19 个字符。
- **独立工作流演示（OpenCode 1.19.3 + DeepSeek V4.1 Flash，Windows 11）**：验证了单轮多文件脚本 + 回滚工作流（与 T13 配对对比相互独立）。
- **尚未测试**：在本地 **Ollama 7B/8B** 模型上的系统性定量基准尚未完成。完整细节见 **[docs/BENCHMARKS.md](docs/BENCHMARKS.md)**。

---

## 6. 你能构建什么

- **AI 软件工程**：代码库分析、受 CAS 保护的多文件编辑（`expectedHash`）、构建、测试、Git worktree 隔离、LSP 符号导航，以及 `localbridge_file_restore` / 检查点回滚。
- **AI 计算机使用与浏览器自动化**：Windows 桌面交互（WinRT OCR、UI 自动化、人工接管与执行中断控制）与 Playwright 浏览器自动化。
- **创作与外部 MCP 工作流**：统一访问 **ComfyUI、Blender、Unity**、文档与外部 MCP 服务器。

### AI 3D 创作（Blender 4.x / 5.x）

<div align="center">
  <img src="docs/assets/showcase/blender-cottage-render.png" alt="风格化卡通小屋 - 程序化渲染" width="850" />
  <p><i>通过 Blender MCP 进行程序化 3D 建模、几何节点与 PBR 着色器合成。</i></p>
</div>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/blender-cottage-wireframe.png" alt="Blender 四边面拓扑与线框" />
        <p align="center"><b>干净的四边面拓扑</b><br>优化的布线与非破坏性修改器。</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/blender-bottle-generator.png" alt="Blender 蒸汽朋克瓶子生成器" />
        <p align="center"><b>程序化硬表面与 PBR</b><br>实时的程序化玻璃与液体着色器。</p>
      </td>
    </tr>
  </table>
</div>

### AI 游戏开发（Unity 编辑器）

<div align="center">
  <img src="docs/assets/showcase/unity-blackhole-scene.png" alt="Unity 深空黑洞场景" width="850" />
  <p><i>在编辑器内构建 Unity 场景、编写 HLSL/Shader Graph，并验证玩法。</i></p>
</div>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/unity-blackhole-shader.png" alt="自定义着色器属性与 AI 游戏开发者标签页" />
        <p align="center"><b>AI 游戏开发者标签页与着色器</b><br>在 Unity 内交互式调节着色器参数。</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/unity-gameplay-preview.png" alt="Unity 视口与玩法实时模拟" />
        <p align="center"><b>场景层级与模拟</b><br>自动化的 GameObject 层级与相机设置。</p>
      </td>
    </tr>
  </table>
</div>

---

## 7. 安全与架构

### 术语
- **Nexus**：产品与桌面控制中心应用。
- **LocalBridge（`@localbridge/*`、`lb_...`）**：底层的工作区包、本地运行器守护进程与 MCP 客户端令牌前缀。
- **`nx-xxxxxxxx`**：由 `nexus_session_handoff` 生成的短句柄前缀，用于跨会话恢复。

### 关键工程防护
- **模式校验的执行**：330 个标准工具定义在 `@localbridge/protocol` 中，带严格的输入模式与行为提示。
- **基于 WAL 的操作账本与恢复**：执行前日志用于崩溃恢复、幂等重放、`localbridge_file_restore` 与检查点。
- **持久智能与秘密脱敏**：SQLite 记忆，在落盘前自动按模式脱敏凭证（模式匹配不保证识别每种凭证格式），外加 `nx-xxxxxxxx` 交接句柄。
- **命令风险与路径沙箱**：AST 命令分类（`SAFE`、`CAUTION`、`DANGEROUS`）、Windows 作业对象、`fs.realpathSync.native` 规范包含、符号链接/联接逃逸防护，以及敏感文件掩码（`.env*`、`*.pem`、`*.key`）。
- **本地 HTTP 路由**：一些本地路由不要求令牌，而是由来源与 Host 检查保护。见 [HTTP_ROUTES.md](docs/HTTP_ROUTES.md) 与 [THREAT_MODEL.md](docs/THREAT_MODEL.md)，并在桌面应用的 **MCP 服务器** 页面确认 **全局 MCP 安全** 显示为 **PROTECTED**。

### 架构

```text
  Web AI (WebAgent)   |   本地开源大模型   |   原生 MCP 客户端 (OpenCode / Claude Code / Cursor)
                                          │
                                          │ Streamable HTTP (http://127.0.0.1:8787/mcp)
                                          │
                                          │      ChatGPT ── OpenAI 隧道 (仅出站) ──► 127.0.0.1:18080/mcp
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

*（注：`127.0.0.1:8787` 是外部 MCP 网关端点；`127.0.0.1:18080` 是内部核心服务器 / 控制中心 API 端口。）*

### 单仓库布局

```text
Nexus/
├── apps/
│   ├── desktop/          # Tauri 2 + React + Vite 桌面控制中心
│   ├── runner/           # 本地执行守护进程 (330 工具、操作账本、计算机使用)
│   ├── server/           # Fastify 核心服务器 (18080) 与 MCP 网关 (8787)
│   └── bridge/           # Nexus MCP 桥与 3 元工具网关
├── packages/
│   ├── protocol/         # 协议类型、330 个标准工具定义、RPC 模式
│   ├── security/         # 沙箱、路径验证与命令风险引擎
│   └── shared/           # 结构化日志 (Pino)、配置加载器、加密工具
├── tests/                # 合规、契约与运行时测试套件
├── docs/                 # 基准、架构规格与指南
└── scripts/              # 构建自动化、打包工具与发布脚本
```

---

## 8. 已知限制与平台兼容性

- **主要测试环境**：实机与端到端验证主要在 **Windows 11** 上完成。
- **平台专属功能**：Windows UI 自动化、WinRT OCR 与 DPAPI 凭证存储为 Windows 专属（在 macOS/Linux 上为 `N/A`）。
- **外部软件插件**：Blender 与 Unity 集成需要安装各自的编辑器插件/桥。
- **本地小模型**：在本地 **Ollama 7B/8B** 模型上的系统性定量基准尚未运行。

| 能力 | Windows | macOS | Linux |
| :--- | :---: | :---: | :---: |
| **MCP 网关与 3 元工具** | 支持 | 已发布构建（用户报告可用） | 已发布构建（用户报告可用） |
| **本地运行器与文件系统 / Git / LSP** | 支持 | 已发布构建（用户报告可用） | 已发布构建（用户报告可用） |
| **持久记忆与会话交接** | 支持 | 已发布构建（用户报告可用） | 已发布构建（用户报告可用） |
| **Windows UI 自动化与 WinRT OCR** | 支持 | N/A | N/A |
| **DPAPI 凭证库** | 支持 | N/A | N/A |
| **Blender / Unity MCP** | 依赖插件 | 依赖插件 | 依赖插件 |

macOS 与 Linux 构建发布在 Releases 页面上，并已在社区中使用。报告的问题在 [GitHub Issues](https://github.com/ysunyang4/Nexus/issues) 中追踪。如上所述，作者本人的端到端验证在 Windows 11 上完成。

---

## 9. 开发与验证

```powershell
pnpm run typecheck
pnpm run build
pnpm run test
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
```

---

## 10. 社区与讨论

- **博客与教程**：[https://blog.ycu.de5.net/](https://blog.ycu.de5.net/)
- **X (Twitter)**：[@yngstein](https://x.com/yngstein)
- **LINUX DO**：[yang_sunny](https://linux.do/u/yang_sunny/summary)
- **Reddit**：[u/OutrageousRabbit3296](https://www.reddit.com/user/OutrageousRabbit3296)
- **问题与讨论**：[GitHub Issues](https://github.com/ysunyang4/Nexus/issues) · [GitHub Discussions](https://github.com/ysunyang4/Nexus/discussions)
- **商业授权**：`ysunyang4@gmail.com`

---

## 自定义脚本工具

Nexus 让你把本地脚本（`python`、`node`、`powershell` 或 `exe`）变成 MCP 工具：把 `tool.json` 清单与脚本文件放进 `<AppData>/LocalBridge/custom-tools/<name>/`（或 `~/.localbridge/custom-tools/<name>/`）。

### 目录与 `tool.json` 格式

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

- `name`：仅限 `[a-z0-9_]`；以 `custom_<name>` 暴露给 MCP（与内置名冲突会被拒绝）。
- `entry`：工具文件夹内的相对路径（`..`、绝对路径与逃逸的符号链接会被拦截）。
- `risk`：`read` | `write` | `exec`。`write`/`exec` 需要批准（或无限制模式）；`exec` 在安全模式下被禁止。
- 可运行的示例见 [`examples/custom-tools/count_lines`](examples/custom-tools/count_lines)。

### 安全模型

- **以你当前 OS 用户的权限运行**：只启用你自己编写或亲自审查过的自定义脚本。
- **默认禁用并由 SHA-256 锁定**：新发现或脚手架生成（`custom_tool_scaffold`）的工具保持禁用，直到在 **Nexus 桌面端 → 自定义工具** 中手动启用。对 `tool.json` 或入口脚本的任何编辑都会改变 SHA-256 哈希，并自动禁用该工具，直到重新批准。
- **无 shell 插值**：参数按 `inputSchema` 校验，并以 JSON 写入 `stdin`；进程以 `shell: false` 启动，带超时进程树终止、`maxOutputBytes` 截断、允许列表 `env` 与凭证脱敏。

---

## 11. 💖 支持与赞助

如果 **Nexus** 加速了你的工作流，自愿捐赠有助于维持开源维护：
[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/ryansun)

<p>
  <a href="https://afdian.com/a/ysunyang4"><img src="https://img.shields.io/badge/Afdian-ysunyang4-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="Afdian"></a>
</p>

| 🟢 微信支付 | 🔵 支付宝 | 🟡 Binance Pay | ☕ Ko-fi |
| :---: | :---: | :---: | :---: |
| <img src="docs/assets/wechat-pay.jpg" width="210" alt="微信支付" /> | <img src="docs/assets/alipay.jpg" width="210" alt="支付宝" /> | <img src="docs/assets/binance-pay.jpg" width="210" alt="Binance Pay" /> | <img src="docs/assets/ko-fi-qr.png" width="210" alt="Ko-fi" /> |

| 方式 | 网络 / 平台 | 地址 / 账号 | 备注 |
| :--- | :--- | :--- | :--- |
| **USDT (on-chain)** | **TRON (TRC-20)** | `TPRrDW8DGsrDmcnWvanTbFz7XEJuywu21i` | 仅通过 TRON (TRC-20) 网络发送 |
| **Binance Pay** | Internal Transfer | **UID: `1292741809`** | Internal transfer between Binance users |
| **Ko-fi** | Web (PayPal) | [https://ko-fi.com/ryansun](https://ko-fi.com/ryansun) | Buy me a coffee |

---

## 12. 许可证与安全免责声明

- **许可证（[GNU AGPL-3.0](LICENSE)）**：Nexus 以 GNU Affero 通用公共许可证 v3.0（`AGPL-3.0-only`）分发。品牌与依赖声明见 [Brand Guidelines](BRAND_GUIDELINES.md) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- **WebAgent（[GPL-3.0](https://github.com/ysunyang4/webagent/blob/main/LICENSE)）**：浏览器扩展 WebAgent 是一个独立项目，以 GPL-3.0 授权；见[其仓库](https://github.com/ysunyang4/webagent)。
- **安全（[SECURITY.md](SECURITY.md)）**：Nexus 默认为 `只读` 访问且命令执行 `禁用`；`safe-only` 模式只运行检查命令与 SAFE 测试，`project-code` 运行大多数工具链命令（包括 shell），无需逐条命令批准（见 [THREAT_MODEL](docs/THREAT_MODEL.md)）。如果你显式启用 `读写`、`project-code` 或无限制模式，你要为所执行的命令与被修改的文件负责。

### 商业授权

Nexus 采用双重授权。

- **AGPL-3.0（免费）**：任何人，包括公司，都可以免费将 Nexus 用于个人或商业目的。如果你修改 Nexus 并分发它，或让用户通过网络与修改版交互，AGPL-3.0 要求你以同一许可证向这些用户提供该修改版的源代码。
- **商业许可证（付费）**：面向希望把 Nexus 构建进闭源或专有产品、或保持其修改私密、而不承担 AGPL-3.0 源码共享义务的公司。条款逐案商定。联系作者：`ysunyang4@gmail.com`。

双重授权之所以可能，是因为作者持有 Nexus 代码的著作权。外部贡献在合并前可能需要贡献者许可协议（CLA），以便项目能继续提供两种许可证。

如果 Nexus 对你有用，你可以在 [Ko-fi](https://ko-fi.com/ryansun) 上支持它的开发。

本节仅为一般信息。它不设定价格或条款，也不构成法律建议。
