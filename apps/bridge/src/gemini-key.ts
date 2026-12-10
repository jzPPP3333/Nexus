import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { OAuthStore } from "./oauth.js";

/**
 * Gemini key door (open edition).
 *
 * Google Gemini's Developer Mode registers a Custom MCP App by URL only: it
 * cannot attach a custom Authorization header. Following the pattern used by
 * small Gemini gateways, the bridge therefore exposes one dedicated route,
 *   POST/GET/DELETE /mcp/gemini/<urlKey>
 * where <urlKey> is a 43-character random secret generated locally. A request
 * carrying the current key is rewritten to /mcp and authenticated with a
 * dedicated OAuth access token that lives only inside the bridge's OAuth
 * store, so every downstream check (auth validation, scopes, sessions) runs
 * exactly as it does for any other OAuth client. The URL key itself is never
 * a credential anywhere else, and rotating it also rotates the backing token.
 *
 * The door is disabled by default. It can be enabled from the local desktop
 * management endpoints, or at boot with NEXUS_GEMINI_KEY_ENABLED=1. Setting
 * NEXUS_GEMINI_KEY pins a specific URL key (headless setups and tests).
 */

export const GEMINI_DOOR_SCOPES =
  "nexus:read nexus:write nexus:project nexus:git";

const DOOR_CLIENT_ID = "nexus-gemini-key-door";
const ONE_YEAR_MS = 365 * 24 * 3600 * 1000;
const URL_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

