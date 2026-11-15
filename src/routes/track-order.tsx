import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { Loader2, Search } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OrderHelp, OrderItems, OrderProgress } from "@/components/site/OrderDetails";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { statusLabel, trackOrder } from "@/lib/orders";
import { isPkMobile, normalizePkMobile } from "@/lib/phone";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/track-order")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  validateSearch: z.object({ order: z.string().optional() }),
  head: () =>
    pageHead({
      path: "/track-order",
      title: "Track your order — YUMBOX Peshawar",
      description: "Check the status of your YUMBOX order with your order number and phone.",
    }),
  component: Track,
});

function Track() {
  const { order } = Route.useSearch();
  const [num, setNum] = useState(order ?? "");
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<{ n: string; p: string } | null>(null);

  const q = useQuery({
    queryKey: ["track", lookup],
    queryFn: () => trackOrder(lookup!.n, lookup!.p),
    enabled: !!lookup,
    refetchInterval: 20_000,
  });

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 md:py-14">
        <h1 className="text-3xl text-foreground sm:text-4xl">Track your order</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Enter the order number from your confirmation and the phone number you ordered with.
        </p>
        <form
          noValidate
          className="mt-6 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const n = num.trim();
            const p = normalizePkMobile(phone);
            if (!n) return setFormError("Enter your order number, e.g. YB-1001.");
            if (!isPkMobile(p))
              return setFormError("Enter the mobile number you used, e.g. 0321-2719719.");
            setFormError(null);
            setLookup({ n, p });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="num">Order number</Label>
            <Input
              id="num"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              placeholder="YB-1001"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ph">Phone used for the order</Label>
            <Input
              id="ph"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="03XX-XXXXXXX"
            />
          </div>
          <Button
            type="submit"
            variant="pill"
            className="min-h-11 px-6 font-semibold"
            disabled={q.isFetching}
          >
            {q.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Search className="h-4 w-4" aria-hidden />
            )}
            Track
          </Button>
        </form>
        {formError && (
          <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
            {formError}
          </p>
        )}

        <div aria-live="polite">
          {lookup &&
            !q.isLoading &&
            (q.isError ? (
              <p className="mt-8 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium text-destructive">
                We couldn&apos;t check your order right now. Please try again in a moment.
              </p>
            ) : !q.data ? (
              <p className="mt-8 rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
                We couldn&apos;t find order <strong className="text-foreground">{lookup.n}</strong>{" "}
                for <strong className="text-foreground">{lookup.p}</strong>. Check both match your
                confirmation.
              </p>
            ) : (
              <div className="mt-10 space-y-6">
                <div className="flex items-baseline justify-between border-b border-border pb-3">
                  <p className="font-price text-2xl text-primary-text">{q.data.order_number}</p>
                  <p className="text-sm font-bold text-foreground">{statusLabel[q.data.status]}</p>
                </div>
                <OrderProgress order={q.data} />
                <OrderItems order={q.data} />
                <OrderHelp />
              </div>
            ))}
        </div>
      </div>
    </SiteLayout>
  );
}
