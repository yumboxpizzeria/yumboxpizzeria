import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { DealCard } from "@/components/site/DealCard";
import { PageHero } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { dealsQuery } from "@/lib/menu";
import hero from "@/assets/hero.webp";

export const Route = createFileRoute("/deals")({
  head: () => ({
    meta: [
      { title: "Offers & Deals — YUMBOX Peshawar" },
      {
        name: "description",
        content: "Pizza, wings, shawarma and drink deals from Rs. 1,199 at YUMBOX Peshawar.",
      },
      { property: "og:title", content: "YUMBOX Offers & Deals" },
      {
        property: "og:description",
        content: "Pizza, wings, shawarma and drink deals at YUMBOX Peshawar.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/deals" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.yumboxpizzeria.com/deals" }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dealsQuery),
  component: DealsPage,
});

function DealsPage() {
  const { data } = useSuspenseQuery(dealsQuery);
  return (
    <SiteLayout>
      <PageHero
        eyebrow="YUMBOX Specials"
        title="Best Deals"
        highlight="In Peshawar"
        image={hero}
        text="Pizza, wings, shawarma and drinks bundled together — more food for less."
      >
        <Button asChild variant="pill" size="lg" className="min-h-12 font-bold px-7">
          <Link to="/menu">Order Now</Link>
        </Button>
      </PageHero>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16 pb-16">
        <SectionTitle title="All Offers" tagline="Share with friends and family." />
        {data[0] && <DealCard deal={data[0]} feature />}
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {data.slice(1).map((d, i, rest) => {
            // Last row of an uneven 3-up grid stretches to fill the width instead of leaving a gap.
            const tail = rest.length % 3;
            const wide = tail !== 0 && i >= rest.length - tail;
            return (
              <div
                key={d.id}
                className={
                  wide ? (tail === 2 ? "lg:col-span-3" : "lg:col-span-6") : "lg:col-span-2"
                }
              >
                <DealCard deal={d} />
              </div>
            );
          })}
        </div>
      </div>
    </SiteLayout>
  );
}
