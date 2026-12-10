import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import child_process from "node:child_process";
import { CANONICAL_TOOL_DEFINITIONS } from "@localbridge/protocol";
import type { DynamicCatalog } from "./generic-mcp/dynamic-catalog.js";
import type { ToolPermissionClass } from "./generic-mcp/types.js";

export type CustomToolRuntime = "python" | "node" | "powershell" | "exe";
export type CustomToolRisk = "read" | "write" | "exec";

export interface CustomToolManifest {
  name: string;
  description: string;
  inputSchema: Record<string, any>;
  runtime: CustomToolRuntime;
  entry: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
  cwd?: string;
  env?: string[];
  risk: CustomToolRisk;
}

export interface CustomToolStateEntry {
  enabled: boolean;
  sha256: string;
  updatedAt: number;
}

export interface CustomToolRecord {
  name: string;
  fullName: string; // custom_<name>
  dir: string;
  manifestPath: string;
  manifest?: CustomToolManifest;
  entryPath?: string;
  sha256: string;
  enabled: boolean;
  hashChanged: boolean;
  error?: string;
  runtime?: CustomToolRuntime;
  risk?: CustomToolRisk;
  description?: string;
}

export interface CustomToolRunResult {
  ok: boolean;
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
  durationMs: number;
  result?: any;
  stdout: string;
  stderr: string;
  error?: string;
  code?: string;
}

const VALID_NAME_RE = /^[a-z0-9_]{1,64}$/;
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 300_000;
const DEFAULT_MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES_CAP = 1024 * 1024;

const SAFE_ENV_ALLOWLIST = new Set([
  "PATH",
  "Path",
  "PATHEXT",
  "SYSTEMROOT",
  "SystemRoot",
  "WINDIR",
  "COMSPEC",
  "ComSpec",
  "TEMP",
  "TMP",
  "HOME",
  "USERPROFILE",
  "LANG",
  "LC_ALL",
  "PYTHONIOENCODING",
  "PYTHONPATH",
  "NODE_ENV",
]);

const RESERVED_TOOL_NAMES = new Set<string>([
  ...CANONICAL_TOOL_DEFINITIONS.map((t) => t.name.toLowerCase()),
  "nexus_discover_tools",
  "nexus_execute_action",
  "nexus_run_script",
  "nexus_batch_execute",
  "nexus_wait_condition",
  "nexus_get_tool_schema",
  "nexus_handle_read",
  "nexus_skills",
  "custom_tool_scaffold",
]);

export function getDefaultCustomToolsDir(): string {
  const override = (process.env.NEXUS_CUSTOM_TOOLS_DIR || "").trim();
  if (override) return path.resolve(override);
  if (process.platform === "win32") {
    const base = process.env.LOCALAPPDATA || process.env.APPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(base, "LocalBridge", "custom-tools");
  }
  return path.join(os.homedir(), ".localbridge", "custom-tools");
}

export function sanitizeCustomOutput(text: string): string {
  if (!text) return "";
  return text
    .replace(
      /(?:password|passwd|secret|api[_-]?key|token|auth|authorization|bearer)["']?\s*[:=]\s*["']?([a-zA-Z0-9_\-\.=]{8,})["']?/gi,
      (m, g1) => m.replace(g1, "[REDACTED]")
    )
    .replace(/\b(lb_|mcp_oa_|mcp_code_|sk_|ghp_|xoxb_)[a-zA-Z0-9_\-]{6,}/g, "$1[REDACTED]");
}

function validateJsonSchemaArgs(schema: Record<string, any>, args: Record<string, any>): string | null {
  if (!schema || typeof schema !== "object") return "Invalid inputSchema";
  if (schema.type && schema.type !== "object") return "inputSchema.type must be 'object'";
  if (args === null || typeof args !== "object" || Array.isArray(args)) {
    return "Arguments must be a JSON object";
  }
  const required: string[] = Array.isArray(schema.required) ? schema.required : [];
  for (const reqKey of required) {
    if (args[reqKey] === undefined || args[reqKey] === null) {
      return `Missing required argument '${reqKey}'`;
    }
  }
  const props = (schema.properties && typeof schema.properties === "object" ? schema.properties : {}) as Record<string, any>;
  if (schema.additionalProperties === false) {
    for (const k of Object.keys(args)) {
      if (!(k in props)) {
        return `Unknown argument '${k}' (additionalProperties: false)`;
      }
    }
  }
  for (const [key, val] of Object.entries(args)) {
    const prop = props[key];
    if (!prop || val === undefined) continue;
    if (prop.type === "string" && typeof val !== "string") return `Argument '${key}' must be a string`;
    if (prop.type === "number" && (typeof val !== "number" || Number.isNaN(val))) return `Argument '${key}' must be a number`;
    if (prop.type === "integer" && (!Number.isInteger(val))) return `Argument '${key}' must be an integer`;
    if (prop.type === "boolean" && typeof val !== "boolean") return `Argument '${key}' must be a boolean`;
    if (prop.type === "array" && !Array.isArray(val)) return `Argument '${key}' must be an array`;
    if (prop.type === "object" && (val === null || typeof val !== "object" || Array.isArray(val))) {
      return `Argument '${key}' must be an object`;
    }
    if (Array.isArray(prop.enum) && !prop.enum.includes(val)) {
      return `Argument '${key}' must be one of: ${prop.enum.join(", ")}`;
    }
  }
  return null;
}

