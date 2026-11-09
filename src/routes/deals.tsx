import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { DealCard } from "@/components/site/DealCard";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { dealsQuery, menuQuery, settingsQuery } from "@/lib/menu";
import { pageHead } from "@/lib/seo";
import hero from "@/assets/hero.webp";

export const Route = createFileRoute("/deals")({
  head: () =>
    pageHead({
      path: "/deals",
      title: "Deals — YUMBOX Peshawar | Pizza, Burger & Midnight Deals",
      description:
        "Pizza, wings, burger and midnight deals from YUMBOX Peshawar. Choose your flavours and order online for delivery or pickup.",
    }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(dealsQuery),
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: DealsPage,
});

function DealsPage() {
  const { data } = useSuspenseQuery(dealsQuery);
  const [first, ...rest] = data;
  return (
    <SiteLayout>
      <PageHero
        eyebrow="YUMBOX deals"
        title="Best Deals"
        highlight="In Peshawar"
        image={hero}
        compactMobile
        text="Pizza, wings, burgers and drinks bundled together. More food for less."
      >
        <Button asChild variant="pill" size="lg" className="min-h-12 px-7 font-bold">
          <Link to="/menu">Browse the full menu</Link>
        </Button>
      </PageHero>
      <div className="mx-auto max-w-7xl px-4 pb-4 pt-10 sm:px-6 md:pt-14 lg:px-8">
        <SectionTitle
          title="All deals"
          tagline={`${data.length} ${data.length === 1 ? "deal" : "deals"} · choose your flavours when you add`}
        />
        {data.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
            No deals are running right now.{" "}
            <Link to="/menu" className="font-semibold text-primary-link hover:underline">
              See the full menu
            </Link>
          </p>
        ) : (
          <>
            {first && <DealCard deal={first} feature />}
            {rest.length > 0 && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {rest.map((d) => (
                  <DealCard key={d.id} deal={d} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </SiteLayout>
  );
}
