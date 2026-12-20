#!/usr/bin/env node
/**
 * Creates an unlock code for a premium add-on (developer use only — keep ADDON_SECRET private).
 *
 * The customer sends you their Site ID (shown in Admin > Premium Add-ons) when they pay.
 * You generate the code here and send it back; they type it into the add-on card.
 *
 * One-time setup: set the same secret on the website as a Cloudflare secret named ADDON_SECRET
 *   npx wrangler secret put ADDON_SECRET
 * (use a long random value, and use the SAME value when running this script).
 *
 * Usage (bash):
 *   ADDON_SECRET="your-long-secret" node scripts/addon-code.mjs SITE-1A2B3C4D festival-banner
 *   ADDON_SECRET="your-long-secret" node scripts/addon-code.mjs SITE-1A2B3C4D all      # unlocks every add-on
 *
 * Usage (PowerShell):
 *   $env:ADDON_SECRET = "your-long-secret"
 *   node scripts/addon-code.mjs SITE-1A2B3C4D popup-offer
 *
 * Add-on ids: festival-banner, popup-offer, cart-whatsapp, scrolling-offer, scroll-progress,
 *   particles, order-confetti, exit-intent, cart-reminder, wa-greeting, trust-strip,
 *   social-dock, reviews-showcase, all
 *
 * Code format matches src/lib/addons.server.ts:
 *   first 12 hex chars of HMAC-SHA256(secret, "<siteId>|<addonId>"), grouped 4-4-4
 */
import { createHmac } from "node:crypto";

const secret = process.env.ADDON_SECRET ?? "";
const [siteId, addonId] = process.argv.slice(2);

if (secret.length < 8 || !siteId || !addonId) {
  console.error(
    "Usage: ADDON_SECRET=<secret, 8+ chars> node scripts/addon-code.mjs <SITE-ID> <addon-id|all>",
  );
  process.exit(1);
}

const hex = createHmac("sha256", secret)
  .update(`${siteId.trim()}|${addonId.trim()}`)
  .digest("hex")
  .slice(0, 12)
  .toUpperCase();

console.log(`${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`);
