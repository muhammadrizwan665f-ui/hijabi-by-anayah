import { createServerFn } from "@tanstack/react-start";
import { requireAdminAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  activeAddonConfigs,
  listAddonsForAdmin,
  saveConfig,
  startPreview,
  startTrial,
  unlockWithCode,
} from "./addons.server";

const addonIdInput = (input: unknown) =>
  z.object({ addonId: z.string().trim().min(2).max(60) }).parse(input);

/** Admin: every add-on with its status (config only when usable). */
export const getAddonsAdmin = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async () => listAddonsForAdmin());

/** Starts a 2-minute test (repeatable). */
export const startAddonPreview = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator(addonIdInput)
  .handler(async ({ data }) => {
    await startPreview(data.addonId);
    return { ok: true };
  });

/** One click: starts the 48-hour free trial (once per add-on). */
export const startAddonTrial = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator(addonIdInput)
  .handler(async ({ data }) => {
    await startTrial(data.addonId);
    return { ok: true };
  });

/** Admin: unlock for good with a code issued by the developer. */
export const unlockAddon = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        addonId: z.string().trim().min(2).max(60),
        code: z.string().trim().min(6).max(40),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await unlockWithCode(data.addonId, data.code);
    return { ok: true };
  });

export const saveAddonConfig = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        addonId: z.string().trim().min(2).max(60),
        config: z.record(z.any()),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await saveConfig(data.addonId, data.config);
    return { ok: true };
  });

/** Public: settings of add-ons that are currently usable. Locked add-ons are never included. */
export const getActiveAddons = createServerFn({ method: "GET" }).handler(async () =>
  activeAddonConfigs(),
);
