import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/menu";
import combos from "@/assets/cat-combos.webp";

/** Uses the announcement text managed in shop settings — no hardcoded offer pricing. */
export function PromoBanner() {
  const { data } = useQuery(settingsQuery);
  const a = data?.announcement;
  if (!a?.enabled) return null;
  const [label, offer] = a.text.replace(/^🔥\s*/, "").split("|").map((s) => s.trim());
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4">
      <div className="grid items-center gap-6 overflow-hidden rounded-2xl bg-surface p-6 sm:grid-cols-[220px_1fr_auto] sm:p-8">
        <img src={combos} alt="YUMBOX special combos" loading="lazy" width={640} height={477} className="mx-auto h-36 w-auto object-contain sm:h-40" />
        <div className="text-center sm:text-left">
          <span className="inline-block -rotate-2 rounded-md bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">{label}</span>
          <p className="mt-3 font-heading text-2xl leading-tight sm:text-3xl">{offer ?? label}</p>
        </div>
        <Button asChild variant="pill" size="lg" className="mx-auto"><Link to="/menu">Order Now <ArrowRight /></Link></Button>
      </div>
    </section>
  );
}
