import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Terminal, FolderOpen, RefreshCw, Plus, Play, Save, ArrowLeft, CheckCircle2, AlertTriangle, ShieldAlert, Trash2 } from "lucide-react";
import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";

const BRIDGE_BASE = "http://127.0.0.1:8787";

interface CustomToolItem {
  name: string;
  fullName: string;
  dir: string;
  sha256: string;
  enabled: boolean;
  hashChanged: boolean;
  error?: string;
  runtime?: "python" | "node" | "powershell" | "exe";
  risk?: "read" | "write" | "exec";
  description?: string;
  manifest?: {
    inputSchema?: Record<string, any>;
    entry?: string;
    timeoutMs?: number;
    maxOutputBytes?: number;
  };
}

export const CustomToolsPage: React.FC = () => {
  const [tools, setTools] = useState<CustomToolItem[]>([]);
  const [rootDir, setRootDir] = useState("");
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newRuntime, setNewRuntime] = useState<"python" | "node" | "powershell">("python");
  const [newRisk, setNewRisk] = useState<"read" | "write" | "exec">("read");

  // Edit & Test view state
  const [editingTool, setEditingTool] = useState<CustomToolItem | null>(null);
  const [files, setFiles] = useState<Array<{ name: string; content: string }>>([]);
  const [activeFile, setActiveFile] = useState("tool.json");
  const [editorText, setEditorText] = useState("");
  const [saving, setSaving] = useState(false);
  const [testArgs, setTestArgs] = useState("{}");
  const [testOut, setTestOut] = useState<string>("");
  const [runningTest, setRunningTest] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.getAttribute("data-theme") === "dark");

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setIsDark(el.getAttribute("data-theme") === "dark");
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  const editorExtensions = useMemo(() => {
    const lower = activeFile.toLowerCase();
    if (lower.endsWith(".json")) return [json()];
    if (lower.endsWith(".py")) return [python()];
    if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return [javascript({ typescript: true })];
    if (lower.endsWith(".jsx")) return [javascript({ jsx: true })];
    if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) return [javascript()];
    return [];
  }, [activeFile]);

  const loadTools = useCallback(async (retryOnNetworkErr = true) => {
    setLoading(true);
    setBannerError(null);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setTools(data.tools || []);
      setRootDir(data.rootDir || "");
      if (editingTool) {
        const updated = (data.tools || []).find((t: CustomToolItem) => t.dir === editingTool.dir || t.name === editingTool.name);
        if (updated) setEditingTool(updated);
      }
    } catch (err: any) {
      if (retryOnNetworkErr && /failed to fetch|networkerror|load failed/i.test(err?.message || "")) {
        setTimeout(() => {
          void loadTools(false);
        }, 1000);
        return;
      }
      setBannerError(err?.message || "Failed to load custom tools from Bridge (:8787)");
    } finally {
      setLoading(false);
    }
  }, [editingTool]);

  useEffect(() => {
    void loadTools();
  }, []);

  const handleToggle = async (tool: CustomToolItem) => {
    setBannerError(null);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(tool.name)}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !tool.enabled }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.tool && editingTool && editingTool.dir === tool.dir) {
        setEditingTool(data.tool);
      }
      await loadTools();
    } catch (err: any) {
      setBannerError(err?.message || "Toggle failed");
    }
  };

  const handleRiskChange = async (tool: CustomToolItem, risk: "read" | "write" | "exec") => {
    setBannerError(null);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(tool.name)}/risk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ risk }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.tool && editingTool && editingTool.dir === tool.dir) {
        setEditingTool(data.tool);
      }
      await loadTools();
    } catch (err: any) {
      setBannerError(err?.message || "Failed to update risk");
    }
  };

  const handleDelete = async (tool: CustomToolItem) => {
    if (!window.confirm(`Delete custom tool "${tool.fullName}" and its folder?`)) return;
    setBannerError(null);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(tool.name)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      if (editingTool && editingTool.dir === tool.dir) {
        setEditingTool(null);
      }
      await loadTools();
    } catch (err: any) {
      setBannerError(err?.message || "Delete failed");
    }
  };

  const handleOpenFolder = async (name?: string) => {
    try {
      await fetch(`${BRIDGE_BASE}/api/custom-tools/open-folder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(name ? { name } : {}),
      });
    } catch {}
  };

  const handleCreate = async () => {
    setBannerError(null);
    const normalized = newName.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!normalized) {
      setBannerError("Please enter a tool name (only lowercase letters, numbers, and underscores, e.g. count_lines).");
      return;
    }
    if (!/^[a-z0-9_]{1,64}$/.test(normalized)) {
      setBannerError(`Invalid tool name "${normalized}". Only lowercase letters (a-z), numbers (0-9), and underscores (_) are allowed.`);
      return;
    }
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: normalized,
          description: newDesc.trim() || `Custom ${newRuntime} tool`,
          runtime: newRuntime,
          risk: newRisk,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      setShowCreate(false);
      setNewName("");
      setNewDesc("");
      await loadTools();
      if (data.tool) {
        await openEditor(data.tool);
      }
    } catch (err: any) {
      setBannerError(err?.message || "Failed to create custom tool");
    }
  };

  const openEditor = async (tool: CustomToolItem) => {
    setBannerError(null);
    setEditingTool(tool);
    setTestOut("");
    // Build default test arguments from schema
    const props = tool.manifest?.inputSchema?.properties || {};
    const sample: Record<string, any> = {};
    for (const [k, v] of Object.entries<any>(props)) {
      if (v?.type === "number" || v?.type === "integer") sample[k] = 0;
      else if (v?.type === "boolean") sample[k] = false;
      else if (v?.type === "array") sample[k] = [];
      else sample[k] = "";
    }
    setTestArgs(JSON.stringify(sample, null, 2));

    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(tool.name)}/files`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      const list = data.files || [];
      setFiles(list);
      const first = list.find((f: any) => f.name === "tool.json") || list[0];
      if (first) {
        setActiveFile(first.name);
        setEditorText(first.content);
      }
    } catch (err: any) {
      setBannerError(err?.message || "Failed to read tool files");
    }
  };

  const handleSaveFile = async () => {
    if (!editingTool) return;
    setSaving(true);
    setBannerError(null);
    if (activeFile === "tool.json") {
      try {
        JSON.parse(editorText);
      } catch (e: any) {
        setBannerError(`tool.json JSON syntax error: ${e?.message || String(e)}`);
        setSaving(false);
        return;
      }
    }
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(editingTool.name)}/file`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: activeFile, content: editorText }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      setFiles((prev) => prev.map((f) => (f.name === activeFile ? { ...f, content: editorText } : f)));
      if (data.tool) {
        setEditingTool(data.tool);
      }
      await loadTools();
    } catch (err: any) {
      setBannerError(err?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleNewFile = async () => {
    if (!editingTool) return;
    const raw = window.prompt("New file name (e.g. helper.py or utils.js):", "");
    const clean = (raw || "").trim();
    if (!clean) return;
    setBannerError(null);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(editingTool.name)}/file`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: clean, content: "" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      await openEditor(editingTool);
      setActiveFile(clean);
      setEditorText("");
    } catch (err: any) {
      setBannerError(err?.message || "Failed to create file");
    }
  };

  const handleTestRun = async () => {
    if (!editingTool) return;
    setRunningTest(true);
    setTestOut("");
    try {
      const parsedArgs = JSON.parse(testArgs || "{}");
      const res = await fetch(`${BRIDGE_BASE}/api/custom-tools/${encodeURIComponent(editingTool.name)}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ arguments: parsedArgs }),
      });
      const data = await res.json();
      setTestOut(JSON.stringify(data.result || data, null, 2));
    } catch (err: any) {
      setTestOut(`Error: ${err?.message || String(err)}`);
    } finally {
      setRunningTest(false);
    }
  };

  if (editingTool) {
    return (
      <div className="flex-1 flex flex-col h-full p-5 space-y-4 overflow-hidden font-mono text-xs">
        <div className="flex items-center justify-between border-b border-theme-subtle pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setEditingTool(null)}
              className="px-2.5 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <div>
              <div className="font-semibold text-sm text-theme-primary">{editingTool.fullName}</div>
              <div className="text-[11px] text-theme-muted">
                SHA-256: {editingTool.sha256 ? `${editingTool.sha256.slice(0, 16)}...` : "none"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleToggle(editingTool)}
              className={`px-3 py-1.5 rounded font-medium ${
                editingTool.enabled ? "bg-rose-500/15 text-rose-500" : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              {editingTool.enabled ? "Disable" : "Approve & Enable"}
            </button>
            <button
              onClick={() => handleOpenFolder(editingTool.name)}
              className="px-2.5 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover flex items-center gap-1"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Open Folder
            </button>
          </div>
        </div>

        {(bannerError || editingTool.error) && (
          <div className="p-2.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-400 shrink-0">
            {bannerError || editingTool.error}
          </div>
        )}

        <div className="grid grid-cols-12 gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="col-span-3 border border-theme-subtle rounded p-2 space-y-1 min-h-0 overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-[11px] text-theme-muted uppercase">Files</span>
              <button
                onClick={handleNewFile}
                className="px-1.5 py-0.5 rounded border border-theme-subtle hover:bg-theme-hover text-[11px]"
              >
                + New
              </button>
            </div>
            {files.map((f) => (
              <button
                key={f.name}
                onClick={() => {
                  setActiveFile(f.name);
                  setEditorText(f.content);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded truncate ${
                  activeFile === f.name
                    ? "bg-theme-hover text-theme-primary font-semibold border border-theme-subtle"
                    : "text-theme-secondary hover:bg-theme-hover"
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
          <div className="col-span-9 border border-theme-subtle rounded flex flex-col min-h-0 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-theme-subtle shrink-0">
              <span>{activeFile}</span>
              <button
                onClick={handleSaveFile}
                disabled={saving}
                className="px-3 py-1 rounded bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] flex items-center gap-1 font-medium transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save"}
              </button>
            </div>
            <div
              className="flex-1 min-h-0 overflow-y-auto"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                  e.preventDefault();
                  void handleSaveFile();
                }
              }}
            >
              <CodeMirror
                value={editorText}
                height="100%"
                style={{ height: "100%" }}
                className="h-full text-xs"
                theme={isDark ? oneDark : "light"}
                extensions={editorExtensions}
                onChange={(val) => setEditorText(val)}
                basicSetup={{
                  lineNumbers: true,
                  foldGutter: true,
                  bracketMatching: true,
                  closeBrackets: true,
                  highlightActiveLine: true,
                  indentOnInput: true,
                }}
              />
            </div>
          </div>
        </div>

        <div className="border border-theme-subtle rounded p-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-theme-primary">Local Test Runner (Desktop Only)</span>
            <button
              onClick={handleTestRun}
              disabled={runningTest}
              className="px-3 py-1.5 rounded bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] flex items-center gap-1.5 font-medium transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> {runningTest ? "Running..." : "Run Test"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <textarea
              value={testArgs}
              onChange={(e) => setTestArgs(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder='{"message": "hello"}'
              className="w-full p-2 rounded border border-theme-subtle bg-transparent text-theme-primary font-mono text-xs outline-none"
            />
            <pre className="p-2 rounded border border-theme-subtle bg-theme-hover text-theme-primary text-xs overflow-auto max-h-40 whitespace-pre-wrap">
              {testOut || "// Click Run Test to see stdout, stderr, exitCode & durationMs"}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full p-6 space-y-5 overflow-y-auto font-mono text-xs">
      <div className="flex items-center justify-between border-b border-theme-subtle pb-4">
        <div>
          <h1 className="text-base font-semibold text-theme-primary flex items-center gap-2">
            <Terminal className="w-4 h-4 text-theme-primary" />
            <span>Custom Script Tools</span>
          </h1>
          <p className="text-[11px] text-theme-muted mt-0.5">Dir: {rootDir || "LocalBridge/custom-tools"}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="px-3 py-1.5 rounded bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] flex items-center gap-1.5 font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Tool
          </button>
          <button
            onClick={() => handleOpenFolder()}
            className="px-3 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Open Folder
          </button>
          <button
            onClick={() => void loadTools()}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {bannerError && (
        <div className="p-3 rounded border border-rose-500/40 bg-rose-500/10 text-rose-400">{bannerError}</div>
      )}

      {showCreate && (
        <div className="p-4 rounded border border-theme-subtle space-y-3">
          <div className="font-semibold text-theme-primary">Create Custom Script Tool</div>
          <div className="grid grid-cols-4 gap-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="name (e.g. count_lines)"
              className="px-2.5 py-1.5 rounded border border-theme-subtle bg-transparent outline-none"
            />
            <input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="description for AI"
              className="px-2.5 py-1.5 rounded border border-theme-subtle bg-transparent outline-none"
            />
            <select
              value={newRuntime}
              onChange={(e) => setNewRuntime(e.target.value as any)}
              className="px-2.5 py-1.5 rounded border border-theme-subtle bg-transparent outline-none"
            >
              <option value="python">python</option>
              <option value="node">node</option>
              <option value="powershell">powershell</option>
            </select>
            <select
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value as any)}
              className="px-2.5 py-1.5 rounded border border-theme-subtle bg-transparent outline-none"
            >
              <option value="read">read</option>
              <option value="write">write</option>
              <option value="exec">exec</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="px-3 py-1 rounded border border-theme-subtle">
              Cancel
            </button>
            <button onClick={handleCreate} className="px-3 py-1 rounded bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] font-medium transition cursor-pointer">
              Create (Disabled by Default)
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {tools.length === 0 && (
          <div className="p-6 text-center text-theme-muted border border-dashed border-theme-subtle rounded">
            No custom tools yet. Click "New Tool" or drop a folder with tool.json into custom-tools/.
          </div>
        )}
        {tools.map((t) => (
          <div key={t.name} className="p-4 rounded border border-theme-subtle flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm text-theme-primary">{t.fullName}</span>
                {t.runtime && (
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 text-[11px]">{t.runtime}</span>
                )}
                {t.risk && (
                  <select
                    aria-label={`Risk level for ${t.fullName}`}
                    value={t.risk}
                    disabled={Boolean(t.error)}
                    onChange={(e) => void handleRiskChange(t, e.target.value as "read" | "write" | "exec")}
                    className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[11px] outline-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <option value="read">risk: read</option>
                    <option value="write">risk: write</option>
                    <option value="exec">risk: exec</option>
                  </select>
                )}
                {t.error ? (
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[11px] flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> Invalid
                  </span>
                ) : t.hashChanged ? (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[11px] flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Hash Changed (Re-enable required)
                  </span>
                ) : t.enabled ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Enabled
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-zinc-500/15 text-zinc-400 text-[11px]">Disabled</span>
                )}
              </div>
              <div className="text-theme-muted">{t.description || "(no description)"}</div>
              {t.error && <div className="text-rose-400 text-[11px]">Error: {t.error}</div>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => openEditor(t)}
                className="px-2.5 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover"
              >
                Edit & Test
              </button>
              <button
                onClick={() => handleToggle(t)}
                disabled={Boolean(t.error)}
                className={`px-3 py-1.5 rounded font-medium transition cursor-pointer ${
                  t.enabled
                    ? "bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
                    : "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-40"
                }`}
              >
                {t.enabled ? "Disable" : "Enable"}
              </button>
              <button
                onClick={() => handleOpenFolder(t.name)}
                className="px-2.5 py-1.5 rounded border border-theme-subtle hover:bg-theme-hover"
              >
                Open Dir
              </button>
              <button
                onClick={() => void handleDelete(t)}
                className="px-2.5 py-1.5 rounded border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 flex items-center gap-1 cursor-pointer"
                title="Delete tool"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
