import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OrderHelp, OrderItems, OrderProgress } from "@/components/site/OrderDetails";
import { Button } from "@/components/ui/button";
import { getOrderByToken } from "@/lib/orders";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/order-confirmation")({
  validateSearch: z.object({ t: z.string().uuid().optional() }),
  head: () =>
    pageHead({
      path: "/order-confirmation",
      title: "Order received — YUMBOX",
      description: "Your YUMBOX order has been received.",
      noindex: true,
    }),
  component: Confirmation,
});

function Confirmation() {
  const { t } = Route.useSearch();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["order-token", t],
    queryFn: () => getOrderByToken(t!),
    enabled: !!t,
    refetchInterval: 20_000,
  });

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 md:py-14">
        {isLoading ? (
          <div className="space-y-4" aria-busy="true">
            <span className="sr-only">Loading your order…</span>
            <div className="shimmer mx-auto h-14 w-14 rounded-full" />
            <div className="shimmer mx-auto h-8 w-64 rounded-lg" />
            <div className="shimmer h-40 rounded-2xl" />
          </div>
        ) : isError ? (
          <div className="text-center" role="alert">
            <h1 className="text-3xl">We couldn&apos;t load your order</h1>
            <p className="mt-2 text-muted-foreground">
              Check your connection and try again. Your order was not affected.
            </p>
            <Button className="mt-6 min-h-11" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : !data ? (
          <div className="text-center">
            <h1 className="text-3xl">Order not found</h1>
            <p className="mt-2 text-muted-foreground">
              Track your order with your order number and phone.
            </p>
            <Button asChild className="mt-6 min-h-11">
              <Link to="/track-order">Track order</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-success" aria-hidden />
              <h1 className="mt-4 text-3xl text-foreground">
                Thank you, {data.customer_name.split(" ")[0]}!
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">Your order number is</p>
              <p className="mt-1 font-price text-4xl text-primary-text">{data.order_number}</p>
              <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
                Keep this number. We&apos;ll call you to confirm your order
                {data.order_type === "delivery" && data.delivery_fee_confirmed === false
                  ? " and the delivery charge"
                  : ""}
                .
              </p>
            </div>
            <OrderProgress order={data} />
            <OrderItems order={data} />
            <OrderHelp />
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline" className="min-h-11 px-6 font-semibold">
                <Link to="/track-order" search={{ order: data.order_number }}>
                  Track this order
                </Link>
              </Button>
              <Button asChild variant="pill" className="min-h-11 px-6 font-semibold">
                <Link to="/menu">Back to menu</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
