import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import combos from "@/assets/cat-combos.webp";

export function PromoBanner() {
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="grid items-center gap-6 overflow-hidden rounded-2xl border border-border/80 bg-surface/60 p-6 sm:grid-cols-[200px_1fr_auto] sm:p-8">
        <img
          src={combos}
          alt="YUMBOX family feast combo"
          loading="lazy"
          width={640}
          height={477}
          className="mx-auto h-32 w-auto object-contain sm:h-36"
        />
        <div className="text-center sm:text-left">
          <span className="inline-block rounded-md bg-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-xs">
            COMBO UPGRADE
          </span>
          <p className="mt-2.5 font-display text-xl font-bold leading-tight sm:text-2xl text-foreground">
            Make it a feast — Add Crispy Wings & Cold Drinks
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Complete your pizza with spicy wings, garlic mayo dips, and chilled 1.5L drinks.
          </p>
        </div>
        <Button asChild variant="pill" size="lg" className="mx-auto min-h-12 font-bold px-7">
          <Link to="/menu">
            Order Now <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
