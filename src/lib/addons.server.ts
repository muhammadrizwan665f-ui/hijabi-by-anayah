import { env } from "cloudflare:workers";
import { getDB } from "./cloudflare-db.server";
import {
  ADDONS,
  PREVIEW_MINUTES,
  TRIAL_HOURS,
  getAddon,
  type AddonDef,
  type AddonState,
  type AddonsAdminData,
} from "./addons";

interface LicenseRow {
  addon_id: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  purchased_at: string | null;
  preview_ends_at: string | null;
  config: string | null;
}

let tablesReady: Promise<void> | null = null;

/** Creates the add-on tables on first use so no manual migration is required. */
function ensureTables(): Promise<void> {
  if (!tablesReady) {
    const db = getDB();
    tablesReady = db
      .batch([
        db.prepare(
          `CREATE TABLE IF NOT EXISTS addon_licenses (
            addon_id TEXT PRIMARY KEY,
            trial_started_at TEXT,
            trial_ends_at TEXT,
            purchased_at TEXT,
            preview_ends_at TEXT,
            config TEXT NOT NULL DEFAULT '{}'
          )`,
        ),
        db.prepare(
          `CREATE TABLE IF NOT EXISTS addon_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          )`,
        ),
      ])
      .then(async () => {
        // Tables created before tests existed lack this column; ignore "duplicate column".
        try {
          await db.prepare("ALTER TABLE addon_licenses ADD COLUMN preview_ends_at TEXT").run();
        } catch {
          /* already there */
        }
      })
      .catch((err) => {
        tablesReady = null;
        throw err;
      });
  }
  return tablesReady;
}

function secret(): string | null {
  const s = (env as unknown as { ADDON_SECRET?: string }).ADDON_SECRET;
  return s && s.length >= 8 ? s : null;
}

export async function getSiteId(): Promise<string> {
  await ensureTables();
  const db = getDB();
  const read = () =>
    db.prepare("SELECT value FROM addon_meta WHERE key = 'site_id'").first<{ value: string }>();
  const existing = await read();
  if (existing?.value) return existing.value;
  const id = "SITE-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  await db
    .prepare("INSERT OR IGNORE INTO addon_meta (key, value) VALUES ('site_id', ?)")
    .bind(id)
    .run();
  return (await read())?.value ?? id;
}

/** Unlock code = first 12 hex chars of HMAC-SHA256(secret, "<siteId>|<addonId>"), grouped 4-4-4. */
async function computeCode(key: string, siteId: string, addonId: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(`${siteId}|${addonId}`));
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 12)
    .toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseConfig(raw: string | null): Record<string, string | number> {
  try {
    const v = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, string | number>) : {};
  } catch {
    return {};
  }
}

function toState(def: AddonDef, row: LicenseRow | undefined): AddonState {
  const purchased = !!row?.purchased_at;
  const trialActive = !!row?.trial_ends_at && Date.parse(row.trial_ends_at) > Date.now();
  const previewActive = !!row?.preview_ends_at && Date.parse(row.preview_ends_at) > Date.now();
  const status = purchased
    ? "active"
    : trialActive
      ? "trial"
      : previewActive
        ? "preview"
        : "locked";
  return {
    id: def.id,
    status,
    trialUsed: !!row?.trial_started_at,
    trialEndsAt: row?.trial_ends_at ?? null,
    previewEndsAt: row?.preview_ends_at ?? null,
    purchasedAt: row?.purchased_at ?? null,
    config: status === "locked" ? null : { ...def.defaults, ...parseConfig(row?.config ?? null) },
  };
}

async function readRows(): Promise<Map<string, LicenseRow>> {
  await ensureTables();
  const res = await getDB().prepare("SELECT * FROM addon_licenses").all<LicenseRow>();
  return new Map((res.results ?? []).map((r) => [r.addon_id, r]));
}

export async function listAddonsForAdmin(): Promise<AddonsAdminData> {
  const [rows, siteId] = await Promise.all([readRows(), getSiteId()]);
  return {
    siteId,
    unlockEnabled: secret() !== null,
    states: ADDONS.map((def) => toState(def, rows.get(def.id))),
  };
}

/** Public: configs of usable (trial or purchased) add-ons only. Never throws. */
export async function activeAddonConfigs(): Promise<Record<string, Record<string, string | number>>> {
  try {
    const rows = await readRows();
    const out: Record<string, Record<string, string | number>> = {};
    for (const def of ADDONS) {
      const s = toState(def, rows.get(def.id));
      if (!s.config) continue;
      // Timed access carries its end time so the storefront hides it exactly when it runs out.
      const until = s.status === "trial" ? s.trialEndsAt : s.status === "preview" ? s.previewEndsAt : null;
      out[def.id] = until ? { ...s.config, __until: until } : s.config;
    }
    return out;
  } catch {
    return {};
  }
}

