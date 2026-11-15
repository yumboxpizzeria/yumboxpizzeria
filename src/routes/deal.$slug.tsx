import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Bike, Check, ChevronLeft, Clock, Flame, MessageCircle, ShoppingBag } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { DealVisual } from "@/components/site/DealVisual";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { dealsQuery, formatRs, menuQuery, settingsQuery } from "@/lib/menu";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";
import { choiceLabel, dealLineFromChoices, CHOICE_KEYS } from "@/lib/dealOrder";
import { dealImage } from "@/lib/images";
import { useShop } from "@/lib/shop";
import { trackEvent } from "@/lib/analytics";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

/**
 * Ad landing page for one deal: /deal/<slug>.
 *
 * Built to work on the first tap, even before the page's JavaScript has loaded: the choices
 * are real form radio buttons and "Order now" is a real form submit to /checkout, which adds
 * the deal on arrival. Once JavaScript is ready the same button adds to the cart instantly.
 */
export const Route = createFileRoute("/deal/$slug")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  loader: async ({ context, params }) => {
    const [deals] = await Promise.all([
      context.queryClient.ensureQueryData(dealsQuery),
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]);
    return { deal: deals.find((d) => d.slug === params.slug) ?? null };
  },
  head: ({ loaderData, params }) => {
    const deal = loaderData?.deal;
    if (!deal)
      return pageHead({
        path: `/deal/${params.slug}`,
        title: "Deal not available — YUMBOX Peshawar",
        description: "This deal is not available right now. See today's YUMBOX deals.",
        noindex: true,
      });
    const img = dealImage(deal.image_url, deal.name, deal.description);
    return pageHead({
      path: `/deal/${deal.slug}`,
      title: `${deal.name} — ${formatRs(deal.price)} | YUMBOX Peshawar`,
      description: `${deal.description} Order online for delivery or pickup in Peshawar.`,
      image: img,
    });
  },
  component: DealLanding,
});

function DealLanding() {
  const { deal } = Route.useLoaderData();
  const { data: menu } = useSuspenseQuery(menuQuery);
  const cart = useCart();
  const shop = useShop();
  const navigate = useNavigate();

  useEffect(() => {
    if (deal) trackEvent("view_item", { item_name: deal.name, id: deal.id, value: deal.price });
  }, [deal]);

  if (!deal) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="text-3xl">This deal isn&apos;t available</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            It may have ended. Today&apos;s deals are just one tap away.
          </p>
          <Button asChild variant="pill" size="lg" className="mt-6 min-h-12 px-7 font-bold">
            <Link to="/deals">See today&apos;s deals</Link>
          </Button>
        </div>
      </SiteLayout>
    );
  }

  const slots = getDealConfigurableSlots(deal, menu.products, menu.categories);
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const included = deal.description
    .replace(/^Midnight deal \([^)]*\):\s*/i, "")
    .split(/,\s*/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean);

  // With JavaScript: add straight to the cart and open checkout in-app.
  // Without it (first tap before the page finished loading), the browser submits the form.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const line = dealLineFromChoices(
      deal,
      menu.products,
      menu.categories,
      CHOICE_KEYS.map((k) => (data.get(k) as string | null) ?? undefined),
    );
    if (!line) return;
    cart.add(line);
    trackEvent("add_to_cart", {
      item_name: deal.name,
      id: deal.id,
      value: deal.price,
      source: "deal_landing",
    });
    navigate({ to: "/checkout" });
  };

  return (
    <SiteLayout hideCartBar>
      <form
        method="get"
        action="/checkout"
        onSubmit={onSubmit}
        className="mx-auto max-w-5xl px-4 pb-8 pt-4 sm:px-6 md:grid md:grid-cols-[1.05fr_1fr] md:gap-10 md:pt-10 lg:px-8"
      >
        <input type="hidden" name="add" value={deal.slug} />

        <div>
          <Link
            to="/deals"
            className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden /> All deals
          </Link>
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-white shadow-card md:aspect-[4/3]">
            <DealVisual deal={deal} eager />
          </div>
        </div>

        <div className="mt-5 md:mt-12">
          <p className="eyebrow">YUMBOX deal</p>
          <h1 className="mt-1 text-[32px] leading-[1.05] text-foreground sm:text-5xl">
            {deal.name}
          </h1>
          <p className="mt-2 font-price text-3xl text-primary-text">{formatRs(deal.price)}</p>

          <h2 className="mt-5 font-sans text-sm font-bold normal-case tracking-normal text-foreground">
            What&apos;s included
          </h2>
          <ul className="mt-2 space-y-1.5">
            {included.map((item) => (
              <li key={item} className="flex items-start gap-2 text-[15px] text-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-text" aria-hidden />
                <span className="first-letter:uppercase">{item}</span>
              </li>
            ))}
          </ul>

          {slots.map((slot, i) => (
            <fieldset key={slot.id} className="mt-6">
              <legend className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <span>{slot.title}</span>
                <span className="text-[11px] font-semibold normal-case">Required · choose 1</span>
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {slot.options.map((option, j) => {
                  const value = choiceLabel(slot, option);
                  // Drinks start on the first option; food is always the customer's choice.
                  const preselect = slot.id === "drink" && j === 0;
                  return (
                    <label key={option} className="relative cursor-pointer">
                      <input
                        type="radio"
                        name={CHOICE_KEYS[i]}
                        value={value}
                        defaultChecked={preselect}
                        required={j === 0}
                        className="peer sr-only"
                      />
                      <span className="flex min-h-12 items-center rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors peer-checked:border-primary-cta peer-checked:bg-primary-soft peer-checked:font-bold peer-checked:ring-1 peer-checked:ring-primary-cta peer-focus-visible:ring-2 peer-focus-visible:ring-primary hover:border-foreground/30">
                        {option}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <ul className="mt-6 grid gap-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-primary-text" aria-hidden /> Made fresh when you order
            </li>
            <li className="flex items-center gap-2">
              <Bike className="h-4 w-4 text-primary-text" aria-hidden /> Delivery across Peshawar or
              pickup
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary-text" aria-hidden /> Open {shop.hours}
            </li>
          </ul>

          <Button
            type="submit"
            variant="pill"
            size="lg"
            className="mt-6 hidden min-h-14 w-full text-lg font-bold md:inline-flex"
          >
            <ShoppingBag aria-hidden /> Order now · {formatRs(deal.price)}
          </Button>
          <a
            href={shop.whatsappOrderUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> Prefer WhatsApp? Order there
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>

        {/* Phones: the order button never leaves the screen */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lift backdrop-blur md:hidden">
          <Button
            type="submit"
            variant="pill"
            size="lg"
            className="min-h-14 w-full text-lg font-bold"
          >
            <ShoppingBag aria-hidden /> Order now · {formatRs(deal.price)}
          </Button>
        </div>
      </form>
    </SiteLayout>
  );
}
