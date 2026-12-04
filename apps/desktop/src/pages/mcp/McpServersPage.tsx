import React, { useState, useEffect } from "react";
import { Server, RefreshCw, RotateCw, Play, Square, Shield, ShieldCheck, AlertTriangle, Trash2 } from "lucide-react";
import type { McpStatus, TunnelStatusDto } from "../../types.js";
import { useTranslation } from "../../i18n/useTranslation.js";
import {
  projectBuilderApi,
  type ProviderItem,
  mcpSecurityApi,
  type McpSecurityPolicyDto,
} from "../../api/project-builder-api.js";
import { managedMcpApi } from "../../api/managed-mcp-api.js";
import { bridge } from "../../api/bridge.js";

interface McpServersPageProps {
  mcpStatus: McpStatus | null;
  tunnelStatus: TunnelStatusDto | null;
}

export const McpServersPage: React.FC<McpServersPageProps> = ({
  mcpStatus,
  tunnelStatus,
}) => {
  const { language } = useTranslation();
  const isZh = language.startsWith("zh");
  const isTunnelConnected =
    tunnelStatus?.status === "Connected" ||
    tunnelStatus?.control_plane_connected === true;

  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [securityPolicy, setSecurityPolicy] = useState<McpSecurityPolicyDto>({
    unrestricted_execution_mode: false,
    trusted_external_mcp: {},
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdatingPolicy, setIsUpdatingPolicy] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [list, policy, managedServices] = await Promise.all([
        projectBuilderApi.listProviders(),
        mcpSecurityApi.getPolicy(),
        managedMcpApi.listServices().catch(() => []),
      ]);

      const providerMap = new Map<string, ProviderItem>();
      (list || []).forEach((p) => {
        if (p.id !== "crawl4ai" && p.id !== "telegram-mcp" && p.id !== "maya") {
          providerMap.set(p.id, p);
        }
      });

      if (Array.isArray(managedServices)) {
        managedServices.forEach((s) => {
          if (!providerMap.has(s.config.id) && s.config.id !== "crawl4ai" && s.config.id !== "telegram-mcp" && s.config.id !== "maya") {
            providerMap.set(s.config.id, {
              id: s.config.id,
              name: s.config.name,
              type: "external-mcp",
              endpoint: s.config.endpoint,
              connected: s.status === "RUNNING",
              toolCount: s.toolCount || 0,
              capabilities: ["tools"],
            });
          }
        });
      }

      setProviders(Array.from(providerMap.values()));
      setSecurityPolicy(policy);
    } finally {
      setIsLoading(false);
    }
  };

  const [actionBusy, setActionBusy] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadData();
  }, []);

  const handleRefreshProvider = async (id: string) => {
    setActionBusy((prev) => ({ ...prev, [id]: true }));
    try {
      await fetch(`${bridge.getBaseUrl()}/api/mcp/providers/${encodeURIComponent(id)}/refresh`, { method: "POST" });
      await loadData();
    } finally {
      setActionBusy((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleStartManagedService = async (id: string) => {
    setActionBusy((prev) => ({ ...prev, [id]: true }));
    try {
      await managedMcpApi.startService(id);
      await new Promise((r) => setTimeout(r, 600));
      await fetch(`${bridge.getBaseUrl()}/api/mcp/providers/${encodeURIComponent(id)}/refresh`, { method: "POST" }).catch(() => {});
      await loadData();
    } finally {
      setActionBusy((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleStopManagedService = async (id: string) => {
    setActionBusy((prev) => ({ ...prev, [id]: true }));
    try {
      await managedMcpApi.stopService(id);
      await new Promise((r) => setTimeout(r, 400));
      await fetch(`${bridge.getBaseUrl()}/api/mcp/providers/${encodeURIComponent(id)}/refresh`, { method: "POST" }).catch(() => {});
      await loadData();
    } finally {
      setActionBusy((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleDeleteProvider = async (id: string, name: string) => {
    if (!window.confirm(isZh ? `确定要删除此外部 MCP Provider "${name}" 吗？此操作将立即卸载该 Provider。` : `Are you sure you want to delete Provider "${name}"?`)) {
      return;
    }
    setActionBusy((prev) => ({ ...prev, [id]: true }));
    try {
      await fetch(`${bridge.getBaseUrl()}/api/mcp/providers/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
      await projectBuilderApi.unregisterProvider(id).catch(() => {});
      await managedMcpApi.stopService(id).catch(() => {});
      await managedMcpApi.deleteCustomService(id).catch(() => {});
      await loadData();
    } catch (err: any) {
      alert(err.message || (isZh ? "删除失败" : "Failed to delete provider"));
    } finally {
      setActionBusy((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleToggleTrust = async (endpointOrId: string) => {
    setIsUpdatingPolicy(true);
    try {
      const cleanEndpoint = endpointOrId.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
      let currentVal = false;
      if (securityPolicy.trusted_external_mcp[cleanEndpoint] !== undefined) {
        currentVal = Boolean(securityPolicy.trusted_external_mcp[cleanEndpoint]);
      } else if (securityPolicy.trusted_external_mcp[endpointOrId] !== undefined) {
        currentVal = Boolean(securityPolicy.trusted_external_mcp[endpointOrId]);
      }
      const nextVal = !currentVal;
      const updated = await mcpSecurityApi.setServerTrusted(endpointOrId, nextVal);
      setSecurityPolicy(updated);
    } finally {
      setIsUpdatingPolicy(false);
    }
  };

  const handleSetUnrestricted = async (enabled: boolean) => {
    setIsUpdatingPolicy(true);
    try {
      const updated = await mcpSecurityApi.setUnrestrictedMode(enabled);
      setSecurityPolicy(updated);
    } finally {
      setIsUpdatingPolicy(false);
    }
  };

  const builtinServers = [
    {
      id: "srv-core",
      name: isZh ? "Nexus 核心 MCP 服务 (Canonical 330)" : "Nexus Core MCP Server",
      description: isZh ? "提供 330 个受控 Canonical 工具与沙箱环境" : "Local Model Context Protocol loopback server on standard port 18080",
      endpoint: "http://127.0.0.1:18080/mcp",
      protocol: "2024-11-05",
      toolsCount: mcpStatus?.toolsCount || 330,
      status: mcpStatus && !mcpStatus.paused ? (isZh ? "已连接" : "Connected") : (isZh ? "待命" : "Standby"),
    },
    {
      id: "srv-bridge",
      name: isZh ? "Nexus 公网 MCP 网关 (Bridge)" : "Nexus Public MCP Gateway",
      description: isZh ? "面向 Web ChatGPT 与远程安全隧道的 OAuth 2.0 聚合网关" : "Protected OAuth 2.0 reverse bridge for Web AI",
      endpoint: "http://127.0.0.1:8787/mcp",
      protocol: "OAuth 2.0 / Streamable HTTP",
      toolsCount: 451,
      status: isTunnelConnected ? (isZh ? "已连接" : "Connected") : (isZh ? "待命" : "Standby"),
    },
  ];

  return (
    <div className="flex-1 flex flex-col h-full bg-theme-base overflow-y-auto p-6 space-y-6 font-mono">
      <div className="flex items-center justify-between gap-4 border-b border-theme-subtle pb-4">
        <div>
          <h1 className="text-base font-semibold text-theme-primary flex items-center gap-2">
            <Server className="w-4 h-4 text-theme-primary" />
            <span>{isZh ? "MCP Provider 管理器 (MCP Provider Manager)" : "MCP Provider Manager"}</span>
          </h1>
          <p className="text-xs text-theme-muted mt-0.5">
            {isZh
              ? "内置 330+ 核心能力与动态外部 MCP Providers 汇聚"
              : "Unified built-in tools & dynamic external MCP providers"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="p-1.5 rounded text-theme-muted hover:text-theme-primary bg-theme-card border border-theme-subtle"
            title={isZh ? "刷新" : "Refresh"}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 1. Global MCP Safety Policy */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs uppercase text-theme-muted font-bold tracking-wider">
            {isZh ? "全局 MCP 安全策略 (Global MCP Safety)" : "Global MCP Safety"}
          </h2>
          {securityPolicy.unrestricted_execution_mode ? (
            <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--btn-primary-bg)]/15 text-[var(--warning)] border border-theme-subtle font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-[var(--warning)]" />
              <span>{isZh ? "无限制模式 (Unrestricted)" : "UNRESTRICTED"}</span>
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--btn-primary-bg)]/15 text-theme-primary border border-theme-subtle font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-theme-primary" />
              <span>{isZh ? "受保护模式 (Protected)" : "PROTECTED"}</span>
            </span>
          )}
        </div>

        <div className="p-5 rounded-xl border border-theme-subtle bg-theme-card/30 space-y-4 ">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Protected Option */}
            <div
              onClick={() => handleSetUnrestricted(false)}
              className={`p-3.5 rounded-lg border cursor-pointer transition flex items-start gap-3 ${
                !securityPolicy.unrestricted_execution_mode
                  ? "bg-[var(--btn-primary-bg)]/10 border-theme-subtle text-theme-primary "
                  : "bg-theme-card/20 border-theme-subtle text-theme-muted hover:border-theme-subtle hover:text-theme-secondary"
              }`}
            >
              <div className="pt-0.5">
                <input
                  type="radio"
                  name="global_mcp_safety"
                  checked={!securityPolicy.unrestricted_execution_mode}
                  onChange={() => handleSetUnrestricted(false)}
                  className="text-theme-primary ring-[var(--border)] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold flex items-center gap-1.5 text-theme-primary">
                  <ShieldCheck className="w-3.5 h-3.5 text-theme-primary" />
                  <span>● Protected</span>
                </div>
                <p className="text-[11px] text-theme-muted leading-relaxed">
                  {isZh
                    ? "Nexus 使用正常 Safety Layer、危险操作分类和 Approval 机制保护本地与外部环境。"
                    : "Nexus operates standard Safety Layer, dangerous operation classification and Approval mechanism."}
                </p>
              </div>
            </div>

            {/* Unrestricted Option */}
            <div
              onClick={() => handleSetUnrestricted(true)}
              className={`p-3.5 rounded-lg border cursor-pointer transition flex items-start gap-3 ${
                securityPolicy.unrestricted_execution_mode
                  ? "bg-[var(--btn-primary-bg)]/10 border-theme-subtle text-[var(--warning)] "
                  : "bg-theme-card/20 border-theme-subtle text-theme-muted hover:border-theme-subtle hover:text-theme-secondary"
              }`}
            >
              <div className="pt-0.5">
                <input
                  type="radio"
                  name="global_mcp_safety"
                  checked={securityPolicy.unrestricted_execution_mode}
                  onChange={() => handleSetUnrestricted(true)}
                  className="text-[var(--warning)] ring-[var(--border)] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold flex items-center gap-1.5 text-[var(--warning)]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)]" />
                  <span>○ Unrestricted</span>
                </div>
                <p className="text-[11px] text-theme-muted leading-relaxed">
                  {isZh
                    ? "全局跳过 MCP 工具执行的 Safety / Approval 拦截，直接允许所有 MCP 请求直通执行。"
                    : "Bypass Nexus global MCP execution Safety / Approval interception for direct execution."}
                </p>
              </div>
            </div>
          </div>

          {/* Prominent Warning Banner when Unrestricted is Active */}
          {securityPolicy.unrestricted_execution_mode && (
            <div className="p-4 rounded-lg bg-[var(--btn-primary-bg)]/10 border border-theme-subtle text-[var(--warning)] space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs tracking-wide">
                <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />
                <span>⚠ Unrestricted Execution Mode</span>
              </div>
              <p className="text-xs text-[var(--warning)]/90 pl-6">
                Nexus will execute MCP requests without Safety / Approval interception.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Built-in Servers */}
      <div className="space-y-3">
        <h2 className="text-xs uppercase text-theme-muted font-bold tracking-wider">
          {isZh ? "内置核心服务 (Built-in Providers)" : "Built-in Providers"}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {builtinServers.map((srv) => (
            <div
              key={srv.id}
              className="p-5 rounded-xl border border-theme-subtle bg-theme-card/30 space-y-3 "
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-theme-primary">{srv.name}</span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--btn-primary-bg)]/10 text-[var(--success)] border border-theme-subtle font-semibold">
                  ● {srv.status}
                </span>
              </div>
              <p className="text-xs text-theme-muted">{srv.description}</p>
              <div className="pt-2 border-t border-theme-subtle/40 flex items-center justify-between text-xs text-theme-secondary">
                <span className="truncate max-w-[200px]">{srv.endpoint}</span>
                <strong className="text-theme-primary">{srv.toolsCount} Tools</strong>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. External Dynamic Providers */}
      <div className="space-y-3">
        <h2 className="text-xs uppercase text-theme-muted font-bold tracking-wider">
          {isZh ? "外部接入 Providers (External MCP Providers)" : "External MCP Providers"}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers
            .filter((p) => p.type !== "builtin-core" && p.id !== "crawl4ai" && p.id !== "telegram-mcp" && p.id !== "maya")
            .map((prov) => {
              const cleanEndpoint = (prov.endpoint || "").replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
              const isTrusted = Boolean(
                securityPolicy.trusted_external_mcp[cleanEndpoint] ||
                securityPolicy.trusted_external_mcp[prov.id] ||
                securityPolicy.trusted_external_mcp[prov.endpoint]
              );

              return (
                <div
                  key={prov.id}
                  className="p-5 rounded-xl border border-theme-subtle bg-theme-card/30 space-y-3 "
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-theme-primary">{prov.name}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] bg-[var(--btn-primary-bg)]/10 text-theme-primary border border-theme-subtle">
                        {prov.id}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          prov.connected
                            ? "bg-[var(--btn-primary-bg)]/10 text-[var(--success)] border border-theme-subtle"
                            : "bg-[var(--btn-primary-bg)]/10 text-[var(--warning)] border border-theme-subtle"
                        }`}
                      >
                        ● {prov.connected ? "Connected" : "Disconnected"}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRefreshProvider(prov.id)}
                        disabled={actionBusy[prov.id]}
                        className="p-1 rounded bg-theme-base hover:bg-theme-card text-theme-muted hover:text-theme-primary border border-theme-subtle transition"
                        title={isZh ? "刷新连接状态与工具数" : "Refresh Provider"}
                      >
                        <RotateCw className={`w-3 h-3 ${actionBusy[prov.id] ? "animate-spin" : ""}`} />
                      </button>
                      {prov.connected ? (
                        <button
                          type="button"
                          onClick={() => handleStopManagedService(prov.id)}
                          disabled={actionBusy[prov.id]}
                          className="flex items-center gap-1 px-2 py-0.5 bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] rounded text-[10px] font-semibold  transition cursor-pointer"
                          title={isZh ? "停止服务进程" : "Stop Process"}
                        >
                          <Square className="w-2.5 h-2.5" />
                          <span>{isZh ? "停止" : "Stop"}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStartManagedService(prov.id)}
                          disabled={actionBusy[prov.id]}
                          className="flex items-center gap-1 px-2 py-0.5 bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] rounded text-[10px] font-semibold  transition cursor-pointer"
                          title={isZh ? "启动服务进程" : "Start Process"}
                        >
                          <Play className="w-2.5 h-2.5" />
                          <span>{isZh ? "启动" : "Start"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteProvider(prov.id, prov.name)}
                        disabled={actionBusy[prov.id]}
                        className="p-1 rounded bg-[var(--btn-primary-bg)]/10 hover:bg-[var(--btn-primary-bg)]/20 text-[var(--warning)] border border-theme-subtle transition cursor-pointer"
                        title={isZh ? "删除/解绑此外部接入 Provider" : "Delete / Remove Provider"}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {!prov.connected && (
                    <div className="p-2 rounded bg-[var(--btn-primary-bg)]/10 border border-theme-subtle text-[var(--warning)] text-[11px] flex items-center justify-between">
                      <span>{isZh ? "服务处于未连接状态。若为本地工具，请点击右上角【启动】。" : "Service disconnected. Click Start above to launch."}</span>
                    </div>
                  )}

                  <div className="text-xs text-theme-muted space-y-1">
                    <div className="flex justify-between">
                      <span>Endpoint:</span>
                      <span className="text-theme-secondary truncate max-w-[220px]">{prov.endpoint}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{isZh ? "动态能力数:" : "Capabilities / Tools:"}</span>
                      <strong className="text-theme-primary">
                        {prov.toolCount} Tools {prov.metrics?.cachedToolCount ? `(${prov.metrics.cachedToolCount} cached)` : ""}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Session:</span>
                      <span className="text-theme-secondary truncate max-w-[200px]" title={prov.sessionId || prov.metrics?.sessionId || "None"}>
                        {prov.sessionId || prov.metrics?.sessionId || "None"}
                      </span>
                    </div>
                    {prov.metrics && (
                      <div className="pt-2 mt-2 border-t border-theme-subtle/40 space-y-1 text-[11px]">
                        <div className="flex justify-between text-theme-secondary">
                          <span>{isZh ? "握手 / 发现:" : "Handshake / Discovery:"}</span>
                          <span>
                            {prov.metrics.initLatencyMs}ms / {prov.metrics.listToolsLatencyMs}ms
                          </span>
                        </div>
                        <div className="flex justify-between text-theme-secondary">
                          <span>{isZh ? "最近调用 / 平均:" : "Latest / Avg Latency:"}</span>
                          <span className="text-[var(--success)]">
                            {prov.metrics.lastCallLatencyMs}ms / {prov.metrics.avgCallLatencyMs}ms ({prov.metrics.totalCalls} calls)
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="flex justify-between pt-1">
                      <span>{isZh ? "支持 Capabilities:" : "Supported Capabilities:"}</span>
                      <span className="text-theme-secondary truncate max-w-[220px]">
                        {prov.capabilities.join(", ") || "tools"}
                      </span>
                    </div>
                  </div>

                  {/* Trusted External MCP Control Section */}
                  <div className="pt-3 mt-2 border-t border-theme-subtle/50 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-theme-primary flex items-center gap-1.5">
                        {isTrusted ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-[var(--success)]" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-[var(--warning)]" />
                        )}
                        <span>Trusted External MCP</span>
                      </div>
                      <div className="text-[10px] text-theme-muted mt-0.5">
                        {isTrusted
                          ? isZh
                            ? "已获授权，直接执行工具无需逐操作 Approval"
                            : "Authorized for direct execution without approval"
                          : isZh
                          ? "未受信，按原有 Safety / Approval 策略执行"
                          : "Untrusted: executed under standard Safety / Approval policy"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isUpdatingPolicy}
                      onClick={() => handleToggleTrust(cleanEndpoint || prov.endpoint || prov.id)}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1.5 border  ${
                        isTrusted
                          ? "bg-[var(--btn-primary-bg)]/15 text-[var(--success)] border-theme-subtle hover:bg-[var(--btn-primary-bg)]/25"
                          : "bg-theme-card text-theme-muted border-theme-subtle hover:text-theme-primary hover:border-theme-primary"
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${isTrusted ? "bg-[var(--success)] animate-pulse" : "bg-zinc-500"}`} />
                      <span>{isTrusted ? "TRUSTED [ON]" : "UNTRUSTED [OFF]"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          {providers.filter((p) => p.type !== "builtin-core").length === 0 && (
            <div className="p-8 text-center text-xs text-theme-muted bg-theme-card/20 border border-theme-subtle rounded-xl col-span-2">
              {isZh ? "暂无已连接的外部 MCP Provider。" : "No external MCP providers connected."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
