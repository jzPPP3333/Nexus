import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * One-click ngrok tunnel for the Gemini key door (open edition).
 *
 * The door needs a public HTTPS address before Gemini can reach it, and
 * asking every user to install, register, start and babysit their own
 * tunnel turned out to be the feature's biggest failure point. This
 * manager keeps that work inside the bridge:
 *
 *   - The user pastes their own ngrok authtoken once (stored only in the
 *     local data dir, next to ngrok's own config which keeps it the same
 *     way). It is never returned by any endpoint; status reports only
 *     whether one is stored.
 *   - Start spawns `ngrok http <bridge port>` detached and hidden, reads
 *     the public URL from the agent's local API, and hands it to the door
 *     (via the onUp hook) so the connection URL updates itself.
 *   - If an ngrok agent already runs a tunnel to the bridge port, Start
 *     adopts that tunnel instead of spawning a second agent. Stop only
 *     kills an agent this manager spawned itself.
 *   - If the tunnel was on when the bridge last stopped, Start is
 *     re-attempted on bridge boot (resumeIfDesired), so an app restart
 *     does not silently take the door offline.
 */

interface GeminiTunnelState {
  version: 1;
  authtoken: string | null;
  desiredOn: boolean;
}

export interface GeminiTunnelStatus {
  state: "down" | "starting" | "up";
  publicUrl: string | null;
  hasToken: boolean;
  ngrokFound: boolean;
  desiredOn: boolean;
  ours: boolean;
}

interface TunnelHooks {
  onUp: (publicUrl: string) => void;
  onDown: () => void;
}

export class TunnelError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

function getDefaultDataDir(): string {
  if (process.platform === "win32") {
    return path.join(
      process.env.LOCALAPPDATA || process.env.APPDATA || "C:\\ProgramData",
      "LocalBridge"
    );
  }
  return path.join(process.env.HOME || ".", ".localbridge");
}

export class GeminiTunnelManager {
  private state: GeminiTunnelState;
  private readonly filePath: string;
  private readonly logPath: string;
  private readonly port: number;
  private readonly hooks: TunnelHooks;
  private child: ChildProcess | null = null;
  private childPid: number | null = null;
  private starting = false;
  private ngrokPathCache: string | null | undefined = undefined;