function resolveRuntimeExecutable(runtime: CustomToolRuntime, entryPath: string): { cmd: string; args: string[] } {
  const resourcesRoot = (process.env.LOCALBRIDGE_RESOURCES_PATH || "").trim();
  const candidateRoots = [
    resourcesRoot ? path.join(resourcesRoot, "runtime") : "",
    path.dirname(process.execPath),
    path.resolve(process.cwd(), "apps/desktop/src-tauri/resources/runtime"),
    path.resolve(process.cwd(), "resources/runtime"),
  ].filter(Boolean);

  if (runtime === "python") {
    for (const dir of candidateRoots) {
      const pyExe = path.join(dir, process.platform === "win32" ? "python.exe" : "python3");
      if (fs.existsSync(pyExe)) return { cmd: pyExe, args: [entryPath] };
    }
    // Check system PATH for python/python3 before falling back to uv run
    try {
      const probe = child_process.spawnSync(process.platform === "win32" ? "where.exe" : "which", [process.platform === "win32" ? "python" : "python3"], {
        encoding: "utf-8",
        windowsHide: true,
        timeout: 2000,
      });
      if (probe.status === 0 && probe.stdout) {
        for (const line of probe.stdout.split(/\r?\n/)) {
          const cand = line.trim();
          if (cand && !cand.toLowerCase().includes("\\windowsapps\\") && fs.existsSync(cand)) {
            return { cmd: cand, args: [entryPath] };
          }
        }
      }
    } catch {}
    for (const dir of candidateRoots) {
      const uvExe = path.join(dir, process.platform === "win32" ? "uv.exe" : "uv");
      if (fs.existsSync(uvExe)) return { cmd: uvExe, args: ["run", "--no-project", "python", entryPath] };
    }
    return { cmd: process.platform === "win32" ? "python" : "python3", args: [entryPath] };
  }

  if (runtime === "node") {
    for (const dir of candidateRoots) {
      const nodeExe = path.join(dir, process.platform === "win32" ? "node.exe" : "node");
      if (fs.existsSync(nodeExe)) return { cmd: nodeExe, args: [entryPath] };
    }
    if (path.basename(process.execPath).toLowerCase().startsWith("node") && fs.existsSync(process.execPath)) {
      return { cmd: process.execPath, args: [entryPath] };
    }
    return { cmd: "node", args: [entryPath] };
  }

  if (runtime === "powershell") {
    const ps = process.platform === "win32" ? "powershell.exe" : "pwsh";
    return { cmd: ps, args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", entryPath] };
  }

  return { cmd: entryPath, args: [] };
}

function killProcessTree(child: child_process.ChildProcess): void {
  if (!child.pid) return;
  try {
    if (process.platform === "win32") {
      child_process.spawnSync("taskkill", ["/F", "/T", "/PID", String(child.pid)], {
        windowsHide: true,
        timeout: 3000,
      });
    } else {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {}
  }
}

export class CustomToolManager {
  private static instance: CustomToolManager | null = null;
  readonly rootDir: string;
  private readonly statePath: string;
  private state: Record<string, CustomToolStateEntry> = {};
  private records: Map<string, CustomToolRecord> = new Map();
  private watcher: fs.FSWatcher | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private catalogRef: DynamicCatalog | null = null;
  private authorizedRootsProvider: () => Promise<string[]> = async () => [];

  constructor(rootDir?: string) {
    this.rootDir = path.resolve(rootDir || getDefaultCustomToolsDir());
    this.statePath = path.join(this.rootDir, ".custom-tools-state.json");
    fs.mkdirSync(this.rootDir, { recursive: true });
    this.loadState();
  }

  public static getInstance(): CustomToolManager {
    if (!CustomToolManager.instance) {
      CustomToolManager.instance = new CustomToolManager();
    }
    return CustomToolManager.instance;
  }

  public setAuthorizedRootsProvider(fn: () => Promise<string[]>): void {
    this.authorizedRootsProvider = fn;
  }

  private loadState(): void {
    try {
      if (fs.existsSync(this.statePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.statePath, "utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          this.state = parsed;
        }
      }
    } catch {
      this.state = {};
    }
  }

  private saveState(): void {
    try {
      fs.mkdirSync(this.rootDir, { recursive: true });
      fs.writeFileSync(this.statePath, JSON.stringify(this.state, null, 2), "utf-8");
    } catch {}
  }

  private computeHash(manifestRaw: Buffer, entryRaw: Buffer): string {
    return crypto.createHash("sha256").update(manifestRaw).update(entryRaw).digest("hex");
  }

  public scan(): CustomToolRecord[] {
    fs.mkdirSync(this.rootDir, { recursive: true });
    const next = new Map<string, CustomToolRecord>();
    const entries = fs.readdirSync(this.rootDir, { withFileTypes: true });
    let stateDirty = false;

    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith(".")) continue;
      const dir = path.join(this.rootDir, ent.name);
      const manifestPath = path.join(dir, "tool.json");
      if (!fs.existsSync(manifestPath)) continue;

      const fallbackFullName = `custom_${ent.name}`;
      let manifestBuf: Buffer;
      let raw: any;
      try {
        manifestBuf = fs.readFileSync(manifestPath);
        raw = JSON.parse(manifestBuf.toString("utf-8"));
      } catch (err: any) {
        next.set(ent.name, {
          name: ent.name,
          fullName: fallbackFullName,
          dir,
          manifestPath,
          sha256: "",
          enabled: false,
          hashChanged: false,
          error: `Invalid tool.json: ${err?.message || String(err)}`,
        });
        continue;
      }

      const name = typeof raw?.name === "string" ? raw.name.trim() : "";
      const fullName = name ? `custom_${name}` : fallbackFullName;
      const fail = (error: string): CustomToolRecord => ({
        name: name || ent.name,
        fullName,
        dir,
        manifestPath,
        sha256: "",
        enabled: false,
        hashChanged: false,
        runtime: raw?.runtime,
        risk: raw?.risk,
        description: typeof raw?.description === "string" ? raw.description : undefined,
        error,
      });

      if (!VALID_NAME_RE.test(name)) {
        next.set(ent.name, fail("manifest.name must match /^[a-z0-9_]{1,64}$/"));
        continue;
      }
      if (RESERVED_TOOL_NAMES.has(fullName.toLowerCase()) || RESERVED_TOOL_NAMES.has(name.toLowerCase())) {
        next.set(name, fail(`Tool name '${fullName}' conflicts with a reserved/built-in tool`));
        continue;
      }
      if (typeof raw.description !== "string" || !raw.description.trim()) {
        next.set(name, fail("manifest.description must be a non-empty string"));
        continue;
      }
      if (!raw.inputSchema || typeof raw.inputSchema !== "object" || raw.inputSchema.type !== "object") {
        next.set(name, fail("manifest.inputSchema must be a JSON Schema object with type='object'"));
        continue;
      }
      if (!["python", "node", "powershell", "exe"].includes(raw.runtime)) {
        next.set(name, fail("manifest.runtime must be one of: python, node, powershell, exe"));
        continue;
      }
      if (!["read", "write", "exec"].includes(raw.risk)) {
        next.set(name, fail("manifest.risk must be one of: read, write, exec"));
        continue;
      }
      if (typeof raw.entry !== "string" || !raw.entry.trim()) {
        next.set(name, fail("manifest.entry must be a non-empty relative path"));
        continue;
      }
      if (path.isAbsolute(raw.entry)) {
        next.set(name, fail("manifest.entry must be a relative path (absolute paths are forbidden)"));
        continue;
      }

      // Resolve entry & enforce strict directory boundary (blocks ../ and symlinks escaping toolDir)
      let realToolDir: string;
      let realEntry: string;
      try {
        realToolDir = fs.realpathSync(dir);
        const candidate = path.resolve(dir, raw.entry);
        const relLogical = path.relative(dir, candidate);
        if (!relLogical || relLogical.startsWith("..") || path.isAbsolute(relLogical)) {
          next.set(name, fail(`manifest.entry '${raw.entry}' escapes the tool directory`));
          continue;
        }
        if (!fs.existsSync(candidate)) {
          next.set(name, fail(`Entry script '${raw.entry}' does not exist`));
          continue;
        }
        realEntry = fs.realpathSync(candidate);
        const relReal = path.relative(realToolDir, realEntry);
        if (!relReal || relReal.startsWith("..") || path.isAbsolute(relReal)) {
          next.set(name, fail(`manifest.entry '${raw.entry}' resolves outside the tool directory (symlink blocked)`));
          continue;
        }
        if (!fs.statSync(realEntry).isFile()) {
          next.set(name, fail(`manifest.entry '${raw.entry}' is not a file`));
          continue;
        }
      } catch (err: any) {
        next.set(name, fail(`Failed to resolve entry '${raw.entry}': ${err?.message || String(err)}`));
        continue;
      }

      const timeoutMs =
        raw.timeoutMs === undefined
          ? DEFAULT_TIMEOUT_MS
          : Math.min(MAX_TIMEOUT_MS, Math.max(100, Math.floor(Number(raw.timeoutMs) || DEFAULT_TIMEOUT_MS)));
      const maxOutputBytes =
        raw.maxOutputBytes === undefined
          ? DEFAULT_MAX_OUTPUT_BYTES
          : Math.min(MAX_OUTPUT_BYTES_CAP, Math.max(1024, Math.floor(Number(raw.maxOutputBytes) || DEFAULT_MAX_OUTPUT_BYTES)));
      const envList = Array.isArray(raw.env)
        ? raw.env.filter((v: any) => typeof v === "string" && SAFE_ENV_ALLOWLIST.has(v))
        : [];

      const entryBuf = fs.readFileSync(realEntry);
      const sha256 = this.computeHash(manifestBuf, entryBuf);
      const saved = this.state[name];
      let enabled = Boolean(saved?.enabled);
      let hashChanged = false;
      if (enabled && saved?.sha256 && saved.sha256 !== sha256) {
        enabled = false;
        hashChanged = true;
        this.state[name] = { enabled: false, sha256: saved.sha256, updatedAt: Date.now() };
        stateDirty = true;
      }

      const manifest: CustomToolManifest = {
        name,
        description: raw.description.trim(),
        inputSchema: raw.inputSchema,
        runtime: raw.runtime,
        entry: raw.entry.trim(),
        timeoutMs,
        maxOutputBytes,
        cwd: typeof raw.cwd === "string" && raw.cwd.trim() ? raw.cwd.trim() : undefined,
        env: envList,
        risk: raw.risk,
      };

      next.set(name, {
        name,
        fullName,
        dir,
        manifestPath,
        manifest,
        entryPath: realEntry,
        sha256,
        enabled,
        hashChanged,
        runtime: manifest.runtime,
        risk: manifest.risk,
        description: manifest.description,
      });
    }

    if (stateDirty) this.saveState();
    this.records = next;
    return this.listTools();
  }

  public listTools(): CustomToolRecord[] {
    return Array.from(this.records.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  public getTool(nameOrFull: string): CustomToolRecord | undefined {
    const clean = nameOrFull.startsWith("custom_") ? nameOrFull.slice("custom_".length) : nameOrFull;
    return this.records.get(clean);
  }

  public setEnabled(name: string, enabled: boolean): CustomToolRecord {
    this.scan();
    const rec = this.getTool(name);
    if (!rec) {
      throw new Error(`Custom tool '${name}' not found`);
    }
    if (enabled && rec.error) {
      throw new Error(`Cannot enable invalid tool '${name}': ${rec.error}`);
    }
    this.state[rec.name] = {
      enabled,
      sha256: rec.sha256,
      updatedAt: Date.now(),
    };
    this.saveState();
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
    return this.getTool(rec.name)!;
  }

  public syncToDynamicCatalog(catalog: DynamicCatalog): void {
    this.catalogRef = catalog;
    const enabled = this.listTools().filter((t) => t.enabled && !t.error && !t.hashChanged && t.manifest);
    const rawTools = enabled.map((t) => {
      const m = t.manifest!;
      return {
        name: t.fullName,
        description: `[Custom ${m.runtime}/${m.risk}] ${m.description}`,
        inputSchema: m.inputSchema,
        annotations: {
          readOnlyHint: m.risk === "read",
          destructiveHint: m.risk === "exec",
        },
      };
    });
    const perm: ToolPermissionClass | undefined = undefined;
    catalog.atomicSwapProviderTools("custom-tools", "local", rawTools, perm);
  }

  public startWatching(catalog: DynamicCatalog): void {
    this.catalogRef = catalog;
    this.scan();
    this.syncToDynamicCatalog(catalog);
    if (this.watcher) return;
    try {
      this.watcher = fs.watch(this.rootDir, { recursive: true }, (_evt, filename) => {
        if (filename && String(filename).endsWith(".custom-tools-state.json")) return;
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          this.debounceTimer = null;
          this.scan();
          if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
        }, 250);
        this.debounceTimer.unref();
      });
      (this.watcher as any)?.unref?.();
    } catch {}
  }

  public stopWatching(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {}
      this.watcher = null;
    }
  }

  public scaffoldTool(params: {
    name: string;
    description: string;
    runtime?: CustomToolRuntime;
    risk?: CustomToolRisk;
    scriptContent?: string;
    inputSchema?: Record<string, any>;
  }): CustomToolRecord {
    const cleanName = (params.name || "").trim();
    if (!VALID_NAME_RE.test(cleanName)) {
      throw new Error("Tool name must match /^[a-z0-9_]{1,64}$/");
    }
    if (RESERVED_TOOL_NAMES.has(`custom_${cleanName}`) || RESERVED_TOOL_NAMES.has(cleanName)) {
      throw new Error(`Tool name 'custom_${cleanName}' conflicts with a reserved tool`);
    }
    const runtime: CustomToolRuntime = params.runtime || "python";
    const risk: CustomToolRisk = params.risk || "read";
    const dir = path.join(this.rootDir, cleanName);
    fs.mkdirSync(dir, { recursive: true });

    const entry = runtime === "node" ? "main.js" : runtime === "powershell" ? "main.ps1" : "main.py";
    const defaultScript =
      runtime === "node"
        ? `const fs = require("fs");\nconst input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");\nconsole.log(JSON.stringify({ ok: true, echo: input }));\n`
        : runtime === "powershell"
        ? `$raw = [Console]::In.ReadToEnd()\n$inputObj = if ($raw) { $raw | ConvertFrom-Json } else { @{} }\n@{ ok = $true; echo = $inputObj } | ConvertTo-Json -Compress\n`
        : `import json, sys\ndata = json.loads(sys.stdin.read() or "{}")\nprint(json.dumps({"ok": True, "echo": data}, ensure_ascii=False))\n`;

    const manifest: CustomToolManifest = {
      name: cleanName,
      description: params.description.trim() || `Custom ${runtime} tool ${cleanName}`,
      inputSchema: params.inputSchema || {
        type: "object",
        properties: {
          message: { type: "string", description: "Input message" },
        },
      },
      runtime,
      entry,
      timeoutMs: DEFAULT_TIMEOUT_MS,
      maxOutputBytes: DEFAULT_MAX_OUTPUT_BYTES,
      env: ["PATH"],
      risk,
    };

    fs.writeFileSync(path.join(dir, "tool.json"), JSON.stringify(manifest, null, 2), "utf-8");
    fs.writeFileSync(path.join(dir, entry), params.scriptContent || defaultScript, "utf-8");
    // Always disabled on creation/scaffold; user must enable in Desktop UI
    this.state[cleanName] = { enabled: false, sha256: "", updatedAt: Date.now() };
    this.saveState();
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
    return this.getTool(cleanName)!;
  }

  public readToolFiles(name: string): { files: Array<{ name: string; content: string }> } {
    const rec = this.getTool(name);
    if (!rec) throw new Error(`Custom tool '${name}' not found`);
    const out: Array<{ name: string; content: string }> = [];
    for (const f of fs.readdirSync(rec.dir, { withFileTypes: true })) {
      if (!f.isFile()) continue;
      out.push({ name: f.name, content: fs.readFileSync(path.join(rec.dir, f.name), "utf-8") });
    }
    return { files: out };
  }

  public saveToolFile(name: string, fileName: string, content: string): CustomToolRecord {
    const rec = this.getTool(name);
    if (!rec) throw new Error(`Custom tool '${name}' not found`);
    if (!fileName || path.isAbsolute(fileName) || fileName.includes("..") || fileName.includes("/") || fileName.includes("\\")) {
      throw new Error("Invalid file name");
    }
    const targetDir = rec.dir;
    fs.writeFileSync(path.join(targetDir, fileName), content, "utf-8");
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
    return this.getTool(name) || this.listTools().find((t) => t.dir === targetDir)!;
  }

  public updateToolRisk(name: string, risk: CustomToolRisk): CustomToolRecord {
    if (risk !== "read" && risk !== "write" && risk !== "exec") {
      throw new Error("risk must be one of read, write, exec");
    }
    this.scan();
    const rec = this.getTool(name);
    if (!rec) throw new Error(`Custom tool '${name}' not found`);
    const raw = fs.readFileSync(rec.manifestPath, "utf-8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid tool.json object");
    }
    parsed.risk = risk;
    fs.writeFileSync(rec.manifestPath, JSON.stringify(parsed, null, 2), "utf-8");
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
    return this.getTool(rec.name) || this.listTools().find((t) => t.dir === rec.dir)!;
  }

  public deleteTool(name: string): void {
    this.scan();
    const rec = this.getTool(name);
    if (!rec) throw new Error(`Custom tool '${name}' not found`);
    const resolvedDir = path.resolve(rec.dir);
    if (path.dirname(resolvedDir) !== this.rootDir) {
      throw new Error("Refusing to delete directory outside custom-tools root");
    }
    fs.rmSync(resolvedDir, { recursive: true, force: true });
    delete this.state[rec.name];
    this.saveState();
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
  }

  private findLocalPluginsDir(): string | null {
    const candidates = [
      path.resolve(process.cwd(), "plugins"),
      path.resolve(process.cwd(), "..", "..", "plugins"),
      path.resolve(path.dirname(process.execPath), "resources", "plugins"),
    ];
    for (const c of candidates) {
      if (fs.existsSync(path.join(c, "index.json"))) return c;
    }
    return null;
  }

  private assertSafeRemoteUrl(rawUrl: string): URL {
    const u = new URL(rawUrl);
    const isHttps = u.protocol === "https:";
    const isLocalHttp = u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
    if (!isHttps && !isLocalHttp) {
      throw new Error(`Unsupported plugin URL protocol '${u.protocol}'. Only https:// or loopback http:// is allowed.`);
    }
    return u;
  }

  public async getMarketplaceCatalog(): Promise<{
    source: string;
    baseUrl: string;
    plugins: Array<{
      id: string;
      name: string;
      fullName: string;
      description: string;
      version: string;
      author: string;
      runtime: CustomToolRuntime;
      risk: CustomToolRisk;
      sha256: string;
      files: string[];
    }>;
  }> {
    const registryUrl =
      (process.env.NEXUS_PLUGIN_REGISTRY_URL || "").trim() ||
      "https://raw.githubusercontent.com/ysunyang4/Nexus/main/plugins/index.json";
    try {
      this.assertSafeRemoteUrl(registryUrl);
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch(registryUrl, { signal: ctrl.signal });
        if (res.ok) {
          const data: any = await res.json();
          if (data && Array.isArray(data.plugins)) {
            return {
              source: registryUrl,
              baseUrl: typeof data.baseUrl === "string" ? data.baseUrl : registryUrl.replace(/\/index\.json$/, ""),
              plugins: data.plugins,
            };
          }
        }
      } finally {
        clearTimeout(t);
      }
    } catch {}

    const localDir = this.findLocalPluginsDir();
    if (localDir) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(localDir, "index.json"), "utf-8"));
        if (data && Array.isArray(data.plugins)) {
          return {
            source: "local-plugins",
            baseUrl: typeof data.baseUrl === "string" ? data.baseUrl : "https://raw.githubusercontent.com/ysunyang4/Nexus/main/plugins",
            plugins: data.plugins,
          };
        }
      } catch {}
    }

    return {
      source: "builtin-fallback",
      baseUrl: "https://raw.githubusercontent.com/ysunyang4/Nexus/main/plugins",
      plugins: [
        {
          id: "aihot_news",
          name: "aihot_news",
          fullName: "custom_aihot_news",
          description: "Query real-time Chinese AI news, daily briefings, hot topics, or search AIHOT (aihot.news) without needing an API key.",
          version: "1.0.0",
          author: "Nexus Official",
          runtime: "python",
          risk: "read",
          sha256: "",
          files: ["tool.json", "main.py"],
        },
        {
          id: "mcp_env_check",
          name: "mcp_env_check",
          fullName: "custom_mcp_env_check",
          description: "Detect available MCP runtimes (uv, uvx, python, node, npm, npx, git) and their versions/paths on this machine.",
          version: "1.0.0",
          author: "Nexus Official",
          runtime: "python",
          risk: "read",
          sha256: "",
          files: ["tool.json", "main.py"],
        },
        {
          id: "mcp_install_pkg",
          name: "mcp_install_pkg",
          fullName: "custom_mcp_install_pkg",
          description: "Download and install an MCP server package locally (npm, uv, pip, or git) into an isolated directory under LocalBridge/mcp-installed.",
          version: "1.0.0",
          author: "Nexus Official",
          runtime: "python",
          risk: "exec",
          sha256: "",
          files: ["tool.json", "main.py"],
        },
        {
          id: "storage_scan",
          name: "storage_scan",
          fullName: "custom_storage_scan",
          description: "Read-only storage scanner (Windows/macOS/Linux): collects disk capacities and cache hotspot sizes as structured JSON.",
          version: "1.0.0",
          author: "Nexus Official",
          runtime: "python",
          risk: "read",
          sha256: "",
          files: ["tool.json", "main.py"],
        },
        {
          id: "md_to_html",
          name: "md_to_html",
          fullName: "custom_md_to_html",
          description: "Convert a Markdown file or Markdown text into a clean, styled standalone HTML report.",
          version: "1.0.0",
          author: "Nexus Official",
          runtime: "python",
          risk: "write",
          sha256: "",
          files: ["tool.json", "main.py"],
        },
      ],
    };
  }

  public async installFromRemote(params: {
    id?: string;
    baseUrl?: string;
    manifestUrl?: string;
    expectedSha256?: string;
  }): Promise<CustomToolRecord> {
    const rawId = (params.id || "").trim();
    if (rawId && !VALID_NAME_RE.test(rawId)) {
      throw new Error("Plugin id must match /^[a-z0-9_]{1,64}$/");
    }

    let manifestBuf: Buffer | null = null;
    let pluginBaseUrl = (params.baseUrl || "").trim().replace(/\/+$/, "");
    let manifestUrl = (params.manifestUrl || "").trim();

    if (!manifestUrl && rawId && pluginBaseUrl) {
      manifestUrl = `${pluginBaseUrl}/${encodeURIComponent(rawId)}/tool.json`;
    }

    if (manifestUrl) {
      this.assertSafeRemoteUrl(manifestUrl);
      if (!pluginBaseUrl) {
        pluginBaseUrl = manifestUrl.replace(/\/[^/]+$/, "");
      }
      try {
        const res = await fetch(manifestUrl);
        if (res.ok) {
          manifestBuf = Buffer.from(await res.arrayBuffer());
        }
      } catch {}
    }

    // Fallback to local plugins/<id>/ if remote URL is unreachable
    const localPluginsDir = this.findLocalPluginsDir();
    const localPluginDir = localPluginsDir && rawId ? path.join(localPluginsDir, rawId) : null;
    if (!manifestBuf && localPluginDir && fs.existsSync(path.join(localPluginDir, "tool.json"))) {
      manifestBuf = fs.readFileSync(path.join(localPluginDir, "tool.json"));
    }
    if (!manifestBuf) {
      throw new Error(`Failed to download plugin manifest${manifestUrl ? ` from ${manifestUrl}` : ""}`);
    }

    const parsed = JSON.parse(manifestBuf.toString("utf-8"));
    const name = typeof parsed?.name === "string" ? parsed.name.trim() : "";
    if (!VALID_NAME_RE.test(name)) {
      throw new Error("Plugin manifest.name must match /^[a-z0-9_]{1,64}$/");
    }
    if (RESERVED_TOOL_NAMES.has(`custom_${name}`) || RESERVED_TOOL_NAMES.has(name)) {
      throw new Error(`Plugin name 'custom_${name}' conflicts with a reserved tool`);
    }
    const entry = typeof parsed?.entry === "string" ? parsed.entry.trim() : "";
    if (!entry || path.isAbsolute(entry) || entry.includes("..") || entry.includes("/") || entry.includes("\\")) {
      throw new Error("Plugin manifest.entry must be a single safe relative filename inside the plugin folder");
    }

    let entryBuf: Buffer | null = null;
    if (pluginBaseUrl) {
      const entryUrl = `${pluginBaseUrl}/${rawId ? `${encodeURIComponent(rawId)}/` : ""}${encodeURIComponent(entry)}`;
      const fallbackEntryUrl = manifestUrl ? manifestUrl.replace(/\/[^/]+$/, `/${encodeURIComponent(entry)}`) : entryUrl;
      for (const candidateUrl of [fallbackEntryUrl, entryUrl]) {
        try {
          this.assertSafeRemoteUrl(candidateUrl);
          const res = await fetch(candidateUrl);
          if (res.ok) {
            entryBuf = Buffer.from(await res.arrayBuffer());
            break;
          }
        } catch {}
      }
    }
    if (!entryBuf && localPluginDir && fs.existsSync(path.join(localPluginDir, entry))) {
      entryBuf = fs.readFileSync(path.join(localPluginDir, entry));
    }
    if (!entryBuf) {
      throw new Error(`Failed to download plugin entry script '${entry}'`);
    }

    const expectedSha = (params.expectedSha256 || "").trim().toLowerCase();
    if (expectedSha) {
      const actualSha = this.computeHash(manifestBuf, entryBuf).toLowerCase();
      if (actualSha !== expectedSha) {
        throw new Error(`Plugin SHA-256 mismatch (expected ${expectedSha.slice(0, 12)}..., got ${actualSha.slice(0, 12)}...)`);
      }
    }

    const targetDir = path.join(this.rootDir, name);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, "tool.json"), manifestBuf);
    fs.writeFileSync(path.join(targetDir, entry), entryBuf);

    // Security invariant: newly installed plugins ALWAYS start disabled until user approves
    this.state[name] = { enabled: false, sha256: "", updatedAt: Date.now() };
    this.saveState();
    this.scan();
    if (this.catalogRef) this.syncToDynamicCatalog(this.catalogRef);
    return this.getTool(name)!;
  }

  public async executeTool(
    nameOrFull: string,
    args: Record<string, any>,
    opts: {
      isLocalTest?: boolean;
      safetyModeEnabled?: boolean;
      approvalId?: string;
    } = {}
  ): Promise<CustomToolRunResult> {
    this.scan();
    const rec = this.getTool(nameOrFull);
    if (!rec) {
      return { ok: false, exitCode: 1, timedOut: false, truncated: false, durationMs: 0, stdout: "", stderr: "", error: `Custom tool '${nameOrFull}' not found`, code: "TOOL_NOT_FOUND" };
    }
    if (rec.error || !rec.manifest || !rec.entryPath) {
      return { ok: false, exitCode: 1, timedOut: false, truncated: false, durationMs: 0, stdout: "", stderr: "", error: rec.error || "Invalid custom tool", code: "INVALID_MANIFEST" };
    }
    if (!opts.isLocalTest && !rec.enabled) {
      return {
        ok: false,
        exitCode: 1,
        timedOut: false,
        truncated: false,
        durationMs: 0,
        stdout: "",
        stderr: "",
        error: rec.hashChanged
          ? `Custom tool '${rec.fullName}' script changed and was auto-disabled; re-enable it in Desktop UI.`
          : `Custom tool '${rec.fullName}' is disabled; enable it in Desktop UI first.`,
        code: "TOOL_DISABLED",
      };
    }

    const m = rec.manifest;
    const schemaErr = validateJsonSchemaArgs(m.inputSchema, args || {});
    if (schemaErr) {
      return { ok: false, exitCode: 1, timedOut: false, truncated: false, durationMs: 0, stdout: "", stderr: "", error: `Schema validation failed: ${schemaErr}`, code: "INVALID_ARGUMENTS" };
    }

    // Safety mode & approval checks
    if (!opts.isLocalTest) {
      if (opts.safetyModeEnabled && m.risk === "exec") {
        return {
          ok: false,
          exitCode: 1,
          timedOut: false,
          truncated: false,
          durationMs: 0,
          stdout: "",
          stderr: "",
          error: `Security policy: custom tool '${rec.fullName}' (risk=exec) is blocked while Safety Mode is enabled.`,
          code: "COMMAND_BLOCKED",
        };
      }
      if ((m.risk === "write" || m.risk === "exec") && !opts.approvalId) {
        return {
          ok: false,
          exitCode: 1,
          timedOut: false,
          truncated: false,
          durationMs: 0,
          stdout: "",
          stderr: "",
          error: `Custom tool '${rec.fullName}' (risk=${m.risk}) requires approvalId or Unrestricted mode.`,
          code: "APPROVAL_REQUIRED",
        };
      }
    }

    // Validate cwd if specified (must be within an authorized project root)
    let workingDir = rec.dir;
    if (m.cwd) {
      const candidateCwd = path.isAbsolute(m.cwd) ? path.resolve(m.cwd) : path.resolve(rec.dir, m.cwd);
      const roots = await this.authorizedRootsProvider().catch(() => [] as string[]);
      const isAuthorized = roots.some((r) => {
        const rel = path.relative(path.resolve(r), candidateCwd);
        return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
      });
      if (!isAuthorized) {
        return {
          ok: false,
          exitCode: 1,
          timedOut: false,
          truncated: false,
          durationMs: 0,
          stdout: "",
          stderr: "",
          error: `Custom tool cwd '${m.cwd}' is not within any authorized project root.`,
          code: "CWD_NOT_AUTHORIZED",
        };
      }
      workingDir = candidateCwd;
    }

    // Build allowlisted env
    const childEnv: Record<string, string> = { PYTHONIOENCODING: "utf-8" };
    for (const key of m.env || []) {
      if (SAFE_ENV_ALLOWLIST.has(key) && process.env[key] !== undefined) {
        childEnv[key] = process.env[key]!;
      }
    }
    if (!childEnv.PATH && process.env.PATH) childEnv.PATH = process.env.PATH;
    if (process.platform === "win32" && !childEnv.SystemRoot && process.env.SystemRoot) {
      childEnv.SystemRoot = process.env.SystemRoot;
    }

    const { cmd, args: cmdArgs } = resolveRuntimeExecutable(m.runtime, rec.entryPath);
    const timeoutMs = m.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxOutputBytes = m.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
    const t0 = Date.now();

    return new Promise<CustomToolRunResult>((resolve) => {
      let stdoutBuf = Buffer.alloc(0);
      let stderrBuf = Buffer.alloc(0);
      let truncated = false;
      let timedOut = false;
      let settled = false;

      const child = child_process.spawn(cmd, cmdArgs, {
        cwd: workingDir,
        env: childEnv,
        shell: false,
        windowsHide: true,
        detached: process.platform !== "win32",
        stdio: ["pipe", "pipe", "pipe"],
      });

      const timer = setTimeout(() => {
        timedOut = true;
        killProcessTree(child);
      }, timeoutMs);

      const appendBounded = (cur: Buffer, chunk: Buffer): Buffer => {
        const total = stdoutBuf.length + stderrBuf.length;
        const remain = maxOutputBytes - total;
        if (remain <= 0) {
          truncated = true;
          return cur;
        }
        if (chunk.length > remain) {
          truncated = true;
          return Buffer.concat([cur, chunk.subarray(0, remain)]);
        }
        return Buffer.concat([cur, chunk]);
      };

      child.stdout?.on("data", (c: Buffer) => {
        stdoutBuf = appendBounded(stdoutBuf, c);
      });
      child.stderr?.on("data", (c: Buffer) => {
        stderrBuf = appendBounded(stderrBuf, c);
      });

      try {
        child.stdin?.write(JSON.stringify(args || {}));
        child.stdin?.end();
      } catch {}

      const finish = (code: number | null, errMsg?: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        let stdout = sanitizeCustomOutput(stdoutBuf.toString("utf-8"));
        const stderr = sanitizeCustomOutput(stderrBuf.toString("utf-8"));
        if (truncated) {
          stdout += `\n[OUTPUT TRUNCATED at ${maxOutputBytes} bytes]`;
        }
        let parsedJson: any = undefined;
        try {
          const trimmed = stdoutBuf.toString("utf-8").trim();
          if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
            parsedJson = JSON.parse(sanitizeCustomOutput(trimmed));
          }
        } catch {}

        resolve({
          ok: !timedOut && !errMsg && code === 0,
          exitCode: code,
          timedOut,
          truncated,
          durationMs: Date.now() - t0,
          result: parsedJson,
          stdout,
          stderr,
          error: timedOut ? `Timed out after ${timeoutMs}ms (process tree terminated)` : errMsg,
          code: timedOut ? "TIMEOUT" : errMsg ? "SPAWN_FAILED" : code === 0 ? "OK" : "NON_ZERO_EXIT",
        });
      };

      child.on("error", (err) => finish(1, err.message));
      child.on("close", (code) => finish(code));
    });
  }
}
