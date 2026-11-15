import { cardImage } from "@/lib/images";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import wings from "@/assets/photos/wings.webp";
import drinks from "@/assets/cat-drinks.webp";

/**
 * Add-on promotion. The imagery matches the copy (wings + cold drinks) and the CTA
 * opens the real deals page, so nothing is silently added to the cart.
 */
export function PromoBanner() {
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="grid items-center gap-5 overflow-hidden rounded-2xl border border-border/80 bg-card p-5 shadow-xs sm:grid-cols-[auto_1fr_auto] sm:gap-8 sm:p-6">
        <div className="mx-auto grid w-full max-w-sm grid-cols-2 gap-2 sm:w-[320px]">
          <img
            src={cardImage(wings)}
            alt="Crispy hot wings"
            loading="lazy"
            fetchPriority="low"
            width={640}
            height={477}
            className="aspect-[4/3] w-full rounded-xl bg-white object-cover"
          />
          <img
            src={drinks}
            alt="Chilled soft drinks"
            loading="lazy"
            fetchPriority="low"
            width={640}
            height={477}
            className="aspect-[4/3] w-full rounded-xl bg-white object-contain mix-blend-multiply"
          />
        </div>
        <div className="text-center sm:text-left">
          <span className="inline-block rounded-md bg-primary-cta px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
            Combo upgrade
          </span>
          <h2 className="mt-2.5 font-display text-xl normal-case leading-tight tracking-normal text-foreground sm:text-2xl">
            Make it a feast: add crispy wings &amp; cold drinks
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-subtle">
            Round out your pizza with spicy wings, dips and chilled drinks. See our deals for the
            best combinations.
          </p>
        </div>
        <Button asChild variant="pill" size="lg" className="mx-auto px-7 font-bold sm:mx-0">
          <Link to="/deals">
            View Deals <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}
