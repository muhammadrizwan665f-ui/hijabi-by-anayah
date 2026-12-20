import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Copy, FlaskConical, KeyRound, Loader2, Lock, MessageCircle, Sparkles, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ADDONS,
  ADDON_PURCHASE_WHATSAPP,
  PREVIEW_MINUTES,
  TRIAL_HOURS,
  type AddonCategory,
  type AddonDef,
  type AddonState,
  type AddonsAdminData,
} from "@/lib/addons";
import {
  getAddonsAdmin,
  saveAddonConfig,
  startAddonPreview,
  startAddonTrial,
  unlockAddon,
} from "@/lib/addons.functions";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/addons")({
  component: AdminAddons,
});

const CATEGORIES: { id: AddonCategory; title: string; blurb: string }[] = [
  { id: "Appearance", title: "Appearance", blurb: "Make the store look more beautiful." },
  { id: "Sales", title: "Sales & Marketing", blurb: "Tools that bring in more orders." },
  { id: "Trust & Social", title: "Trust & Social", blurb: "Build confidence and grow your following." },
];

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : "Something went wrong. Please try again.";
}

function testLeft(iso: string | null, now: number) {
  const s = Math.max(0, Math.ceil((Date.parse(iso ?? "") - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function timeLeft(iso: string | null, now: number) {
  if (!iso) return "";
  const ms = Math.max(0, Date.parse(iso) - now);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms / 60000) % 60);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${m}m left`;
}

function AdminAddons() {
  const qc = useQueryClient();
  const [data, setData] = useState<AddonsAdminData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setData(await getAddonsAdmin());
      setError(null);
      void qc.invalidateQueries({ queryKey: ["active-addons"] });
    } catch (e) {
      setError(errMsg(e));
    }
  }, [qc]);

  useEffect(() => {
    void load();
  }, [load]);

  const timed = data?.states.some((s) => s.status === "preview" || s.status === "trial") ?? false;
  const testRunning = data?.states.some((s) => s.status === "preview") ?? false;

  // Tick every second while a 2-minute test runs (countdown), otherwise every 30 s
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), testRunning ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [testRunning]);

  // When a test or trial runs out, refresh so the card shows the locked state
  const lastReload = useRef(0);
  useEffect(() => {
    if (!timed || !data) return;
    const over = data.states.some((s) => {
      const end = s.status === "preview" ? s.previewEndsAt : s.status === "trial" ? s.trialEndsAt : null;
      return end !== null && Date.parse(end) <= now;
    });
    if (over && now - lastReload.current > 5000) {
      lastReload.current = now;
      void load();
    }
  }, [now, timed, data, load]);

  async function copySiteId() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.siteId);
      toast.success("Site ID copied");
    } catch {
      toast.error("Could not copy — select the ID and copy it manually");
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <Sparkles className="size-6 text-primary" />
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Premium Add-ons</h1>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Extra features for your store. Tap Test to see an add-on live for {PREVIEW_MINUTES} minutes,
        or unlock it free for {TRIAL_HOURS} hours (once). After that you can still test it for
        {PREVIEW_MINUTES} minutes at a time, or buy it to keep it for good.
      </p>

      {error ? (
        <p className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {!data && !error ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading add-ons…
        </p>
      ) : null}

      {data ? (
        <>
          <div className="premium-card mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Your Site ID
              </p>
              <p className="mt-0.5 break-all font-mono text-lg font-bold">{data.siteId}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Send this ID when you buy an add-on so your unlock code is made for your store.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={copySiteId}>
              <Copy className="mr-2 size-4" /> Copy
            </Button>
          </div>

          {!data.unlockEnabled ? (
            <p className="mt-4 rounded-xl border border-[#C99A3A]/40 bg-[#C99A3A]/10 p-3 text-xs text-[#7A5410]">
              Unlock codes are not switched on for this store yet. Free trials work; to unlock after
              purchase, the developer must finish the one-time setup.
            </p>
          ) : null}

          {CATEGORIES.map((cat) => {
            const items = ADDONS.filter((a) => a.category === cat.id);
            if (items.length === 0) return null;
            return (
              <section key={cat.id} className="mt-8">
                <h2 className="font-display text-xl font-bold">{cat.title}</h2>
                <p className="text-sm text-muted-foreground">{cat.blurb}</p>
                <div className="mt-4 grid gap-5 lg:grid-cols-2">
                  {items.map((def) => (
                    <AddonCard
                      key={def.id}
                      def={def}
                      state={data.states.find((s) => s.id === def.id)!}
                      siteId={data.siteId}
                      now={now}
                      onChanged={load}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      ) : null}
    </div>
  );
}

function AddonCard({
  def,
  state,
  siteId,
  now,
  onChanged,
}: {
  def: AddonDef;
  state: AddonState;
  siteId: string;
  now: number;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [draft, setDraft] = useState<Record<string, string | number>>(state.config ?? def.defaults);

  // Keep the form in sync when the saved config changes (after a save or unlock)
  useEffect(() => {
    if (state.config) setDraft(state.config);
  }, [state.config]);

  async function run(label: string, fn: () => Promise<unknown>, okMsg: string) {
    setBusy(label);
    try {
      await fn();
      toast.success(okMsg);
      await onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  const usable = state.status !== "locked";
  const buyHref = ADDON_PURCHASE_WHATSAPP
    ? `https://wa.me/${ADDON_PURCHASE_WHATSAPP.replace(/\D/g, "")}?text=${encodeURIComponent(
        `Assalam o Alaikum! I want to unlock "${def.name}" (${formatPKR(def.price)}).\nMy Site ID: ${siteId}`,
      )}`
    : null;

  return (
    <article
      className={cn(
        "premium-card flex flex-col p-5",
        state.status === "active" && "ring-1 ring-[#4B7F52]/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-snug">{def.name}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{def.tagline}</p>
        </div>
        <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
          {formatPKR(def.price)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{def.description}</p>

      {/* Status */}
      <div className="mt-4">
        {state.status === "active" ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[#4B7F52]/10 px-3 py-1 text-xs font-bold text-[#3C6A43]">
            <Check className="size-3.5" /> Unlocked
          </p>
        ) : state.status === "trial" ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[#C99A3A]/15 px-3 py-1 text-xs font-bold text-[#7A5410]">
            <Clock className="size-3.5" /> Free trial — {timeLeft(state.trialEndsAt, now)}
          </p>
        ) : state.status === "preview" ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <FlaskConical className="size-3.5" /> Test running — {testLeft(state.previewEndsAt, now)} left
          </p>
        ) : state.trialUsed ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold text-destructive">
            <Lock className="size-3.5" /> Trial ended — unlock to keep using
          </p>
        ) : (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground">
            <Lock className="size-3.5" /> Locked
          </p>
        )}
      </div>

      {/* Test (2 min, repeatable) and one-click 48-hour unlock (once) */}
      {state.status === "locked" || state.status === "preview" ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null || state.status === "preview"}
            onClick={() =>
              run(
                "preview",
                () => startAddonPreview({ data: { addonId: def.id } }),
                `${def.name} is live for ${PREVIEW_MINUTES} minutes — open your store to see it`,
              )
            }
          >
            {busy === "preview" ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <FlaskConical className="mr-2 size-4" />
            )}
            Test for {PREVIEW_MINUTES} minutes
          </Button>
          {!state.trialUsed ? (
            <Button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                run(
                  "trial",
                  () => startAddonTrial({ data: { addonId: def.id } }),
                  `${def.name} is unlocked for ${TRIAL_HOURS} hours`,
                )
              }
            >
              {busy === "trial" ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Unlock className="mr-2 size-4" />
              )}
              Unlock free for {TRIAL_HOURS} hours
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Unlock with purchased code */}
      {state.status !== "active" ? (
        <div className="mt-4 rounded-xl border border-border p-3">
          <Label htmlFor={`code-${def.id}`} className="flex items-center gap-1.5 text-xs font-semibold">
            <KeyRound className="size-3.5" /> Have an unlock code?
          </Label>
          <div className="mt-2 flex gap-2">
            <Input
              id={`code-${def.id}`}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX-XXXX"
              maxLength={20}
              className="font-mono"
            />
            <Button
              type="button"
              disabled={busy !== null || code.trim().length < 6}
              onClick={() =>
                run(
                  "unlock",
                  () => unlockAddon({ data: { addonId: def.id, code } }),
                  `${def.name} unlocked`,
                ).then(() => setCode(""))
              }
            >
              {busy === "unlock" ? <Loader2 className="size-4 animate-spin" /> : "Unlock"}
            </Button>
          </div>
          {buyHref ? (
            <a
              href={buyHref}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F8A4C] hover:underline"
            >
              <MessageCircle className="size-4" /> Buy / get your code on WhatsApp
            </a>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Contact the developer with your Site ID to buy {def.name} and get your code.
            </p>
          )}
        </div>
      ) : null}

      {/* Settings, only while usable */}
      {usable ? (
        <form
          className="mt-5 space-y-3 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              "save",
              () => saveAddonConfig({ data: { addonId: def.id, config: draft } }),
              "Saved",
            );
          }}
        >
          <p className="text-sm font-semibold">Settings</p>
          {def.fields.map((f) => {
            const id = `${def.id}-${f.key}`;
            const val = draft[f.key] ?? "";
            const set = (v: string | number) => setDraft((d) => ({ ...d, [f.key]: v }));
            return (
              <div key={f.key}>
                <Label htmlFor={id} className="text-xs">
                  {f.label}
                </Label>
                {f.type === "textarea" ? (
                  <Textarea
                    id={id}
                    className="mt-1"
                    rows={3}
                    maxLength={f.max ?? 300}
                    placeholder={f.placeholder}
                    value={String(val)}
                    onChange={(e) => set(e.target.value)}
                  />
                ) : f.type === "select" ? (
                  <select
                    id={id}
                    className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={String(val)}
                    onChange={(e) => set(e.target.value)}
                  >
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={id}
                    className="mt-1"
                    type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                    {...(f.type === "number" ? { min: f.min, max: f.max } : {})}
                    {...(f.type === "text" ? { maxLength: f.max ?? 300, placeholder: f.placeholder } : {})}
                    value={String(val)}
                    onChange={(e) => set(f.type === "number" ? Number(e.target.value) : e.target.value)}
                  />
                )}
              </div>
            );
          })}
          <Button type="submit" variant="outline" disabled={busy !== null}>
            {busy === "save" ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Save settings
          </Button>
        </form>
      ) : null}
    </article>
  );
}