  constructor(port: number, hooks: TunnelHooks) {
    this.port = port;
    this.hooks = hooks;
    const dir = path.join(getDefaultDataDir(), "data");
    this.filePath = path.join(dir, "gemini-tunnel.json");
    this.logPath = path.join(dir, "gemini-tunnel.log");
    this.state = { version: 1, authtoken: null, desiredOn: false };
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
      if (parsed && typeof parsed === "object") {
        this.state.authtoken =
          typeof parsed.authtoken === "string" && parsed.authtoken
            ? parsed.authtoken
            : null;
        this.state.desiredOn = parsed.desiredOn === true;
      }
    } catch {
      // No state file yet: fresh defaults.
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), "utf8");
    } catch {
      // A failed save is surfaced indirectly through status; never crash.
    }
  }

  hasToken(): boolean {
    return !!this.state.authtoken;
  }

  setToken(token: string | null): void {
    const cleaned = (token || "").trim();
    this.state.authtoken = cleaned ? cleaned : null;
    this.save();
  }

  findNgrok(): string | null {
    if (this.ngrokPathCache !== undefined) return this.ngrokPathCache;
    const exeName = process.platform === "win32" ? "ngrok.exe" : "ngrok";
    const candidates: string[] = [];
    if (process.env.NGROK_PATH) candidates.push(process.env.NGROK_PATH);
    candidates.push(path.join(getDefaultDataDir(), "bin", exeName));
    if (process.platform === "win32" && process.env.LOCALAPPDATA) {
      candidates.push(
        path.join(
          process.env.LOCALAPPDATA,
          "Microsoft",
          "WinGet",
          "Links",
          "ngrok.exe"
        )
      );
    }
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) {
          this.ngrokPathCache = candidate;
          return candidate;
        }
      } catch {
        // Keep looking.
      }
    }
    try {
      const out = execFileSync(
        process.platform === "win32" ? "where" : "which",
        ["ngrok"],
        { timeout: 4000, windowsHide: true }
      )
        .toString()
        .split(/\r?\n/)[0]
        ?.trim();
      if (out && fs.existsSync(out)) {
        this.ngrokPathCache = out;
        return out;
      }
    } catch {
      // Not on PATH either.
    }
    this.ngrokPathCache = null;
    return null;
  }

  private async agentTunnels(): Promise<any[] | null> {
    try {
      const res = await fetch("http://127.0.0.1:4040/api/tunnels", {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return null;
      const data: any = await res.json();
      return Array.isArray(data?.tunnels) ? data.tunnels : null;
    } catch {
      return null;
    }
  }

  private ourTunnel(tunnels: any[] | null): any | null {
    if (!tunnels) return null;
    const suffix = `:${this.port}`;
    return (
      tunnels.find((t) => {
        const addr = String(t?.config?.addr || "");
        return addr.endsWith(suffix) && typeof t?.public_url === "string";
      }) || null
    );
  }

  async status(): Promise<GeminiTunnelStatus> {
    const tunnel = this.ourTunnel(await this.agentTunnels());
    const ngrokFound = !!this.findNgrok();
    if (tunnel) {
      return {
        state: "up",
        publicUrl: String(tunnel.public_url),
        hasToken: this.hasToken(),
        ngrokFound,
        desiredOn: this.state.desiredOn,
        ours: this.childPid !== null,
      };
    }
    return {
      state: this.starting ? "starting" : "down",
      publicUrl: null,
      hasToken: this.hasToken(),
      ngrokFound,
      desiredOn: this.state.desiredOn,
      ours: false,
    };
  }

  async start(): Promise<GeminiTunnelStatus> {
    const existing = this.ourTunnel(await this.agentTunnels());
    if (existing) {
      this.state.desiredOn = true;
      this.save();
      this.hooks.onUp(String(existing.public_url));
      return this.status();
    }
    if (!this.state.authtoken) {
      throw new TunnelError(
        "NO_TUNNEL_TOKEN",
        "Save your ngrok authtoken first."
      );
    }
    const exe = this.findNgrok();
    if (!exe) {
      throw new TunnelError(
        "NGROK_NOT_FOUND",
        "ngrok was not found on this machine."
      );
    }
    this.state.desiredOn = true;
    this.save();
    this.starting = true;
    try {
      let logFd: number | null = null;
      try {
        logFd = fs.openSync(this.logPath, "a");
      } catch {
        logFd = null;
      }
      const child = spawn(
        exe,
        ["http", String(this.port), "--log=stdout", "--log-level=info"],
        {
          env: { ...process.env, NGROK_AUTHTOKEN: this.state.authtoken },
          detached: true,
          windowsHide: true,
          stdio: ["ignore", logFd ?? "ignore", logFd ?? "ignore"],
        }
      );
      this.child = child;
      this.childPid = child.pid ?? null;
      child.on("exit", () => {
        if (this.child === child) {
          this.child = null;
          this.childPid = null;
        }
      });
      child.unref();
      if (logFd !== null) {
        try {
          fs.closeSync(logFd);
        } catch {
          // The child holds its own duplicate of the descriptor.
        }
      }
      const deadline = Date.now() + 25000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const tunnel = this.ourTunnel(await this.agentTunnels());
        if (tunnel) {
          this.hooks.onUp(String(tunnel.public_url));
          return this.status();
        }
      }
      throw new TunnelError(
        "TUNNEL_START_TIMEOUT",
        "ngrok started but no tunnel appeared in time."
      );
    } finally {
      this.starting = false;
    }
  }

  async stop(): Promise<GeminiTunnelStatus> {
    this.state.desiredOn = false;
    this.save();
    if (this.childPid !== null) {
      try {
        process.kill(this.childPid);
      } catch {
        // Already gone.
      }
      this.child = null;
      this.childPid = null;
    }
    this.hooks.onDown();
    return this.status();
  }

  resumeIfDesired(): void {
    if (this.state.desiredOn && this.state.authtoken) {
      void this.start().catch(() => {
        // Failure is visible through status(); never crash the bridge.
      });
    }
  }
}
