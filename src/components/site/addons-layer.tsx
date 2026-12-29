import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, X } from "lucide-react";
import { getActiveAddons } from "@/lib/addons.functions";
import { FESTIVAL_PRESETS, type FestivalPresetId } from "@/lib/addons";
import { formatPKR } from "@/lib/pricing";
import { useStore } from "@/lib/store";

type Config = Record<string, string | number>;

/** Config of a premium add-on, or null while it is locked / not loaded. Never throws. */
function readAddonCache(): { initialData?: unknown; initialDataUpdatedAt?: number } {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem("anayah-addons-v1");
    if (!raw) return {};
    const { t, data } = JSON.parse(raw) as { t: number; data: unknown };
    if (!t || Date.now() - t > 30 * 60_000) return {};
    return { initialData: data, initialDataUpdatedAt: t };
  } catch {
    return {};
  }
}

export function useAddonConfig(id: string): Config | null {
  const { data } = useQuery({
    queryKey: ["active-addons"],
    queryFn: async () => {
      const fresh = await getActiveAddons();
      try {
        localStorage.setItem("anayah-addons-v1", JSON.stringify({ t: Date.now(), data: fresh }));
      } catch {
        /* ignore */
      }
      return fresh;
    },
    // Reuse a recent answer across page loads instead of asking the server every time.
    ...readAddonCache(),
    // Polling every 30s used up the free Workers request quota; expiry is handled by the __until timer.
    staleTime: 120_000,
    refetchInterval: 600_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const cfg = (data as Record<string, Config> | undefined)?.[id] ?? null;
  const until = cfg?.__until ? Date.parse(String(cfg.__until)) : null;
  const [, rerender] = useState(0);

  // Timed access (2-minute test / 48-hour trial): switch off right when it ends
  useEffect(() => {
    if (!until) return;
    const ms = until - Date.now();
    if (ms <= 0) return;
    const t = setTimeout(() => rerender((n) => n + 1), Math.min(ms + 200, 2_000_000_000));
    return () => clearTimeout(t);
  }, [until]);

  if (until && until <= Date.now()) return null;
  return cfg;
}

export function waLink(number: string, text: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/* ---------------------------------- Festival banner ---------------------------------- */

function remaining(endsAt: string): number | null {
  if (!endsAt) return null;
  const t = new Date(`${endsAt}T23:59:59`).getTime();
  return Number.isNaN(t) ? null : t - Date.now();
}

export function FestivalBanner() {
  const cfg = useAddonConfig("festival-banner");
  const [, tick] = useState(0);
  const endsAt = String(cfg?.endsAt ?? "");

  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (!cfg) return null;
  const left = remaining(endsAt);
  if (left !== null && left <= 0) return null;

  const preset = FESTIVAL_PRESETS[(cfg.preset as FestivalPresetId) in FESTIVAL_PRESETS ? (cfg.preset as FestivalPresetId) : "eid"];
  const text = String(cfg.text ?? "").trim() || preset.text;
  const link = String(cfg.link ?? "").trim();

  let countdown: string | null = null;
  if (left !== null) {
    const d = Math.floor(left / 86400000);
    const h = Math.floor((left / 3600000) % 24);
    const m = Math.floor((left / 60000) % 60);
    const s = Math.floor((left / 1000) % 60);
    countdown = `${d > 0 ? `${d}d ` : ""}${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  }

  const body = (
    <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-[12px] font-semibold tracking-wide sm:text-sm">
      <span aria-hidden>{preset.icon}</span>
      <span>{text}</span>
      {countdown ? (
        <span className="ml-1 shrink-0 rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] tabular-nums sm:text-xs">
          Ends in {countdown}
        </span>
      ) : null}
    </div>
  );
  const style = {
    background: `linear-gradient(90deg, ${preset.from}, ${preset.to})`,
    color: preset.fg,
  };
  return link.startsWith("/") ? (
    <a href={link} style={style} className="block">
      {body}
    </a>
  ) : (
    <div style={style}>{body}</div>
  );
}

/* ------------------------------------ Offer popup ------------------------------------ */

const POPUP_KEY = "addon-offer-popup-seen";

export function PopupOffer() {
  const cfg = useAddonConfig("popup-offer");
  const { settings } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const delay = Number(cfg?.delaySec ?? 8);
  const blocked = pathname.startsWith("/checkout") || pathname.startsWith("/admin");

  useEffect(() => {
    if (!cfg || blocked) return;
    try {
      if (sessionStorage.getItem(POPUP_KEY)) return;
    } catch {
      /* storage unavailable: still show once per page load */
    }
    const t = setTimeout(() => setOpen(true), Math.max(2, delay) * 1000);
    return () => clearTimeout(t);
  }, [!!cfg, blocked, delay]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    try {
      sessionStorage.setItem(POPUP_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!cfg || !open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[2px]"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={String(cfg.title)}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-[#FAF8F5] text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-2 bg-gradient-to-r from-[#8B5E1A] via-[#C99A3A] to-[#8B5E1A]" />
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-full text-[#6F665C] hover:bg-black/5"
        >
          <X className="size-5" />
        </button>
        <div className="px-6 pb-7 pt-8">
          <h2 className="font-display text-2xl font-bold leading-tight text-[#2A1F14]">
            {String(cfg.title)}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6F665C]">{String(cfg.message)}</p>
          <a
            href={waLink(settings.whatsapp, String(cfg.whatsappText))}
            target="_blank"
            rel="noreferrer"
            onClick={close}
            className="mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-[#1F8A4C] text-sm font-bold uppercase tracking-wider text-white shadow-lg active:scale-[0.98]"
          >
            <MessageCircle className="size-5" />
            {String(cfg.buttonText)}
          </a>
          <button
            type="button"
            onClick={close}
            className="mt-3 text-xs font-medium text-[#6F665C] underline-offset-2 hover:underline"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Cart → WhatsApp --------------------------------- */

export function CartWhatsAppButton({
  lines,
  subtotal,
}: {
  lines: { name: string; colorName?: string | undefined; qty: number; total: number }[];
  subtotal: number;
}) {
  const cfg = useAddonConfig("cart-whatsapp");
  const { settings } = useStore();
  if (!cfg || lines.length === 0) return null;

  const items = lines
    .map(
      (l, i) =>
        `${i + 1}. ${l.name}${l.colorName ? ` (${l.colorName})` : ""} × ${l.qty} — ${formatPKR(l.total)}`,
    )
    .join("\n");
  const text = `${String(cfg.intro)}\n\n${items}\n\nSubtotal: ${formatPKR(subtotal)}\n(Delivery charges extra)`;

  return (
    <a
      href={waLink(settings.whatsapp, text)}
      target="_blank"
      rel="noreferrer"
      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1F8A4C] bg-[#1F8A4C]/5 text-sm font-bold text-[#1F8A4C] transition-colors hover:bg-[#1F8A4C]/10"
    >
      <MessageCircle className="size-5" />
      {String(cfg.buttonText)}
    </a>
  );
}
