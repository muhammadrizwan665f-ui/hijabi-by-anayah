import { useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  Check,
  Facebook,
  Instagram,
  MessageCircle,
  Music2,
  ShoppingBag,
  Star,
  X,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { useAddonConfig, waLink } from "./addons-layer";

const HOME_LIKE = ["/", "/shop", "/deals", "/about", "/blog", "/contact"];

function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function seen(key: string) {
  try {
    return !!sessionStorage.getItem(key);
  } catch {
    return false;
  }
}
function markSeen(key: string) {
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
}

/* ------------------------------ Scrolling offer bar ------------------------------ */

const BAR_STYLES: Record<string, { bg: string; fg: string }> = {
  gold: { bg: "linear-gradient(90deg,#C99A3A,#E8C766,#C99A3A)", fg: "#2A1F14" },
  dark: { bg: "#2A1F14", fg: "#E8C766" },
  green: { bg: "linear-gradient(90deg,#0F5132,#2E8B57)", fg: "#FFF3C4" },
  rose: { bg: "linear-gradient(90deg,#7A1F3D,#B5476B)", fg: "#FFFFFF" },
};
const BAR_SECONDS: Record<string, number> = { slow: 50, medium: 32, fast: 18 };

export function OfferBar() {
  const cfg = useAddonConfig("scrolling-offer");
  if (!cfg) return null;
  const style = BAR_STYLES[String(cfg.style)] ?? BAR_STYLES.dark!;
  const secs = BAR_SECONDS[String(cfg.speed)] ?? 32;
  const text = String(cfg.text ?? "").trim();
  if (!text) return null;
  return (
    <div
      className="group overflow-hidden py-1.5 text-[12px] font-semibold tracking-wide sm:text-sm"
      style={{ background: style.bg, color: style.fg }}
      aria-label={text}
    >
      <style>{`@keyframes addon-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
      <div
        className="flex w-max whitespace-nowrap group-hover:[animation-play-state:paused]"
        style={{ animation: `addon-marquee ${secs}s linear infinite` }}
        aria-hidden
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="px-8">
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- Scroll progress ------------------------------- */

function ScrollProgress({ color }: { color: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      const p = max > 0 ? Math.min(1, el.scrollTop / max) : 0;
      if (ref.current) ref.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] h-[3px]" aria-hidden>
      <div
        ref={ref}
        className="h-full origin-left"
        style={{ background: color, transform: "scaleX(0)" }}
      />
    </div>
  );
}

/* ------------------------------- Falling particles ------------------------------- */

interface Particle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  rot: number;
  vr: number;
  sway: number;
  c: string;
}

const CONFETTI_COLORS = ["#C99A3A", "#E8C766", "#C2185B", "#1F8A4C", "#3E6FA8", "#7A1F3D"];

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, effect: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  if (effect === "snow") {
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.shadowColor = "rgba(90,130,180,0.55)";
    ctx.shadowBlur = 4;
    ctx.fill();
  } else if (effect === "stars") {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    const R = p.r * 1.6;
    const r = R * 0.4;
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? R : r;
      const a = (Math.PI / 4) * i;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else if (effect === "petals") {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 1.5, p.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
  }
  ctx.restore();
}

function Particles({ effect, density }: { effect: string; density: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const colors =
      effect === "stars"
        ? ["#C99A3A", "#E8C766", "#F3D98B"]
        : effect === "petals"
          ? ["#F4A6B8", "#F7C1CE", "#E98AA3"]
          : effect === "confetti"
            ? CONFETTI_COLORS
            : ["#ffffff"];
    const make = (initial: boolean): Particle => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : -12,
      r: 2 + Math.random() * 3.5,
      vy: 0.5 + Math.random() * 1.1,
      vx: (Math.random() - 0.5) * 0.5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.06,
      sway: Math.random() * Math.PI * 2,
      c: colors[Math.floor(Math.random() * colors.length)]!,
    });
    const count = Math.min(80, Math.max(10, Math.round(density)));
    const ps = Array.from({ length: count }, () => make(true));
    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.y += p.vy;
        p.sway += 0.02;
        p.x += p.vx + Math.sin(p.sway) * 0.4;
        p.rot += p.vr;
        if (p.y > h + 14 || p.x < -20 || p.x > w + 20) Object.assign(p, make(false));
        drawParticle(ctx, p, effect);
      }
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [effect, density]);
  return <canvas ref={ref} className="pointer-events-none fixed left-0 top-0 z-[60]" aria-hidden />;
}

/* ------------------------------ Order confetti burst ------------------------------ */

function ConfettiBurst() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pieces = Array.from({ length: 140 }, () => ({
      x: w / 2,
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 16,
      vy: -Math.random() * 14 - 4,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4,
      s: 4 + Math.random() * 5,
      c: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]!,
    }));
    const start = performance.now();
    let raf = 0;
    const frame = (t: number) => {
      const age = t - start;
      ctx.clearRect(0, 0, w, h);
      for (const p of pieces) {
        p.vy += 0.32;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - age / 4200);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (age < 4200) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed left-0 top-0 z-[75]" aria-hidden />;
}

function OrderCelebration({ message }: { message: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const key = `addon-order-celebrated:${pathname}`;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (seen(key)) return;
    markSeen(key);
    setShow(true);
    if (message) toast.success(message, { duration: 6000 });
    const t = setTimeout(() => setShow(false), 4600);
    return () => clearTimeout(t);
  }, [key, message]);
  return show ? <ConfettiBurst /> : null;
}

/* ---------------------------------- Exit intent ---------------------------------- */

function ExitIntent({ cfg }: { cfg: Record<string, string | number> }) {
  const { settings } = useStore();
  const [open, setOpen] = useState(false);
  const KEY = "addon-exit-intent-seen";

  useEffect(() => {
    // Desktop only: touch devices have no "leaving with the mouse"
    try {
      if (window.matchMedia("(hover: none)").matches) return;
    } catch {
      return;
    }
    if (seen(KEY)) return;
    let armed = false;
    const arm = setTimeout(() => (armed = true), 5000);
    const onOut = (e: MouseEvent) => {
      if (armed && e.clientY <= 0 && !e.relatedTarget) setOpen(true);
    };
    document.addEventListener("mouseout", onOut);
    return () => {
      clearTimeout(arm);
      document.removeEventListener("mouseout", onOut);
    };
  }, []);

  function close() {
    setOpen(false);
    markSeen(KEY);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[2px]"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={String(cfg.title)}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#FAF8F5] text-center shadow-2xl"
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
        <div className="px-8 pb-8 pt-9">
          <h2 className="font-display text-2xl font-bold text-[#2A1F14]">{String(cfg.title)}</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6F665C]">{String(cfg.message)}</p>
          <a
            href={waLink(settings.whatsapp, String(cfg.whatsappText))}
            target="_blank"
            rel="noreferrer"
            onClick={close}
            className="mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-[#1F8A4C] text-sm font-bold uppercase tracking-wider text-white shadow-lg"
          >
            <MessageCircle className="size-5" />
            {String(cfg.buttonText)}
          </a>
          <button
            type="button"
            onClick={close}
            className="mt-3 text-xs font-medium text-[#6F665C] hover:underline"
          >
            No thanks
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Cart reminder bar ------------------------------- */

function CartReminder({ cfg }: { cfg: Record<string, string | number> }) {
  const { cart } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [hidden, setHidden] = useState(false);
  const count = cart.reduce((a, l) => a + l.qty, 0);
  if (hidden || count === 0 || !HOME_LIKE.includes(pathname)) return null;
  const text = String(cfg.text).replace("{n}", String(count));
  return (
    <div className="fixed bottom-4 left-3 right-24 z-40 lg:hidden">
      <div className="flex items-center gap-2 rounded-full border border-[#E6DCCB] bg-[#FAF8F5]/95 py-1.5 pl-4 pr-1.5 shadow-lg backdrop-blur">
        <ShoppingBag className="size-4 shrink-0 text-[#8B5E1A]" />
        <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#2A1F14]">{text}</p>
        <a
          href="/cart"
          className="shrink-0 rounded-full bg-gradient-to-r from-[#8B5E1A] to-[#B5832B] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-white"
        >
          {String(cfg.buttonText)}
        </a>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => setHidden(true)}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-[#6F665C]"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ WhatsApp greeting ------------------------------ */

function WhatsAppGreeting({ cfg }: { cfg: Record<string, string | number> }) {
  const { settings } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const KEY = "addon-wa-greeting-seen";
  const allowed = HOME_LIKE.includes(pathname);
  const delay = Math.max(2, Number(cfg.delaySec) || 6);

  useEffect(() => {
    if (!allowed || seen(KEY)) return;
    const t = setTimeout(() => setOpen(true), delay * 1000);
    return () => clearTimeout(t);
  }, [allowed, delay]);

  if (!allowed || !open) return null;
  const dismiss = () => {
    setOpen(false);
    markSeen(KEY);
  };
  return (
    <div className="fixed bottom-24 right-5 z-40 max-w-[15rem]">
      <div className="relative rounded-2xl rounded-br-sm border border-[#E6DCCB] bg-white p-3 pr-8 shadow-xl">
        <a
          href={waLink(settings.whatsapp, String(cfg.whatsappText))}
          target="_blank"
          rel="noreferrer"
          onClick={dismiss}
          className="text-sm font-medium leading-snug text-[#2A1F14]"
        >
          {String(cfg.text)}
        </a>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={dismiss}
          className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full text-[#6F665C] hover:bg-black/5"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

/* --------------------------------- Social dock --------------------------------- */

function SocialDock({ cfg }: { cfg: Record<string, string | number> }) {
  const { settings } = useStore();
  const s = settings.socials;
  const items = [
    { key: "instagram", label: "Instagram", Icon: Instagram, url: String(cfg.instagram || s.instagram || "") },
    { key: "facebook", label: "Facebook", Icon: Facebook, url: String(cfg.facebook || s.facebook || "") },
    { key: "tiktok", label: "TikTok", Icon: Music2, url: String(cfg.tiktok || s.tiktok || "") },
    { key: "youtube", label: "YouTube", Icon: Youtube, url: String(cfg.youtube || s.youtube || "") },
  ].filter((i) => /^https?:\/\//i.test(i.url));
  if (items.length === 0) return null;
  return (
    <div className="fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 flex-col overflow-hidden rounded-r-2xl border border-l-0 border-[#E6DCCB] bg-[#FAF8F5]/95 shadow-lg backdrop-blur md:flex">
      {items.map(({ key, label, Icon, url }) => (
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={label}
          className="flex size-11 items-center justify-center text-[#8B5E1A] transition-colors hover:bg-[#8B5E1A] hover:text-white"
        >
          <Icon className="size-5" />
        </a>
      ))}
    </div>
  );
}

/* ---------------------------- Trust strip & reviews ---------------------------- */

export function TrustStrip() {
  const cfg = useAddonConfig("trust-strip");
  if (!cfg) return null;
  const items = ["item1", "item2", "item3", "item4"]
    .map((k) => String(cfg[k] ?? "").trim())
    .filter(Boolean);
  if (items.length === 0) return null;
  return (
    <section className="mt-16 border-y border-[#E6DCCB] bg-[#FAF8F5]">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-7 md:grid-cols-4">
        {items.map((t) => (
          <li key={t} className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#8B5E1A]/10 text-[#8B5E1A]">
              <Check className="size-5" />
            </span>
            <span className="text-[13px] font-semibold leading-snug text-[#2A1F14]">{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReviewsShowcase() {
  const cfg = useAddonConfig("reviews-showcase");
  const { products } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const reviews = useMemo(
    () =>
      products
        .flatMap((p) => (p.reviews ?? []).map((r) => ({ ...r, product: p.name })))
        .filter((r) => r.rating >= 4 && (r.body ?? "").trim().length > 15)
        .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
        .slice(0, 8),
    [products],
  );
  if (!cfg || pathname !== "/" || reviews.length < 2) return null;
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4">
      <h2 className="font-display text-2xl font-bold text-[#2A1F14] sm:text-3xl">
        {String(cfg.title)}
      </h2>
      <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2">
        {reviews.map((r) => (
          <figure
            key={r.id}
            className="w-[78%] shrink-0 snap-start rounded-2xl border border-[#E6DCCB] bg-white p-5 shadow-sm sm:w-[22rem]"
          >
            <div className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`size-4 ${i < r.rating ? "fill-[#C99A3A] text-[#C99A3A]" : "text-[#D8CFC0]"}`}
                />
              ))}
            </div>
            <blockquote className="mt-3 line-clamp-5 text-sm leading-relaxed text-[#4A3F34]">
              “{r.body}”
            </blockquote>
            <figcaption className="mt-4 text-xs text-[#6F665C]">
              <span className="font-semibold text-[#2A1F14]">{r.name}</span>
              {r.city ? ` · ${r.city}` : ""}
              <br />
              on {r.product}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------- Mount points --------------------------------- */

/** Content shown just above the footer. */
export function AddonsAboveFooter() {
  return (
    <>
      <ReviewsShowcase />
      <TrustStrip />
    </>
  );
}

/** Floating / full-screen effects. Each piece renders nothing while its add-on is locked. */
export function AddonsOverlay() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const progress = useAddonConfig("scroll-progress");
  const particles = useAddonConfig("particles");
  const celebrate = useAddonConfig("order-confetti");
  const exit = useAddonConfig("exit-intent");
  const reminder = useAddonConfig("cart-reminder");
  const greeting = useAddonConfig("wa-greeting");
  const dock = useAddonConfig("social-dock");
  const onCheckout = pathname.startsWith("/checkout");

  return (
    <>
      {progress ? <ScrollProgress color={String(progress.color)} /> : null}
      {particles ? (
        <Particles effect={String(particles.effect)} density={Number(particles.density) || 30} />
      ) : null}
      {celebrate && pathname.startsWith("/order/") ? (
        <OrderCelebration message={String(celebrate.message ?? "")} />
      ) : null}
      {exit && !onCheckout && !pathname.startsWith("/cart") ? <ExitIntent cfg={exit} /> : null}
      {reminder ? <CartReminder cfg={reminder} /> : null}
      {greeting ? <WhatsAppGreeting cfg={greeting} /> : null}
      {dock ? <SocialDock cfg={dock} /> : null}
    </>
  );
}
