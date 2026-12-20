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

export type AddonCategory = "Appearance" | "Sales" | "Trust & Social";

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
  // ---------------------------------- Appearance ----------------------------------
  {
    id: "scrolling-offer",
    name: "Scrolling Offer Bar",
    tagline: "A moving offer ticker at the top of every page",
    description:
      "A smooth scrolling strip for your latest offers, delivery news or announcements. Choose a colour style and speed; it pauses when a visitor hovers over it.",
    price: 200,
    category: "Appearance",
    fields: [
      { key: "text", label: "Offer text", type: "text", max: 160 },
      {
        key: "style",
        label: "Colour style",
        type: "select",
        options: [
          { value: "gold", label: "Gold" },
          { value: "dark", label: "Dark & gold" },
          { value: "green", label: "Green" },
          { value: "rose", label: "Rose" },
        ],
      },
      {
        key: "speed",
        label: "Speed",
        type: "select",
        options: [
          { value: "slow", label: "Slow" },
          { value: "medium", label: "Medium" },
          { value: "fast", label: "Fast" },
        ],
      },
    ],
    defaults: {
      text: "Free gift packaging on every order  ✦  Cash on Delivery available  ✦  New arrivals every week",
      style: "dark",
      speed: "medium",
    },
  },
  {
    id: "scroll-progress",
    name: "Scroll Progress Bar",
    tagline: "A thin coloured line shows how far visitors have scrolled",
    description:
      "A slim, elegant progress line at the very top of the page that fills as visitors scroll. Small touch, premium feel.",
    price: 200,
    category: "Appearance",
    fields: [
      {
        key: "color",
        label: "Line colour",
        type: "select",
        options: [
          { value: "#C99A3A", label: "Gold" },
          { value: "#8B5E1A", label: "Bronze" },
          { value: "#1F8A4C", label: "Green" },
          { value: "#C2185B", label: "Pink" },
          { value: "#2A1F14", label: "Dark" },
        ],
      },
    ],
    defaults: { color: "#C99A3A" },
  },
  {
    id: "particles",
    name: "Festive Particle Effects",
    tagline: "Falling snow, stars, petals or confetti across the store",
    description:
      "A gentle animation falling over the whole store — perfect for winter, Eid or celebrations. It never blocks taps or clicks and switches off for visitors who prefer reduced motion.",
    price: 300,
    category: "Appearance",
    fields: [
      {
        key: "effect",
        label: "Effect",
        type: "select",
        options: [
          { value: "snow", label: "Snow" },
          { value: "stars", label: "Golden stars" },
          { value: "petals", label: "Rose petals" },
          { value: "confetti", label: "Confetti" },
        ],
      },
      { key: "density", label: "Amount (10 – 80)", type: "number", min: 10, max: 80 },
    ],
    defaults: { effect: "stars", density: 30 },
  },
  {
    id: "order-confetti",
    name: "Order Celebration",
    tagline: "Confetti and a thank-you message when an order is placed",
    description:
      "After a customer places an order, the confirmation page bursts into confetti with a warm thank-you message. A memorable moment that makes customers come back.",
    price: 200,
    category: "Appearance",
    fields: [
      { key: "message", label: "Thank-you message", type: "text", max: 120 },
    ],
    defaults: { message: "Thank you! Your order has been placed 🎉" },
  },
  // ------------------------------------ Sales -------------------------------------
  {
    id: "exit-intent",
    name: "Exit-Intent Offer",
    tagline: "Catch visitors on computers just before they leave",
    description:
      "When a desktop visitor moves the mouse to leave the page, a last-chance offer appears with a button that opens WhatsApp. Shown once per visit, never on checkout.",
    price: 300,
    category: "Sales",
    fields: [
      { key: "title", label: "Title", type: "text", max: 80 },
      { key: "message", label: "Message", type: "textarea", max: 240 },
      { key: "buttonText", label: "Button text", type: "text", max: 40 },
      { key: "whatsappText", label: "Message that opens in WhatsApp", type: "textarea", max: 300 },
    ],
    defaults: {
      title: "Wait! Before you go…",
      message: "Message us on WhatsApp and we will help you pick the perfect piece.",
      buttonText: "Chat on WhatsApp",
      whatsappText: "Assalam o Alaikum! I need help choosing a product from your website.",
    },
  },
  {
    id: "cart-reminder",
    name: "Cart Reminder Bar",
    tagline: "Reminds customers about items waiting in their cart",
    description:
      "While browsing, a small floating bar tells customers how many items are in their cart with a one-tap Checkout button. Helps recover orders that were about to be forgotten. Shown on phones.",
    price: 300,
    category: "Sales",
    fields: [
      { key: "text", label: "Text (use {n} for the number of items)", type: "text", max: 80 },
      { key: "buttonText", label: "Button text", type: "text", max: 24 },
    ],
    defaults: { text: "{n} item(s) waiting in your cart", buttonText: "Checkout" },
  },
  {
    id: "wa-greeting",
    name: "WhatsApp Greeting Bubble",
    tagline: "A friendly chat bubble next to the WhatsApp button",
    description:
      "A small greeting pops up beside your WhatsApp button after a few seconds (\"Need help choosing?\") and opens a chat when tapped. Many shoppers just need an invitation to message you.",
    price: 200,
    category: "Sales",
    fields: [
      { key: "text", label: "Greeting", type: "text", max: 90 },
      { key: "whatsappText", label: "Message that opens in WhatsApp", type: "text", max: 200 },
      { key: "delaySec", label: "Show after (seconds)", type: "number", min: 2, max: 60 },
    ],
    defaults: {
      text: "Need help choosing? Chat with us 👋",
      whatsappText: "Assalam o Alaikum! I need help with an order.",
      delaySec: 6,
    },
  },
  // --------------------------------- Trust & Social --------------------------------
  {
    id: "trust-strip",
    name: "Trust Badges Strip",
    tagline: "Four reassurance points shown above the footer",
    description:
      "A clean strip with four short promises such as quality, cash on delivery and support. Edit the wording to match exactly what your store offers.",
    price: 200,
    category: "Trust & Social",
    fields: [
      { key: "item1", label: "Point 1", type: "text", max: 40 },
      { key: "item2", label: "Point 2", type: "text", max: 40 },
      { key: "item3", label: "Point 3", type: "text", max: 40 },
      { key: "item4", label: "Point 4", type: "text", max: 40 },
    ],
    defaults: {
      item1: "Premium Quality Fabrics",
      item2: "Cash on Delivery",
      item3: "Delivery All Over Pakistan",
      item4: "WhatsApp Support",
    },
  },
  {
    id: "social-dock",
    name: "Floating Social Dock",
    tagline: "Quick Instagram, Facebook, TikTok and YouTube buttons",
    description:
      "A neat side dock with your social media buttons, visible on computers and tablets. Leave a link empty to use the one saved in Settings, or to hide that button.",
    price: 200,
    category: "Trust & Social",
    fields: [
      { key: "instagram", label: "Instagram link", type: "text", placeholder: "https://instagram.com/...", max: 200 },
      { key: "facebook", label: "Facebook link", type: "text", placeholder: "https://facebook.com/...", max: 200 },
      { key: "tiktok", label: "TikTok link", type: "text", placeholder: "https://tiktok.com/@...", max: 200 },
      { key: "youtube", label: "YouTube link", type: "text", placeholder: "https://youtube.com/...", max: 200 },
    ],
    defaults: { instagram: "", facebook: "", tiktok: "", youtube: "" },
  },
  {
    id: "reviews-showcase",
    name: "Customer Reviews Showcase",
    tagline: "A swipeable wall of your best reviews on the home page",
    description:
      "Automatically picks your best 4–5 star reviews from all products and shows them in a swipeable strip on the home page. Real customer words are your strongest advertising.",
    price: 300,
    category: "Trust & Social",
    fields: [{ key: "title", label: "Section title", type: "text", max: 60 }],
    defaults: { title: "What our customers say" },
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
