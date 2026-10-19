import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, MapPin, Phone } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import { SHOP_ADDRESS, SHOP_PHONE } from "@/lib/config";
import pizza from "@/assets/cat-pizzas.webp";
import burgers from "@/assets/cat-burgers.webp";
import wraps from "@/assets/cat-wraps.webp";
import chicken from "@/assets/cat-chicken.webp";
import storefront from "@/assets/yumbox-storefront.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — YUMBOX Peshawar" },
      {
        name: "description",
        content:
          "YUMBOX serves fresh burgers, pizzas and fast food in Tajabad, Peshawar — order online for delivery or collection.",
      },
      { property: "og:title", content: "About YUMBOX" },
      { property: "og:description", content: "Fresh, high quality fast food made for Peshawar." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.yumboxpizzeria.com/about" }],
  }),
  component: About,
});

const serve = [
  { slug: "burgers", name: "Burgers", img: burgers },
  { slug: "pizzas", name: "Pizzas", img: pizza },
  { slug: "wraps", name: "Wraps", img: wraps },
  { slug: "chicken", name: "Chicken", img: chicken },
];

function About() {
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  return (
    <SiteLayout>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:px-8 pt-12 pb-6 md:grid-cols-[1fr_1.05fr] md:pt-16">
        <div>
          <p className="eyebrow">About YUMBOX</p>
          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase leading-[1.04] tracking-[0.01em] text-foreground">
            Made for
            <br />
            <span className="font-script inline-block pb-1 text-primary">Peshawar</span>
          </h1>
          <p className="mt-5 max-w-[34rem] text-base sm:text-lg leading-relaxed text-muted-foreground">
            From juicy burgers to crispy fries and stuffed crust pizzas, we serve fresh, high
            quality food with passion. Visit our branch in Tajabad or order online for fast delivery
            across Peshawar.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild variant="pill" size="lg" className="min-h-12 font-bold px-7">
              <Link to="/menu">
                Order Now <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="min-h-12 font-bold px-6 rounded-full"
            >
              <Link to="/contact">Find Store</Link>
            </Button>
          </div>
        </div>
        <div className="relative">
          <div className="overflow-hidden rounded-3xl bg-card shadow-xl ring-1 ring-black/5">
            <img
              src={storefront}
              alt="YUMBOX Pizzeria Storefront in Tajabad, Peshawar"
              width={960}
              height={1200}
              className="aspect-[4/5] sm:aspect-[3/4] md:aspect-[4/5] w-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
            />
          </div>
          <div className="absolute -bottom-3 -left-3 sm:-bottom-4 sm:-left-4 rounded-2xl bg-white p-3.5 sm:p-4 shadow-lg border border-border/60 backdrop-blur-xs max-w-[280px]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Visit Our Pizzeria
            </p>
            <p className="text-xs sm:text-sm font-bold text-foreground">
              near dean's complex, Afridi Market Tajabad, Peshawar, 24840
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16">
        <SectionTitle title="What we serve" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {serve.map((c) => (
            <Link
              key={c.slug}
              to="/menu"
              search={{ category: c.slug }}
              className="group overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs transition-colors hover:border-primary/50"
            >
              <img
                src={c.img}
                alt=""
                loading="lazy"
                width={816}
                height={816}
                className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span className="flex items-center justify-between px-4 py-3 font-display text-sm sm:text-base font-bold text-foreground">
                {c.name}
                <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16 pb-16">
        <div className="grid gap-6 border-y border-border py-8 sm:grid-cols-3">
          <Fact icon={MapPin} label="Find us" value={s?.address || SHOP_ADDRESS} />
          <Fact icon={Clock} label="Open" value="12:00 PM – 4:00 AM Daily" />
          <Fact
            icon={Phone}
            label="Call"
            value={s?.phones?.length ? s.phones.join(" · ") : SHOP_PHONE}
          />
        </div>
      </section>
    </SiteLayout>
  );
}

function Fact({ icon: I, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <I className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-1 font-medium">{value}</p>
      </div>
    </div>
  );
}
