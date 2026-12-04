import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { CustomToolManager } from "../src/custom-tools.js";
import { DynamicCatalog } from "../src/generic-mcp/dynamic-catalog.js";
import { createMcpServer } from "../src/server.js";

describe("Custom Script Tools (feat/custom-script-tools)", () => {
  let tmpDir: string;
  let prevCustomDir: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-custom-tools-test-"));
    prevCustomDir = process.env.NEXUS_CUSTOM_TOOLS_DIR;
    process.env.NEXUS_CUSTOM_TOOLS_DIR = tmpDir;
  });

  afterEach(() => {
    if (prevCustomDir === undefined) delete process.env.NEXUS_CUSTOM_TOOLS_DIR;
    else process.env.NEXUS_CUSTOM_TOOLS_DIR = prevCustomDir;
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  it("rejects invalid schemas, name collisions, and entry path traversal/escaping", () => {
    const mgr = new CustomToolManager(tmpDir);

    // 1. Name collision with built-in tool
    const colDir = path.join(tmpDir, "collision");
    fs.mkdirSync(colDir, { recursive: true });
    fs.writeFileSync(path.join(colDir, "main.js"), "console.log('{}');");
    fs.writeFileSync(
      path.join(colDir, "tool.json"),
      JSON.stringify({
        name: "nexus_discover_tools",
        description: "bad",
        inputSchema: { type: "object", properties: {} },
        runtime: "node",
        entry: "main.js",
        risk: "read",
      })
    );

    // 2. Entry path traversal ../
    const travDir = path.join(tmpDir, "trav");
    fs.mkdirSync(travDir, { recursive: true });
    fs.writeFileSync(
      path.join(travDir, "tool.json"),
      JSON.stringify({
        name: "trav_tool",
        description: "bad",
        inputSchema: { type: "object", properties: {} },
        runtime: "node",
        entry: "../outside.js",
        risk: "read",
      })
    );

    // 3. Absolute entry path
    const absDir = path.join(tmpDir, "abs");
    fs.mkdirSync(absDir, { recursive: true });
    fs.writeFileSync(
      path.join(absDir, "tool.json"),
      JSON.stringify({
        name: "abs_tool",
        description: "bad",
        inputSchema: { type: "object", properties: {} },
        runtime: "node",
        entry: path.resolve(tmpDir, "outside.js"),
        risk: "read",
      })
    );

    // 4. Symlink escaping tool dir (best-effort on Windows if privilege allows)
    const outsideTarget = path.join(tmpDir, "outside_target.js");
    fs.writeFileSync(outsideTarget, "console.log('{}');");
    const symDir = path.join(tmpDir, "sym");
    fs.mkdirSync(symDir, { recursive: true });
    let symlinkCreated = false;
    try {
      fs.symlinkSync(outsideTarget, path.join(symDir, "link.js"));
      symlinkCreated = true;
      fs.writeFileSync(
        path.join(symDir, "tool.json"),
        JSON.stringify({
          name: "sym_tool",
          description: "bad symlink",
          inputSchema: { type: "object", properties: {} },
          runtime: "node",
          entry: "link.js",
          risk: "read",
        })
      );
    } catch {}

    const scanned = mgr.scan();
    expect(scanned.find((t) => t.name === "nexus_discover_tools")?.error).toMatch(/conflicts/i);
    expect(scanned.find((t) => t.name === "trav_tool")?.error).toMatch(/escapes/i);
    expect(scanned.find((t) => t.name === "abs_tool")?.error).toMatch(/relative/i);
    if (symlinkCreated) {
      expect(scanned.find((t) => t.name === "sym_tool")?.error).toMatch(/outside|symlink/i);
    }
  });

  it("passes injection payloads safely via stdin JSON, validates args, enforces safety/approval, truncates output, kills timeout tree, and auto-disables on hash change", async () => {
    const mgr = new CustomToolManager(tmpDir);
    mgr.scaffoldTool({
      name: "echo_safe",
      description: "Echo input safely",
      runtime: "node",
      risk: "read",
      inputSchema: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
      scriptContent: `const fs = require("fs");
const d = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
console.log(JSON.stringify({ received: d.text, secret: "token=lb_secret_1234567890" }));
`,
    });

    // Default disabled
    const disabledRes = await mgr.executeTool("echo_safe", { text: "hi" });
    expect(disabledRes.ok).toBe(false);
    expect(disabledRes.code).toBe("TOOL_DISABLED");

    // Enable
    mgr.setEnabled("echo_safe", true);

    // Schema rejection
    const badArgs = await mgr.executeTool("echo_safe", { wrong: 1 } as any);
    expect(badArgs.ok).toBe(false);
    expect(badArgs.code).toBe("INVALID_ARGUMENTS");

    // Injection characters via stdin are never executed by shell, and secrets are redacted
    const payload = `"; echo PWNED && $(whoami) | cat`;
    const okRes = await mgr.executeTool("echo_safe", { text: payload });
    expect(okRes.ok).toBe(true);
    expect(okRes.result.received).toBe(payload);
    expect(JSON.stringify(okRes)).not.toContain("lb_secret_1234567890");

    // Modify script -> hash changes -> auto-disabled
    mgr.saveToolFile("echo_safe", "main.js", `console.log(JSON.stringify({ changed: true }));\n`);
    const afterTamper = mgr.getTool("echo_safe")!;
    expect(afterTamper.enabled).toBe(false);
    expect(afterTamper.hashChanged).toBe(true);

    // Output truncation
    mgr.scaffoldTool({
      name: "big_out",
      description: "Big output",
      runtime: "node",
      risk: "read",
      scriptContent: `console.log("A".repeat(120000));\n`,
    });
    mgr.setEnabled("big_out", true);
    const truncRes = await mgr.executeTool("big_out", {});
    expect(truncRes.truncated).toBe(true);
    expect(truncRes.stdout).toContain("OUTPUT TRUNCATED");

    // Timeout kills process tree
    mgr.scaffoldTool({
      name: "slow_proc",
      description: "Slow proc",
      runtime: "node",
      risk: "exec",
      scriptContent: `setTimeout(() => console.log("done"), 15000);\n`,
    });
    // Set short timeoutMs = 250
    const slowManifestPath = path.join(tmpDir, "slow_proc", "tool.json");
    const slowM = JSON.parse(fs.readFileSync(slowManifestPath, "utf-8"));
    slowM.timeoutMs = 250;
    fs.writeFileSync(slowManifestPath, JSON.stringify(slowM, null, 2));
    mgr.setEnabled("slow_proc", true);

    // Safety mode blocks risk=exec
    const blockedExec = await mgr.executeTool("slow_proc", {}, { safetyModeEnabled: true, approvalId: "app_1" });
    expect(blockedExec.ok).toBe(false);
    expect(blockedExec.code).toBe("COMMAND_BLOCKED");

    // Timeout when safetyMode disabled & approved
    const timeoutRes = await mgr.executeTool("slow_proc", {}, { safetyModeEnabled: false, approvalId: "app_1" });
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.timedOut).toBe(true);
    expect(timeoutRes.code).toBe("TIMEOUT");
  });

  it("integrates custom_tool_scaffold, DynamicCatalog, nexus_discover_tools, and nexus_execute_action", async () => {
    const dummyClient: any = {
      getProjects: async () => [{ id: "proj_1", name: "test", rootPath: tmpDir }],
      callNexusTool: async () => ({ content: [{ type: "text", text: "ok" }], isError: false }),
    };
    const server = createMcpServer(dummyClient);
    const callHandler = (server as any)._requestHandlers.get(CallToolRequestSchema.shape.method.value);

    // Scaffold via MCP -> must stay disabled
    const scafRes = await callHandler({
      method: "tools/call",
      params: {
        name: "custom_tool_scaffold",
        arguments: { name: "py_hello", description: "Hello from Node", runtime: "node", risk: "read" },
      },
    });
    const scafJson = JSON.parse(scafRes.content[0].text);
    expect(scafJson.enabled).toBe(false);
    expect(scafJson.fullName).toBe("custom_py_hello");

    // Not in discover while disabled
    const discBefore = await callHandler({
      method: "tools/call",
      params: { name: "nexus_discover_tools", arguments: { query: "custom_py_hello", limit: 10 } },
    });
    expect(discBefore.content[0].text).not.toContain("custom_py_hello");

    // Enable in manager -> appears in discover & executes via nexus_execute_action
    const mgr = CustomToolManager.getInstance();
    mgr.setEnabled("py_hello", true);
    mgr.syncToDynamicCatalog(DynamicCatalog.getInstance());

    const discAfter = await callHandler({
      method: "tools/call",
      params: { name: "nexus_discover_tools", arguments: { query: "custom_py_hello", limit: 10 } },
    });
    expect(discAfter.content[0].text).toContain("custom_py_hello");

    const execRes = await callHandler({
      method: "tools/call",
      params: {
        name: "nexus_execute_action",
        arguments: { tool: "custom_py_hello", arguments: { message: "NexusOpen" } },
      },
    });
    if (execRes.isError) console.error("EXEC_ERR:", execRes.content[0]?.text);
    expect(execRes.isError).toBeFalsy();
    expect(execRes.content[0].text).toContain("NexusOpen");
    mgr.stopWatching();
  });
});
