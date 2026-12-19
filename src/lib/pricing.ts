import type { BulkRule, DeliveryOption, PaymentMethod, Product, Settings } from "./types";

export const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Kashmir",
];

export function formatPKR(value: number): string {
  return "Rs " + Math.round(value).toLocaleString("en-PK");
}

export function unitPrice(product: Product): number {
  return product.salePrice ?? product.price;
}

export function discountPct(product: Product): number {
  if (!product.salePrice || product.price <= 0) return 0;
  return Math.round(((product.price - product.salePrice) / product.price) * 100);
}

export function bulkDiscountFor(rules: BulkRule[], qty: number): BulkRule | null {
  return null;
}

export function lineTotal(product: Product, qty: number) {
  const base = unitPrice(product) * qty;
  const rule = bulkDiscountFor(product.bulkRules, qty);
  const bulk = rule ? (base * rule.discountPct) / 100 : 0;
  return { base, bulk, total: base - bulk, rule };
}

export function isKarachiCity(city?: string): boolean {
  return city?.toLowerCase().trim() === "karachi";
}

/** Delivery options the customer can pick for this city (Karachi vs everywhere else). */
export function deliveryOptionsFor(settings: Settings, city?: string): DeliveryOption[] {
  const karachi = isKarachiCity(city);
  return (settings.deliveryOptions ?? []).filter(
    (o) => o.enabled && (karachi ? o.area === "karachi" : o.area !== "karachi"),
  );
}

/** The option picked by id, or the first available one for that city. */
export function resolveDeliveryOption(
  settings: Settings,
  city?: string,
  id?: string,
): DeliveryOption | null {
  const list = deliveryOptionsFor(settings, city);
  return list.find((o) => o.id === id) ?? list[0] ?? null;
}

export function deliveryChargeText(o: DeliveryOption): string {
  return o.chargeLabel?.trim() ? `Rs. ${o.chargeLabel.trim()}` : formatPKR(o.charge);
}

export interface CartTotals {
  subtotal: number;
  bulkDiscount: number;
  couponDiscount: number;
  paymentDiscount: number;
  shipping: number;
  total: number;
  advanceDue: number;
  isUrgent?: boolean;
}

export function computeTotals(opts: {
  lines: { product: Product; qty: number }[];
  method: PaymentMethod | null;
  couponPct: number;
  settings: Settings;
  province?: string;
  city?: string;
  deliveryOptionId?: string;
}): CartTotals {
  let subtotal = 0;
  for (const l of opts.lines) {
    const t = lineTotal(l.product, l.qty);
    subtotal += t.base;
  }
  const goods = subtotal;
  const bulkDiscount = 0;
  const couponDiscount = 0;
  const paymentDiscount = 0;
  const isKarachi = isKarachiCity(opts.city);
  const option = resolveDeliveryOption(opts.settings, opts.city, opts.deliveryOptionId);
  const isUrgent = !!option?.urgent;

  // The delivery option the customer picks (editable in Admin → Settings) sets the charge.
  const rate = option ? option.charge : (opts.settings.shippingFlat ?? 350);
  const shipping = goods === 0 ? 0 : rate;

  const total = goods + shipping;
  // COD: only the option's advance is due now (0 for Karachi / Trax, e.g. 450 for Leopard).
  // Any other payment method pays the full total.
  const advanceDue =
    opts.method?.id === "cod"
      ? Math.min(option ? option.advance : (isKarachi ? 0 : shipping), total)
      : total;

  return { subtotal, bulkDiscount, couponDiscount, paymentDiscount, shipping, total, advanceDue, isUrgent };
}

export function countdown(target: string | null) {
  if (!target) return null;
  const diff = new Date(target).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return { d: 0, h: 0, m: 0, s: 0, done: true };
  return {
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff / 3600000) % 24),
    m: Math.floor((diff / 60000) % 60),
    s: Math.floor((diff / 1000) % 60),
    done: false,
  };
}