export async function startTrial(addonId: string): Promise<void> {
  const def = getAddon(addonId);
  if (!def) throw new Error("Unknown add-on.");
  await ensureTables();
  const now = new Date();
  const ends = new Date(now.getTime() + TRIAL_HOURS * 3600_000);
  // Only succeeds while the trial was never used (a row may already exist from a 2-minute test).
  const res = await getDB()
    .prepare(
      `INSERT INTO addon_licenses (addon_id, trial_started_at, trial_ends_at, config)
       VALUES (?, ?, ?, '{}')
       ON CONFLICT(addon_id) DO UPDATE SET
         trial_started_at = excluded.trial_started_at,
         trial_ends_at = excluded.trial_ends_at
       WHERE addon_licenses.trial_started_at IS NULL`,
    )
    .bind(addonId, now.toISOString(), ends.toISOString())
    .run();
  const changes = (res.meta as { changes?: number } | undefined)?.changes;
  if (changes === 0) throw new Error("The free trial for this add-on was already used.");
}

/** Starts a 2-minute test. Can be repeated; no effect once the add-on is unlocked or on trial. */
export async function startPreview(addonId: string): Promise<void> {
  const def = getAddon(addonId);
  if (!def) throw new Error("Unknown add-on.");
  const rows = await readRows();
  const status = toState(def, rows.get(addonId)).status;
  if (status === "active" || status === "trial") return;
  const ends = new Date(Date.now() + PREVIEW_MINUTES * 60_000).toISOString();
  await getDB()
    .prepare(
      `INSERT INTO addon_licenses (addon_id, preview_ends_at, config)
       VALUES (?, ?, '{}')
       ON CONFLICT(addon_id) DO UPDATE SET preview_ends_at = excluded.preview_ends_at`,
    )
    .bind(addonId, ends)
    .run();
}

export async function unlockWithCode(addonId: string, rawCode: string): Promise<void> {
  const def = getAddon(addonId);
  if (!def) throw new Error("Unknown add-on.");
  const key = secret();
  if (!key) {
    throw new Error("Unlock codes are not enabled on this site yet. Please contact the developer.");
  }
  const siteId = await getSiteId();
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const format = (c: string) => c.replace(/-/g, "");
  const single = format(await computeCode(key, siteId, addonId));
  const bundle = format(await computeCode(key, siteId, "all"));
  const isBundle = safeEqual(code, bundle);
  if (!safeEqual(code, single) && !isBundle) {
    throw new Error("That unlock code is not valid for this add-on.");
  }
  const db = getDB();
  const now = new Date().toISOString();
  const targets = isBundle ? ADDONS.map((a) => a.id) : [addonId];
  await db.batch(
    targets.map((id) =>
      db
        .prepare(
          `INSERT INTO addon_licenses (addon_id, purchased_at, config)
           VALUES (?, ?, '{}')
           ON CONFLICT(addon_id) DO UPDATE SET purchased_at = excluded.purchased_at`,
        )
        .bind(id, now),
    ),
  );
}

export async function saveConfig(addonId: string, input: Record<string, unknown>): Promise<void> {
  const def = getAddon(addonId);
  if (!def) throw new Error("Unknown add-on.");
  const rows = await readRows();
  const state = toState(def, rows.get(addonId));
  if (state.status === "locked") throw new Error("Unlock this add-on first.");

  const clean: Record<string, string | number> = {};
  for (const f of def.fields) {
    const raw = input[f.key];
    if (f.type === "number") {
      const n = Number(raw);
      const base = Number.isFinite(n) ? n : Number(def.defaults[f.key] ?? 0);
      clean[f.key] = Math.min(f.max ?? 1e9, Math.max(f.min ?? 0, Math.round(base)));
    } else if (f.type === "select") {
      const v = String(raw ?? "");
      clean[f.key] = f.options.some((o) => o.value === v) ? v : String(def.defaults[f.key] ?? "");
    } else if (f.type === "date") {
      const v = String(raw ?? "");
      clean[f.key] = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
    } else {
      clean[f.key] = String(raw ?? "").trim().slice(0, f.max ?? 300);
    }
  }
  await getDB()
    .prepare("UPDATE addon_licenses SET config = ? WHERE addon_id = ?")
    .bind(JSON.stringify(clean), addonId)
    .run();
}
