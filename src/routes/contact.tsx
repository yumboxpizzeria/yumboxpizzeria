import { createFileRoute } from "@tanstack/react-router";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  MessageCircle,
  Navigation,
  ShieldCheck,
  Star,
  Banknote,
} from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import { GOOGLE_REVIEWS_URL, GOOGLE_MAPS_URL } from "@/lib/config";
import { telHref, useOpenNow, useShop } from "@/lib/shop";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import storefront from "@/assets/brand/yumbox-storefront-720.webp";

export const Route = createFileRoute("/contact")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  head: () =>
    pageHead({
      path: "/contact",
      title: "Contact YUMBOX Peshawar — Phone, WhatsApp & Directions",
      description:
        "Call or WhatsApp YUMBOX, get directions to our Tajabad store, and see our opening hours.",
    }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Contact,
});

function Contact() {
  const shop = useShop();
  const open = useOpenNow();

  return (
    <SiteLayout>
      <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-4 pt-10 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-16 lg:px-8">
        <div>
          <p className="eyebrow">Contact</p>
          <h1 className="mt-3 text-4xl leading-[1.04] text-foreground sm:text-5xl lg:text-[56px]">
            Hungry?
            <br />
            <span className="font-script inline-block pb-1 text-primary-text">Call us.</span>
          </h1>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="pill" size="lg" className="min-h-12 px-7 font-bold">
              <a href={telHref(shop.phone)}>
                <Phone className="h-4 w-4" aria-hidden /> {shop.phone}
              </a>
            </Button>
            <Button asChild variant="outline" size="lg" className="min-h-12 px-7 font-bold">
              <a href={shop.whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          </div>

          <dl className="mt-10 divide-y divide-border border-y border-border">
            <Row icon={MapPin} label="Address">
              <p className="font-medium text-foreground">{shop.address}</p>
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary-link hover:underline"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden /> Directions on Google Maps
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Row>
            <Row icon={Clock} label="Hours">
              {open !== null && (
                <span
                  className={cn(
                    "block font-bold",
                    open ? "text-success-text" : "text-warning-foreground",
                  )}
                >
                  {open
                    ? `Open now · closes ${shop.closesLabel}`
                    : `Closed now · opens ${shop.opensLabel}`}
                </span>
              )}
              <span className="block text-sm text-muted-foreground">{shop.hours}</span>
            </Row>
            <Row icon={Phone} label="Phone">
              <span className="flex flex-wrap gap-x-4">
                {shop.phones.map((p) => (
                  <a
                    key={p}
                    href={telHref(p)}
                    className="inline-flex min-h-8 items-center font-medium hover:text-primary-text"
                  >
                    {p}
                  </a>
                ))}
              </span>
            </Row>
            {/* Payment wording kept as published; see the owner decision on payment policy. */}
            <Row icon={Banknote} label="Service">
              <p className="text-foreground">Cash only (Takeaway &amp; Delivery)</p>
            </Row>
            <Row icon={Mail} label="Email">
              <a
                href={`mailto:${shop.email}`}
                className="inline-flex min-h-8 items-center break-all hover:text-primary-text"
              >
                {shop.email}
              </a>
            </Row>
            <Row icon={Star} label="Reviews">
              <a
                href={GOOGLE_REVIEWS_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-8 items-center font-semibold text-primary-link hover:underline"
              >
                Read our Google reviews
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Row>
          </dl>

          <div className="mt-8 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-text" aria-hidden />
              <div>
                <h2 className="font-display text-sm normal-case tracking-normal text-foreground">
                  Quality guarantee &amp; replacement
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  If an item arrives incorrect, damaged or spilled, contact us by phone or WhatsApp
                  within 30 minutes of delivery with a photo, and we will send a fresh replacement.
                </p>
              </div>
            </div>
          </div>
        </div>

        <img
          src={storefront}
          alt="The YUMBOX storefront in Tajabad, Peshawar"
          width={720}
          height={900}
          loading="lazy"
          className="hidden aspect-[4/5] w-full self-start rounded-3xl object-cover shadow-card md:block"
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
    <div className="grid grid-cols-[24px_80px_minmax(0,1fr)] items-start gap-3 py-4 sm:grid-cols-[24px_110px_minmax(0,1fr)]">
      <I className="mt-0.5 h-5 w-5 text-primary-text" aria-hidden />
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
