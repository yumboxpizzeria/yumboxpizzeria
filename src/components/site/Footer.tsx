import { Link } from "@tanstack/react-router";
import { Phone, MapPin, Clock, Mail, MessageCircle, Star } from "lucide-react";
import { GOOGLE_MAPS_URL, GOOGLE_REVIEWS_URL } from "@/lib/config";
import { telHref, useShop } from "@/lib/shop";
import yumboxLogoLight from "@/assets/brand/yumbox-logo-light-336.webp";
import { NAV } from "./nav";

export function Footer() {
  const shop = useShop();
  const linkClass =
    "inline-flex min-h-8 items-center text-secondary-foreground/85 transition-colors hover:text-primary";

  return (
    <footer className="mt-16 bg-secondary text-secondary-foreground md:mt-20">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_1fr_1.5fr] lg:px-8">
        <div>
          <img
            src={yumboxLogoLight}
            alt="YUMBOX"
            className="h-28 w-auto"
            width={420}
            height={336}
            loading="lazy"
          />
          <p className="mt-3 text-sm text-secondary-foreground/80">Fresh Food. Great Mood.</p>
        </div>

        <nav aria-label="Footer">
          <h2 className="mb-3 font-display text-sm normal-case tracking-wider text-secondary-foreground">
            QUICK LINKS
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {NAV.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className={linkClass}>
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/track-order" className={linkClass}>
                Track Order
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="mb-3 font-display text-sm normal-case tracking-wider text-secondary-foreground">
            VISIT OR CALL
          </h2>
          <ul className="space-y-3 text-sm text-secondary-foreground/85">
            <li className="flex gap-2.5">
              <Phone className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="flex flex-wrap gap-x-4">
                {shop.phones.map((ph) => (
                  <a key={ph} href={telHref(ph)} className={linkClass}>
                    {ph}
                  </a>
                ))}
              </span>
            </li>
            <li className="flex gap-2.5">
              <Mail className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <a href={`mailto:${shop.email}`} className={`${linkClass} break-all`}>
                {shop.email}
              </a>
            </li>
            <li className="flex gap-2.5">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <a href={GOOGLE_MAPS_URL} target="_blank" rel="noreferrer" className={linkClass}>
                {shop.address}
                <span className="sr-only"> (opens Google Maps)</span>
              </a>
            </li>
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>{shop.hours}</span>
            </li>
          </ul>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={shop.whatsappOrderUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> Order on WhatsApp
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-secondary-foreground/25 px-4 text-sm font-semibold text-secondary-foreground/90 transition-colors hover:bg-secondary-foreground/10"
            >
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden /> Google reviews
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-secondary-foreground/15 px-4 py-4 text-center text-xs text-secondary-foreground/75 sm:px-6 lg:px-8">
        <span>© {new Date().getFullYear()} YUMBOX. All rights reserved.</span>
        <span aria-hidden>•</span>
        <span className="font-semibold text-emerald-400">100% Halal</span>
        <span aria-hidden>•</span>
        <Link
          to="/terms"
          className="inline-flex min-h-8 items-center underline-offset-2 hover:text-primary hover:underline"
        >
          Terms of Service
        </Link>
        <span aria-hidden>•</span>
        <Link
          to="/privacy"
          className="inline-flex min-h-8 items-center underline-offset-2 hover:text-primary hover:underline"
        >
          Privacy Policy
        </Link>
      </div>
    </footer>
  );
}
