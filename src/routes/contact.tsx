import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Phone, Mail, Clock, MessageCircle, Navigation } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import sides from "@/assets/cat-combos.webp";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — YUMBOX Peshawar" },
      {
        name: "description",
        content:
          "Call 0331-2211795, WhatsApp us, or visit us near Dean's Complex, Afridi Market Tajabad, Peshawar.",
      },
      { property: "og:title", content: "Contact YUMBOX" },
      {
        property: "og:description",
        content: "Phone, WhatsApp, address and opening hours for YUMBOX Peshawar.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/contact" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.yumboxpizzeria.com/contact" }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Contact,
});

function Contact() {
  const { data } = useSuspenseQuery(settingsQuery);
  const s = data.shop;
  if (!s) return null;
  const tel = (p: string) => `tel:${p.replace(/-/g, "")}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`YUMBOX ${s.address}`)}`;

  return (
    <SiteLayout>
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:px-8 pt-12 pb-16 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <p className="eyebrow">Contact</p>
          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-[56px] font-extrabold uppercase leading-[1.04] tracking-[0.01em] text-foreground">
            Hungry?
            <br />
            <span className="font-script inline-block pb-1 text-primary">Call us.</span>
          </h1>

          <div className="mt-8 flex flex-wrap gap-3">
            {s.phones[0] && (
              <Button asChild variant="pill" size="lg" className="min-h-12 font-bold px-7">
                <a href={tel(s.phones[0])}>
                  <Phone className="h-4 w-4" /> {s.phones[0]}
                </a>
              </Button>
            )}
            <Button asChild variant="outline" size="lg" className="min-h-12 font-bold px-7">
              <a href={s.whatsapp} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </Button>
          </div>

          <dl className="mt-10 divide-y divide-border border-y border-border">
            <Row icon={MapPin} label="Address">
              {s.address}
              <a
                href={maps}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold text-primary-link hover:underline"
              >
                <Navigation className="h-3.5 w-3.5" /> Get directions
              </a>
            </Row>
            <Row icon={Clock} label="Hours">
              12:00 PM – 4:00 AM Daily
            </Row>
            <Row icon={Phone} label="Phone">
              {s.phones.map((p) => (
                <a key={p} href={tel(p)} className="block hover:text-primary">
                  {p}
                </a>
              ))}
            </Row>
            <Row icon={Mail} label="Email">
              <a href={`mailto:${s.email}`} className="hover:text-primary">
                {s.email}
              </a>
            </Row>
          </dl>
        </div>
        <img
          src={sides}
          alt=""
          width={944}
          height={704}
          className="hidden aspect-[4/3] w-full self-start rounded-2xl bg-card object-contain p-6 shadow-card md:block"
        />
      </div>
    </SiteLayout>
  );
}

function Row({
  icon: I,
  label,
  children,
}: {
  icon: typeof MapPin;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[24px_88px_1fr] items-start gap-3 py-4 sm:grid-cols-[24px_110px_1fr]">
      <I className="mt-0.5 h-5 w-5 text-primary" aria-hidden />
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
