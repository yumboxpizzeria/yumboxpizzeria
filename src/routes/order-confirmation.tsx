import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OrderItems, OrderProgress } from "@/components/site/OrderDetails";
import { Button } from "@/components/ui/button";
import { getOrderByToken } from "@/lib/orders";

export const Route = createFileRoute("/order-confirmation")({
  validateSearch: z.object({ t: z.string().uuid().optional() }),
  head: () => ({
    meta: [
      { title: "Order confirmed — YUMBOX" },
      { name: "description", content: "Your YUMBOX order has been received." },
      { property: "og:title", content: "Order confirmed — YUMBOX" },
      { property: "og:description", content: "Your YUMBOX order has been received." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Confirmation,
});

function Confirmation() {
  const { t } = Route.useSearch();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-token", t],
    queryFn: () => getOrderByToken(t!),
    enabled: !!t,
    refetchInterval: 20_000,
  });

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-14">
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !data || isError ? (
          <div className="text-center">
            <h1 className="text-3xl font-bold">Order not found</h1>
            <p className="mt-2 text-muted-foreground">
              Track your order with your order number and phone.
            </p>
            <Button asChild className="mt-6">
              <Link to="/track-order">Track order</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
              <h1 className="mt-4 text-3xl font-extrabold uppercase tracking-[0.01em] text-foreground">
                Thank you, {data.customer_name.split(" ")[0]}!
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">Your order number is</p>
              <p className="font-price mt-1 text-4xl font-extrabold text-primary-text">
                {data.order_number}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                Save this number with your phone to track your order. We may call you to confirm.
              </p>
            </div>
            <OrderProgress order={data} />
            <OrderItems order={data} />
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline" className="min-h-11 font-semibold px-6">
                <Link to="/track-order" search={{ order: data.order_number }}>
                  Track Order
                </Link>
              </Button>
              <Button asChild variant="pill" className="min-h-11 font-semibold px-6">
                <Link to="/menu">Back to Menu</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
