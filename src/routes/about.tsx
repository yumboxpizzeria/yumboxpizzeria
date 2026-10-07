import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, MapPin, Phone } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import pizza from "@/assets/cat-pizzas.webp";
import burgers from "@/assets/cat-burgers.webp";
import wraps from "@/assets/cat-wraps.webp";
import chicken from "@/assets/cat-chicken.webp";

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
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-6 md:grid-cols-[1fr_1.05fr] md:pt-16">
        <div>
          <p className="eyebrow">About YUMBOX</p>
          <h1 className="mt-3 text-[40px] font-extrabold uppercase leading-[0.98] tracking-tight sm:text-6xl">
            Made for
            <br />
            <span className="font-script inline-block pb-1 text-primary">Peshawar</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-subtle">
            From juicy burgers to crispy fries and stuffed crust pizzas, we serve fresh, high
            quality food with passion. Only at YUMBOX.
          </p>
          <Button asChild variant="pill" size="lg" className="mt-8">
            <Link to="/menu">
              See the menu <ArrowRight />
            </Link>
          </Button>
        </div>
        <img
          src={pizza}
          alt="Chicken tikka pizza"
          width={816}
          height={816}
          className="aspect-[5/4] w-full rounded-2xl bg-card object-cover shadow-card"
        />
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-16">
        <SectionTitle title="What we serve" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {serve.map((c) => (
            <Link
              key={c.slug}
              to="/menu"
              search={{ category: c.slug }}
              className="group overflow-hidden rounded-2xl border border-border bg-card shadow-card"
            >
              <img
                src={c.img}
                alt=""
                loading="lazy"
                width={816}
                height={816}
                className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
              <span className="flex items-center justify-between px-4 py-3 font-display font-bold">
                {c.name}
                <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {s && (
        <section className="mx-auto max-w-7xl px-4 pt-16">
          <div className="grid gap-6 border-y border-border py-8 sm:grid-cols-3">
            <Fact icon={MapPin} label="Find us" value={s.address} />
            <Fact icon={Clock} label="Open" value={s.hours} />
            <Fact icon={Phone} label="Call" value={s.phones.join(" · ")} />
          </div>
        </section>
      )}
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
