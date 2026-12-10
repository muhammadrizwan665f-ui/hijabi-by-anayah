
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getOrderByNumber } from "@/lib/shop.functions";
import type { Order } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

export const Route = createFileRoute("/order/$orderId")({
  head: ({ params }) => ({
    meta: [
      { title: `Order ${params.orderId} — Hijabi By Anayah` },
      { name: "description", content: "Your Hijabi By Anayah order confirmation and status." },
      { property: "og:title", content: "Order confirmation — Hijabi By Anayah" },
      { property: "og:description", content: "Thanks for your order. We'll confirm on WhatsApp." },
      { property: "og:url", content: `/order/${params.orderId}` },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: `/order/${params.orderId}` }],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { orderId } = Route.useParams();
  const { settings } = useStore();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    let active = true;
    let previousStatus: string | null = null;
    let lastRequest = 0;
    let finished = false;

    const refreshOrder = async () => {
      lastRequest = Date.now();
      try {
        const latest = await getOrderByNumber({
          data: { orderNo: orderId },
        });

        if (!active || !latest) return;

        if (
          previousStatus !== null &&
          previousStatus !== latest.status
        ) {
          toast.info("Order status updated", {
            description: `Your order is now ${latest.status}.`,
            duration: 8000,
          });
        }

        previousStatus = latest.status;
        finished = ["Delivered", "Cancelled", "Returned", "Refunded"].includes(latest.status);
        setOrder(latest);
      } catch {
        // Keep the last successfully loaded order.
      }
    };

    void refreshOrder();

    // Only poll while the tab is on screen and the order can still change.
    const refreshIfNeeded = () => {
      if (finished || document.visibilityState !== "visible") return;
      if (Date.now() - lastRequest < 55000) return;
      void refreshOrder();
    };

    const interval = window.setInterval(refreshIfNeeded, 60000);
    document.addEventListener("visibilitychange", refreshIfNeeded);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfNeeded);
    };
  }, [orderId]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="premium-card p-8 text-center">
        <CheckCircle2 className="mx-auto size-14 text-success" />
        <h1 className="mt-4 text-3xl font-bold">Thank you! Order placed</h1>
        <p className="mt-2 text-muted-foreground">
          Order <span className="font-semibold text-foreground">{orderId}</span> — our team will
          confirm on WhatsApp within 30 minutes.
        </p>

        {order ? (
          <div className="mt-8 space-y-3 text-left">
            {order.lines.map((l) => (
              <div key={l.productId} className="flex justify-between text-sm">
                <span>
                  {l.name} × {l.qty}
                </span>
                <span className="font-semibold">{formatPKR(l.lineTotal)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-3">
              <span className="font-display font-bold">Total</span>
              <span className="font-display text-xl font-bold text-primary">
                {formatPKR(order.total)}
              </span>
            </div>
            <p className="rounded-xl bg-secondary p-3 text-xs">
              Advance due now: {formatPKR(order.advanceDue)} · Status {order.status}
            </p>
          </div>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">
            We couldn't find this order in this browser. Contact us on WhatsApp for help.
          </p>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <a
              href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi, my order ID is ${orderId}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              Confirm on WhatsApp
            </a>
          </Button>
          <Button variant="secondary" asChild>
            <Link to="/shop">Continue shopping</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
