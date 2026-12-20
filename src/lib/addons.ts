/**
 * Premium add-ons catalog (shared by the storefront and the admin panel).
 *
 * Add-ons are locked by default. The admin can run a 2-minute Test any number of
 * times, and start a 48-hour free trial once with one click; after that an
 * add-on is only available for 2-minute tests until the developer issues an
 * unlock code (see scripts/addon-code.mjs). The lock is enforced on the
 * server: configs of locked add-ons are never sent to the storefront.
 */

export const TRIAL_HOURS = 48;
/** A "Test" keeps an add-on live for this long, as many times as you like. */
export const PREVIEW_MINUTES = 2;

/** Developer WhatsApp number (digits with country code) used by the "Buy / get code" button. */
export const ADDON_PURCHASE_WHATSAPP = "";

export type AddonCategory = "Appearance" | "Sales";

export type AddonField =
  | { key: string; label: string; type: "text"; placeholder?: string; max?: number }
  | { key: string; label: string; type: "textarea"; placeholder?: string; max?: number }
  | { key: string; label: string; type: "number"; min?: number; max?: number }
  | { key: string; label: string; type: "date" }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[] };

export interface AddonDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  price: number;
  category: AddonCategory;
  fields: AddonField[];
  defaults: Record<string, string | number>;
}

export const FESTIVAL_PRESETS = {
  eid: { label: "Eid Mubarak", text: "Eid Mubarak! Special Eid collection is live", from: "#0F5132", to: "#2E8B57", fg: "#FFF3C4", icon: "🌙" },
  ramadan: { label: "Ramadan Kareem", text: "Ramadan Kareem — modest elegance for the holy month", from: "#3B1E54", to: "#6B3FA0", fg: "#FFE9A8", icon: "✨" },
  independence: { label: "14 August", text: "Happy Independence Day — Pakistan Zindabad!", from: "#01411C", to: "#0E7C3A", fg: "#FFFFFF", icon: "🇵🇰" },
  winter: { label: "Winter Sale", text: "Winter Sale is on — cosy shawls & pashmina at special prices", from: "#1E3A5F", to: "#3E6FA8", fg: "#FFFFFF", icon: "❄️" },
  blackfriday: { label: "Black Friday", text: "Black Friday Sale — biggest discounts of the year", from: "#111111", to: "#3A3A3A", fg: "#FFD166", icon: "🛍️" },
  newyear: { label: "New Year", text: "New Year, new look — fresh arrivals are here", from: "#7A1F3D", to: "#B5476B", fg: "#FFFFFF", icon: "🎉" },
} as const;

export type FestivalPresetId = keyof typeof FESTIVAL_PRESETS;

export const ADDONS: AddonDef[] = [
  {
    id: "festival-banner",
    name: "Festival Theme Banner",
    tagline: "Eid, Ramadan, Winter & Black Friday banner with countdown",
    description:
      "A beautiful seasonal strip at the very top of every page with a live countdown. Pick a festival look in one click and change the text any time.",
    price: 300,
    category: "Appearance",
    fields: [
      {
        key: "preset",
        label: "Festival look",
        type: "select",
        options: Object.entries(FESTIVAL_PRESETS).map(([value, p]) => ({ value, label: p.label })),
      },
      { key: "text", label: "Banner text (leave empty to use the default)", type: "text", max: 140 },
      { key: "endsAt", label: "Ends on (shows a countdown, hides itself after)", type: "date" },
      { key: "link", label: "Link when tapped (e.g. /shop)", type: "text", placeholder: "/shop", max: 200 },
    ],
    defaults: { preset: "eid", text: "", endsAt: "", link: "/shop" },
  },
  {
    id: "popup-offer",
    name: "Welcome Offer Popup",
    tagline: "A welcome popup that sends offer claims to your WhatsApp",
    description:
      "Shows a polished offer popup to new visitors after a few seconds, once per visit. The button opens WhatsApp with your message ready so you can follow up and close the sale.",
    price: 200,
    category: "Sales",
    fields: [
      { key: "title", label: "Popup title", type: "text", max: 80 },
      { key: "message", label: "Popup message", type: "textarea", max: 240 },
      { key: "buttonText", label: "Button text", type: "text", max: 40 },
      { key: "whatsappText", label: "Message that opens in WhatsApp", type: "textarea", max: 300 },
      { key: "delaySec", label: "Show after (seconds)", type: "number", min: 2, max: 60 },
    ],
    defaults: {
      title: "Welcome! A little gift for you",
      message: "Message us on WhatsApp now to claim your special first-order offer.",
      buttonText: "Claim on WhatsApp",
      whatsappText: "Assalam o Alaikum! I saw the welcome offer on your website and would like to claim it.",
      delaySec: 8,
    },
  },
  {
    id: "cart-whatsapp",
    name: "Send Cart on WhatsApp",
    tagline: "Customers send their full cart to you on WhatsApp in one tap",
    description:
      "Adds an \"Order on WhatsApp\" button to the cart page. It writes the items, colours, quantities and subtotal into a WhatsApp message to you — perfect for customers who prefer to order by chat.",
    price: 300,
    category: "Sales",
    fields: [
      { key: "buttonText", label: "Button text", type: "text", max: 40 },
      { key: "intro", label: "First line of the message", type: "text", max: 160 },
    ],
    defaults: {
      buttonText: "Order on WhatsApp",
      intro: "Assalam o Alaikum! I would like to order these items:",
    },
  },
];

export function getAddon(id: string): AddonDef | undefined {
  return ADDONS.find((a) => a.id === id);
}

export type AddonStatus = "locked" | "preview" | "trial" | "active";

export interface AddonState {
  id: string;
  status: AddonStatus;
  /** True once a free trial was used (so it can't be restarted) */
  trialUsed: boolean;
  trialEndsAt: string | null;
  /** End of the current 2-minute test, if one is running */
  previewEndsAt: string | null;
  purchasedAt: string | null;
  /** Only present while the add-on is usable */
  config: Record<string, string | number> | null;
}

export interface AddonsAdminData {
  siteId: string;
  /** False until the ADDON_SECRET variable is set on the server (unlock codes can't be verified without it) */
  unlockEnabled: boolean;
  states: AddonState[];
}