interface GeminiKeyState {
  version: 1;
  enabled: boolean;
  urlKey: string | null;
  accessToken: string | null;
  createdAt: number | null;
  rotatedAt: number | null;
  baseUrlOverride: string | null;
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

function generateUrlKey(): string {
  // 32 random bytes -> 43 base64url characters, no padding.
  return crypto.randomBytes(32).toString("base64url");
}

function generateAccessToken(): string {
  // OAuthStore.validateAccessToken only accepts tokens with the mcp_oa_
  // prefix, so the door's backing token uses the standard token format.
  return "mcp_oa_" + crypto.randomBytes(32).toString("base64url");
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf-8");
  const bb = Buffer.from(b, "utf-8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export class GeminiKeyStore {
  private state: GeminiKeyState;
  private readonly storageFilePath: string;

  constructor(
    private readonly oauthStore: OAuthStore,
    customStoragePath?: string
  ) {
    this.storageFilePath =
      customStoragePath ||
      path.join(getDefaultDataDir(), "data", "gemini-key.json");
    this.state = {
      version: 1,
      enabled: false,
      urlKey: null,
      accessToken: null,
      createdAt: null,
      rotatedAt: null,
      baseUrlOverride: null,
    };
    this.loadFromDisk();

    const envKey = (process.env.NEXUS_GEMINI_KEY || "").trim();
    if (envKey && URL_KEY_PATTERN.test(envKey)) {
      if (!this.state.enabled || this.state.urlKey !== envKey) {
        this.enableInternal(envKey);
      }
    } else if (
      process.env.NEXUS_GEMINI_KEY_ENABLED === "1" &&
      !this.state.enabled
    ) {
      this.enableInternal(null);
    }

    // Self-heal: a backing token minted by an early door build may not
    // satisfy the OAuth store's access-token format. Replace it, keeping
    // the current URL key, so the door survives the upgrade untouched.
    if (
      this.state.enabled &&
      this.state.accessToken &&
      !this.state.accessToken.startsWith("mcp_oa_")
    ) {
      this.enableInternal(this.state.urlKey);
    }

    // Re-register the backing token if OAuth storage was reset or expired.
    if (this.state.enabled && this.state.accessToken) {
      const check = this.oauthStore.validateAccessToken(this.state.accessToken);
      if (!check.valid) {
        this.oauthStore.registerDirectAccessToken({
          accessToken: this.state.accessToken,
          clientId: DOOR_CLIENT_ID,
          scope: GEMINI_DOOR_SCOPES,
          expiresAt: Date.now() + ONE_YEAR_MS,
        });
      }
    }
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.storageFilePath)) {
        const raw = fs.readFileSync(this.storageFilePath, "utf-8");
        const parsed = JSON.parse(raw) as Partial<GeminiKeyState>;
        if (parsed && parsed.version === 1) {
          this.state = {
            version: 1,
            enabled: Boolean(parsed.enabled),
            urlKey: parsed.urlKey ?? null,
            accessToken: parsed.accessToken ?? null,
            createdAt: parsed.createdAt ?? null,
            rotatedAt: parsed.rotatedAt ?? null,
            baseUrlOverride: parsed.baseUrlOverride ?? null,
          };
        }
      }
    } catch (err: any) {
      console.warn(
        `[GeminiKeyStore] Error loading storage from disk: ${err.message}`
      );
    }
  }

  private saveToDisk(): void {
    const dir = path.dirname(this.storageFilePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.storageFilePath}.tmp_${process.pid}_${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), {
      encoding: "utf-8",
      mode: 0o600,
    });
    fs.renameSync(tmpPath, this.storageFilePath);
  }

  private enableInternal(urlKey: string | null): void {
    if (this.state.accessToken) {
      this.oauthStore.revokeDirectAccessToken(this.state.accessToken);
    }
    const accessToken = generateAccessToken();
    this.oauthStore.registerDirectAccessToken({
      accessToken,
      clientId: DOOR_CLIENT_ID,
      scope: GEMINI_DOOR_SCOPES,
      expiresAt: Date.now() + ONE_YEAR_MS,
    });
    const now = Date.now();
    this.state = {
      version: 1,
      enabled: true,
      urlKey: urlKey || generateUrlKey(),
      accessToken,
      createdAt: this.state.createdAt ?? now,
      rotatedAt: now,
      baseUrlOverride: this.state.baseUrlOverride,
    };
    this.saveToDisk();
  }

  /** Enable the door (generating a fresh key) and return the URL key. */
  public enable(): string {
    this.enableInternal(null);
    return this.state.urlKey as string;
  }

  /** Rotate the URL key and the backing access token; returns the new key. */
  public rotate(): string {
    this.enableInternal(null);
    return this.state.urlKey as string;
  }

  /** Disable the door and revoke the backing access token. */
  public disable(): void {
    if (this.state.accessToken) {
      this.oauthStore.revokeDirectAccessToken(this.state.accessToken);
    }
    this.state = {
      version: 1,
      enabled: false,
      urlKey: null,
      accessToken: null,
      createdAt: this.state.createdAt,
      rotatedAt: Date.now(),
      baseUrlOverride: this.state.baseUrlOverride,
    };
    this.saveToDisk();
  }

  public isEnabled(): boolean {
    return this.state.enabled;
  }

  public currentUrlKey(): string | null {
    return this.state.enabled ? this.state.urlKey : null;
  }

  /** The door-specific public base URL override, if one is set. */
  public baseUrlOverride(): string | null {
    return this.state.baseUrlOverride;
  }

  /**
   * Set or clear the door's public base URL override. When set, the door
   * URL is built from it instead of the bridge's own public base, so the
   * door can wear a tunnel address of its own. Empty value clears it.
   */
  public setBaseUrlOverride(value: string | null): string | null {
    const cleaned = (value || "").trim().replace(/\/+$/, "");
    this.state.baseUrlOverride = cleaned ? cleaned : null;
    this.saveToDisk();
    return this.state.baseUrlOverride;
  }

  /** The backing OAuth access token for a validated door request. */
  public accessToken(): string | null {
    return this.state.enabled ? this.state.accessToken : null;
  }

  /** Constant-time check of a candidate URL key. */
  public validateKey(candidate: string): boolean {
    if (!this.state.enabled || !this.state.urlKey) return false;
    if (!URL_KEY_PATTERN.test(candidate)) return false;
    return timingSafeStringEqual(candidate, this.state.urlKey);
  }
}
