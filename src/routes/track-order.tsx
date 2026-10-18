import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { Loader2, Search } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OrderItems, OrderProgress } from "@/components/site/OrderDetails";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { statusLabel, trackOrder } from "@/lib/orders";

export const Route = createFileRoute("/track-order")({
  validateSearch: z.object({ order: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Track your order — YUMBOX" },
      {
        name: "description",
        content: "Check the status of your YUMBOX order with your order number and phone.",
      },
      { property: "og:title", content: "Track your YUMBOX order" },
      { property: "og:description", content: "Check your YUMBOX order status." },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/track-order" },
    ],
    links: [{ rel: "canonical", href: "https://www.yumboxpizzeria.com/track-order" }],
  }),
  component: Track,
});

function Track() {
  const { order } = Route.useSearch();
  const [num, setNum] = useState(order ?? "");
  const [phone, setPhone] = useState("");
  const [lookup, setLookup] = useState<{ n: string; p: string } | null>(null);

  const q = useQuery({
    queryKey: ["track", lookup],
    queryFn: () => trackOrder(lookup!.n, lookup!.p),
    enabled: !!lookup,
    refetchInterval: 20_000,
  });

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-14">
        <h1 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-[0.01em] text-foreground">
          Track your order
        </h1>
        <form
          className="mt-6 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (num.trim() && phone.trim()) setLookup({ n: num.trim(), p: phone.trim() });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="num">Order number</Label>
            <Input
              id="num"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              placeholder="YB-1001"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ph">Phone used for the order</Label>
            <Input
              id="ph"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="03XX-XXXXXXX"
            />
          </div>
          <Button
            type="submit"
            variant="pill"
            className="min-h-11 font-semibold px-6"
            disabled={q.isFetching}
          >
            {q.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}{" "}
            Track
          </Button>
        </form>

        {lookup &&
          !q.isLoading &&
          (q.isError ? (
            <p className="mt-8 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive font-medium">
              Something went wrong. Please check your details and try again.
            </p>
          ) : !q.data ? (
            <p className="mt-8 rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
              We couldn't find an active order with order number{" "}
              <strong className="text-foreground">{lookup.n}</strong> and phone number{" "}
              <strong className="text-foreground">{lookup.p}</strong>. Please ensure the phone
              number matches the one entered at checkout.
            </p>
          ) : (
            <div className="mt-10 space-y-6">
              <div className="flex items-baseline justify-between border-b border-border pb-3">
                <p className="font-price text-2xl font-bold text-primary-text">
                  {q.data.order_number}
                </p>
                <p className="text-sm font-bold text-foreground">{statusLabel[q.data.status]}</p>
              </div>
              <OrderProgress order={q.data} />
              <p className="text-sm text-muted-foreground">Status updates automatically.</p>
              <OrderItems order={q.data} />
            </div>
          ))}
      </div>
    </SiteLayout>
  );
}
