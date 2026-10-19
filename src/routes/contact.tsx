import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  MessageCircle,
  Navigation,
  ShieldCheck,
  Star,
  ExternalLink,
  Banknote,
} from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import {
  SHOP_ADDRESS,
  SHOP_PHONE,
  SHOP_PHONE_FORMATTED,
  GOOGLE_REVIEWS_URL,
  GOOGLE_MAPS_URL,
} from "@/lib/config";
import sides from "@/assets/cat-combos.webp";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — YUMBOX Peshawar" },
      {
        name: "description",
        content: `Call ${SHOP_PHONE_FORMATTED}, WhatsApp us, or visit us at ${SHOP_ADDRESS}.`,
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
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  const tel = (p: string) => `tel:${p.replace(/[\s-]/g, "")}`;
  const address = s?.address || SHOP_ADDRESS;
  const phone = s?.phones?.[0] || SHOP_PHONE;
  const whatsappUrl = s?.whatsapp || `https://wa.me/923312211795`;

  return (
    <SiteLayout>
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:px-8 pt-12 pb-16 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow text-primary-text font-bold">Contact</p>
            <span className="text-muted-foreground text-xs" aria-hidden>
              •
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              Fast food restaurant
            </span>
          </div>

          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-[56px] font-extrabold uppercase leading-[1.04] tracking-[0.01em] text-foreground">
            Hungry?
            <br />
            <span className="font-script inline-block pb-1 text-primary-text">Call us.</span>
          </h1>

          {/* 5.0 Google Reviews Badge */}
          <div className="mt-4">
            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-all hover:bg-amber-500/20 shadow-2xs"
            >
              <div className="flex items-center text-amber-500">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              </div>
              <span className="font-bold text-foreground">5.0</span>
              <span className="text-muted-foreground">8 Google reviews</span>
              <ExternalLink className="h-3 w-3 text-muted-foreground ml-0.5" />
            </a>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="pill" size="lg" className="min-h-12 font-bold px-7">
              <a href={tel(phone)}>
                <Phone className="h-4 w-4" /> {phone}
              </a>
            </Button>
            <Button asChild variant="outline" size="lg" className="min-h-12 font-bold px-7">
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </Button>
          </div>

          <dl className="mt-10 divide-y divide-border border-y border-border">
            <Row icon={MapPin} label="Address">
              <div>
                <p className="font-medium text-foreground">{address}</p>
                <a
                  href={GOOGLE_MAPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-link hover:underline"
                >
                  <Navigation className="h-3.5 w-3.5" /> Directions on Google Maps
                </a>
              </div>
            </Row>
            <Row icon={Clock} label="Hours">
              <div>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                  Open · Closes 4:00 AM
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">12:00 PM – 4:00 AM Daily</p>
              </div>
            </Row>
            <Row icon={Phone} label="Phone">
              <a href={tel(phone)} className="block hover:text-primary font-medium">
                {phone}
              </a>
            </Row>
            <Row icon={Banknote} label="Service">
              <p className="text-foreground">Cash only (Takeaway & Delivery)</p>
            </Row>
            <Row icon={Mail} label="Email">
              <a
                href={`mailto:${s?.email || "info@yumboxpizzeria.com"}`}
                className="hover:text-primary"
              >
                {s?.email || "info@yumboxpizzeria.com"}
              </a>
            </Row>
          </dl>

          {/* Quality Guarantee & Replacement */}
          <div className="mt-8 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-primary-text shrink-0 mt-0.5" aria-hidden />
              <div>
                <h2 className="font-bold text-sm text-foreground">
                  Quality Guarantee & Replacement
                </h2>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  We guarantee fresh, hot food delivered to your door. If you ever receive an
                  incorrect, damaged, or spilled item, contact our helpline on phone or WhatsApp
                  within 30 minutes of delivery with a photo, and we will promptly send a fresh
                  replacement.
                </p>
              </div>
            </div>
          </div>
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
