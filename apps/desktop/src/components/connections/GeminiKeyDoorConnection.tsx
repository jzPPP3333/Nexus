import React, { useCallback, useEffect, useState } from "react";
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Power,
  PowerOff,
  ShieldCheck,
  Globe,
  Rocket,
  Play,
  Square,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import {
  bridge,
  type GeminiKeyStatusDto,
  type GeminiTunnelStatusDto,
} from "../../api/bridge.js";
import { useTranslation } from "../../i18n/useTranslation.js";

/**
 * Gemini Key Door (open edition): manage the bridge's Gemini-only URL-key
 * connection. Status and actions go through the Core management API, which
 * proxies to the bridge's loopback /gemini/key endpoints.
 */
export const GeminiKeyDoorConnection: React.FC = () => {
  const { language } = useTranslation();
  const isZh = language === "zh-CN";

  const [status, setStatus] = useState<GeminiKeyStatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseInput, setBaseInput] = useState("");
  const [tunnel, setTunnel] = useState<GeminiTunnelStatusDto | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [showTokenInput, setShowTokenInput] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const s = await bridge.getGeminiKeyStatus();
      setStatus(s);
      setBaseInput(s.baseUrlOverride ?? "");
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTunnel = useCallback(async () => {
    try {
      const t = await bridge.getGeminiTunnelStatus();
      setTunnel(t);
    } catch {
      // Best effort: door status errors already surface real problems.
    }
  }, []);

  useEffect(() => {
    void refresh();
    void refreshTunnel();
  }, [refresh, refreshTunnel]);

  useEffect(() => {
    const timer = setInterval(() => {
      void refreshTunnel();
    }, 10000);
    return () => clearInterval(timer);
  }, [refreshTunnel]);

  const runAction = async (action: "enable" | "rotate" | "disable") => {
    setBusy(action);
    setError(null);
    try {
      const s =
        action === "enable"
          ? await bridge.enableGeminiKey()
          : action === "rotate"
            ? await bridge.rotateGeminiKey()
            : await bridge.disableGeminiKey();
      setStatus(s);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setBusy(null);
    }
  };

  const saveBase = async () => {
    setBusy("base");
    setError(null);
    try {
      const s = await bridge.setGeminiKeyBaseUrl(baseInput.trim());
      setStatus(s);
      setBaseInput(s.baseUrlOverride ?? "");
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setBusy(null);
    }
  };

  const saveToken = async () => {
    setBusy("tunnel-token");
    setError(null);
    try {
      const t = await bridge.setGeminiTunnelToken(tokenInput.trim());
      setTunnel(t);
      setTokenInput("");
      setShowTokenInput(false);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setBusy(null);
    }
  };

  const toggleTunnel = async (start: boolean) => {
    setBusy(start ? "tunnel-start" : "tunnel-stop");
    setError(null);
    try {
      const t = start
        ? await bridge.startGeminiTunnel()
        : await bridge.stopGeminiTunnel();
      setTunnel(t);
      // The door URL follows the tunnel, so refresh the door status too.
      await refresh();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    if (!status?.url) return;
    try {
      await navigator.clipboard.writeText(status.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("Failed to copy Gemini door URL:", e);
    }
  };

  const enabled = !!status?.enabled;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hero Header Card */}
      <div className="p-6 bg-theme-card border border-theme-subtle rounded-2xl space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-theme-card border border-theme-subtle flex items-center justify-center text-theme-primary shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-bold text-base text-[var(--accent-brand)]">
                  {isZh ? "Gemini 钥匙门" : "Gemini Key Door"}
                </h3>
                {!loading && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-transparent text-[var(--success)] border border-theme-subtle">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${enabled ? "bg-[var(--success)]" : "bg-theme-muted"}`}
                    />
                    {enabled
                      ? isZh
                        ? "已启用"
                        : "Enabled"
                      : isZh
                        ? "未启用"
                        : "Disabled"}
                  </span>
                )}
              </div>
              <p className="text-xs text-theme-secondary mt-1 max-w-2xl leading-relaxed">
                {isZh
                  ? "给 Gemini 用的专属连接网址：把下面这条网址填进 Gemini 的自定义 MCP 应用，Gemini 就能调用本机 Nexus 的工具。钥匙就藏在网址里，谁拿到网址谁就能连，所以不要外传；泄露了就点“换钥匙”，旧网址立即作废。"
                  : "A dedicated connection URL for Gemini: paste it into Gemini's custom MCP app and Gemini can call this machine's Nexus tools. The key lives inside the URL, so treat it like a password. If it leaks, rotate it — the old URL stops working immediately."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] text-theme-muted uppercase tracking-wider font-mono">
                {isZh ? "权限范围" : "SCOPES"}
              </div>
              <div className="text-xs font-semibold text-theme-primary font-mono mt-0.5">
                read / write / project / git
              </div>
            </div>
            <div className="h-8 w-px bg-theme-subtle" />
            <div className="text-right">
              <div className="text-[10px] text-theme-muted uppercase tracking-wider font-mono">
                {isZh ? "脚本执行" : "SCRIPT EXEC"}
              </div>
              <div className="text-xs font-semibold text-theme-primary font-mono mt-0.5">
                {isZh ? "不开放" : "Not granted"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-theme-card border border-theme-subtle rounded-2xl flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
          <p className="text-xs text-theme-secondary leading-relaxed">
            {isZh
              ? "读取钥匙门状态失败："
              : "Failed to load the key door status: "}
            {error}
          </p>
        </div>
      )}

      {/* Door URL Card */}
      <div className="p-6 bg-theme-card border border-theme-subtle rounded-2xl space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-theme-primary" />
          <h4 className="font-bold text-sm text-theme-primary">
            {isZh ? "连接网址" : "Connection URL"}
          </h4>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-theme-secondary">
            <Loader2 className="w-4 h-4 animate-spin" />
            {isZh ? "正在读取状态…" : "Loading status…"}
          </div>
        ) : enabled && status?.url ? (
          <>
            <div className="p-3 bg-theme-base rounded-xl border border-theme-subtle flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-theme-primary select-all break-all">
                {status.url}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1 px-2.5 py-1 bg-theme-card hover:bg-theme-card-hover border border-theme-subtle text-theme-primary rounded-lg text-xs shrink-0 transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                    <span>{isZh ? "已复制" : "Copied"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isZh ? "复制网址" : "Copy URL"}</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-theme-secondary leading-relaxed">
              {isZh
                ? "Gemini 在云端，只能打开公网 HTTPS 地址：如果上面的网址还是 127.0.0.1 或不是你想用的地址，用下方「一键隧道」开一条，或开好自己的隧道后到「对外地址」里填入隧道地址，网址会自动换过去，钥匙部分不变。"
                : "Gemini runs in the cloud and can only reach public HTTPS URLs: if the URL above still shows 127.0.0.1 or is not the address you want, start the one-click tunnel below, or run your own tunnel and enter its address under Public base URL — the URL updates automatically and the key part stays the same."}
            </p>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction("rotate")}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--btn-primary-bg)] hover:opacity-90 active:scale-[0.98] text-[var(--btn-primary-text)] rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {busy === "rotate" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{isZh ? "换钥匙" : "Rotate key"}</span>
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction("disable")}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-theme-card hover:bg-theme-card-hover border border-theme-subtle text-theme-primary rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {busy === "disable" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <PowerOff className="w-3.5 h-3.5" />
                )}
                <span>{isZh ? "停用" : "Disable"}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-theme-secondary leading-relaxed">
              {isZh
                ? "钥匙门默认是关着的。启用后会生成一条专属网址，同一时刻只有一条有效网址。"
                : "The key door is off by default. Enabling it generates one dedicated URL; only one URL is valid at a time."}
            </p>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => runAction("enable")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--btn-primary-bg)] hover:opacity-90 active:scale-[0.98] text-[var(--btn-primary-text)] rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {busy === "enable" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Power className="w-3.5 h-3.5" />
              )}
              <span>{isZh ? "启用钥匙门" : "Enable key door"}</span>
            </button>
          </>
        )}
      </div>

      {/* One-click Tunnel Card */}
      <div className="p-6 bg-theme-card border border-theme-subtle rounded-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Rocket className="w-4 h-4 text-theme-primary" />
          <h4 className="font-bold text-sm text-theme-primary">
            {isZh ? "一键隧道（ngrok）" : "One-click tunnel (ngrok)"}
          </h4>
          {tunnel ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-theme-secondary">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  background:
                    tunnel.state === "up" ? "var(--success)" : "#9ca3af",
                }}
              />
              {tunnel.state === "up"
                ? isZh
                  ? "运行中"
                  : "Running"
                : tunnel.state === "starting"
                  ? isZh
                    ? "启动中"
                    : "Starting"
                  : isZh
                    ? "未开启"
                    : "Off"}
            </span>
          ) : null}
        </div>
        <p className="text-xs text-theme-secondary leading-relaxed">
          {isZh
            ? "Gemini 需要一条公网隧道才能连到本机。把你自己的 ngrok 令牌粘一次保存，之后点一下就能开隧道，连接网址会自动换成隧道地址；应用重启后隧道会自动恢复。"
            : "Gemini needs a public tunnel to reach this machine. Paste your own ngrok authtoken once, then start the tunnel with one click — the connection URL follows automatically, and the tunnel restores itself after an app restart."}
        </p>
        {tunnel && !tunnel.ngrokFound ? (
          <p className="text-xs text-theme-secondary leading-relaxed">
            {isZh
              ? "这台电脑上还没找到 ngrok：请先安装（winget install ngrok，或去 ngrok.com 下载），装好后重新打开本页。"
              : "ngrok was not found on this machine yet: install it first (winget install ngrok, or download it from ngrok.com), then reopen this page."}
          </p>
        ) : null}
        {tunnel?.publicUrl ? (
          <p className="text-xs text-theme-secondary leading-relaxed">
            {isZh ? "隧道地址：" : "Tunnel URL: "}
            <span className="font-mono text-theme-primary">
              {tunnel.publicUrl}
            </span>
            {tunnel.state === "up" && !tunnel.ours
              ? isZh
                ? "（不是本应用启动的）"
                : " (not started by this app)"
              : ""}
          </p>
        ) : null}
        {showTokenInput || !tunnel?.hasToken ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="ngrok authtoken"
              className="flex-1 min-w-64 px-3 py-2 bg-theme-base border border-theme-subtle rounded-xl text-xs font-mono text-theme-primary outline-none"
            />
            <button
              type="button"
              disabled={busy !== null}
              onClick={saveToken}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--btn-primary-bg)] hover:opacity-90 active:scale-[0.98] text-[var(--btn-primary-text)] rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {busy === "tunnel-token" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>{isZh ? "保存令牌" : "Save token"}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 flex-wrap">
            {tunnel?.state === "up" ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void toggleTunnel(false)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-theme-base border border-theme-subtle hover:opacity-90 active:scale-[0.98] text-theme-primary rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {busy === "tunnel-stop" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                <span>{isZh ? "关闭隧道" : "Stop tunnel"}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void toggleTunnel(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--btn-primary-bg)] hover:opacity-90 active:scale-[0.98] text-[var(--btn-primary-text)] rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {busy === "tunnel-start" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{isZh ? "开启隧道" : "Start tunnel"}</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setShowTokenInput(true)}
              className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-theme-base border border-theme-subtle hover:opacity-90 text-theme-secondary rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <span>{isZh ? "更换令牌" : "Change token"}</span>
            </button>
            <span className="text-xs text-theme-muted">
              {isZh
                ? "令牌已保存（只存在本机）"
                : "Token saved (stored only on this machine)"}
            </span>
          </div>
        )}
      </div>

      {/* Public Base URL Card */}
      <div className="p-6 bg-theme-card border border-theme-subtle rounded-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-theme-primary" />
          <h4 className="font-bold text-sm text-theme-primary">
            {isZh ? "对外地址" : "Public base URL"}
          </h4>
        </div>
        <p className="text-xs text-theme-secondary leading-relaxed">
          {isZh
            ? "连接网址默认用本机 Nexus 的对外地址拼。想让钥匙门单独用隧道地址（比如 ngrok），把隧道地址填在这里保存，连接网址就会改用它，钥匙部分不变。留空保存即恢复默认。"
            : "The connection URL is built from this machine's Nexus public address by default. To give the key door its own tunnel address (e.g. ngrok), enter it here and save — the URL will use it instead, with the key part unchanged. Save it empty to restore the default."}
        </p>
        <div className="flex items-center gap-2.5 flex-wrap">
          <input
            type="text"
            value={baseInput}
            onChange={(e) => setBaseInput(e.target.value)}
            placeholder="https://your-tunnel-host.example"
            className="flex-1 min-w-64 px-3 py-2 bg-theme-base border border-theme-subtle rounded-xl text-xs font-mono text-theme-primary outline-none"
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={saveBase}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--btn-primary-bg)] hover:opacity-90 active:scale-[0.98] text-[var(--btn-primary-text)] rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {busy === "base" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{isZh ? "保存" : "Save"}</span>
          </button>
        </div>
        {status?.baseUrlOverride ? (
          <p className="text-xs text-theme-secondary leading-relaxed">
            {isZh ? "当前生效：" : "Currently in effect: "}
            <span className="font-mono text-theme-primary">
              {status.baseUrlOverride}
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
};
