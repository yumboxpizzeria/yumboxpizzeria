import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { CartProvider } from "@/lib/cart";
import { Toaster } from "@/components/ui/sonner";
import { PizzaLoader } from "@/components/site/PizzaLoader";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-heading text-7xl text-primary">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:border-primary"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "YUMBOX Peshawar — Pizza, Burgers & Fast Food" },
      {
        name: "description",
        content:
          "Order pizzas, burgers, wraps and deals online from YUMBOX, Peshawar. Open 12 PM – 4 AM daily.",
      },
      { name: "theme-color", content: "#FF6B00" },
      { property: "og:site_name", content: "YUMBOX Pizzeria" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: "https://www.yumboxpizzeria.com" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Outfit:wght@600;700;800;900&family=Permanent+Marker&family=Anton&family=Inter:wght@400;500;600;700&family=Noto+Sans+Arabic:wght@500;600;700&display=swap",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Restaurant",
              "@id": "https://www.yumboxpizzeria.com/#restaurant",
              name: "YUMBOX Pizzeria",
              url: "https://www.yumboxpizzeria.com",
              telephone: "+923312211795",
              servesCuisine: ["Pizza", "Burgers", "Fast Food"],
              priceRange: "$$",
              address: {
                "@type": "PostalAddress",
                streetAddress: "near dean's complex, Afridi Market Tajabad",
                addressLocality: "Peshawar",
                postalCode: "24840",
                addressRegion: "KPK",
                addressCountry: "PK",
              },
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: "5.0",
                reviewCount: "8",
                bestRating: "5",
                worstRating: "1",
              },
              openingHoursSpecification: [
                {
                  "@type": "OpeningHoursSpecification",
                  dayOfWeek: [
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday",
                  ],
                  opens: "12:00",
                  closes: "04:00",
                },
              ],
            },
            {
              "@type": "WebSite",
              "@id": "https://www.yumboxpizzeria.com/#website",
              url: "https://www.yumboxpizzeria.com",
              name: "YUMBOX Pizzeria",
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <SiteLoader />
        <Outlet />
        <ResponsiveToaster />
      </CartProvider>
    </QueryClientProvider>
  );
}

/** Full-screen branded loader shown only on the very first page load. */
function SiteLoader() {
  const [gone, setGone] = React.useState(false);
  const [fading, setFading] = React.useState(false);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setGone(true);
      return;
    }
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      setFading(true);
      fadeTimer = setTimeout(() => setGone(true), 250);
    };
    const timer = setTimeout(hide, 350);
    return () => {
      clearTimeout(timer);
      clearTimeout(fadeTimer);
    };
  }, []);
  if (gone) return null;
  return (
    <div
      role="status"
      aria-label="Loading YUMBOX"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background transition-opacity duration-200 motion-reduce:transition-none ${fading ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <PizzaLoader />
    </div>
  );
}

function ResponsiveToaster() {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const on = () => setMobile(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return <Toaster position="top-center" offset={mobile ? 72 : 88} />;
}
