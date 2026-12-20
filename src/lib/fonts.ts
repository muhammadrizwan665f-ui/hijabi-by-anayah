import type { FontId } from "./types";

/**
 * Only the default pair (Playfair Display + Inter) is loaded with the page.
 * Every other font pair is fetched on demand, when the admin selects it
 * (or when the saved site font uses it), so visitors never download 17 families.
 */
const FONT_QUERY: Partial<Record<FontId, string>> = {
  "font-sans-modern": "family=Montserrat:wght@400;700&family=Inter:wght@400;500;600",
  "font-display-chic": "family=Cormorant+Garamond:ital,wght@0,400;0,700;1,400&family=Jost:wght@400;500",
  "font-elegant-script": "family=Pinyon+Script&family=Lora:ital,wght@0,400;1,400",
  "font-minimalist-clean": "family=Figtree:wght@400;700&family=Manrope:wght@400;700",
  "font-luxury-serif": "family=Cinzel:wght@400;700&family=Outfit:wght@400;700",
  "font-professional-mono": "family=JetBrains+Mono:wght@400;700&family=Inter:wght@400;500;600",
  "font-organic-soft": "family=Quicksand:wght@400;700&family=Nunito:wght@400;700",
  "font-vintage-type": "family=Courier+Prime:ital,wght@0,400;1,400&family=Lora:ital,wght@0,400;1,400",
  "font-contemporary-bold": "family=Space+Grotesk:wght@400;700&family=Syne:wght@400;800",
};

export const DEFAULT_FONT_CSS_URL =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap";

const loaded = new Set<string>();

export function loadFont(id: string | undefined) {
  if (typeof document === "undefined" || !id) return;
  const q = FONT_QUERY[id as FontId];
  if (!q || loaded.has(id)) return;
  loaded.add(id);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${q}&display=swap`;
  document.head.appendChild(link);
}
