import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatRs, type Deal } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { cn } from "@/lib/utils";

/** `feature` = the lead offer (wide, horizontal); default = compact secondary offer. */
export function DealCard({ deal, feature = false }: { deal: Deal; feature?: boolean }) {
  const cart = useCart();
  const img = dealImage(deal.image_url);
  const add = () => {
    cart.add({ kind: "deal", id: deal.id, optionIds: [], optionNames: [], name: deal.name, variantName: deal.description, unitPrice: deal.price, image: img });
    toast.success(`${deal.name} added to cart`);
  };

  return (
    <article className={cn(
      "group relative h-full overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift",
      feature ? "grid md:grid-cols-[1.15fr_1fr]" : "flex flex-col",
    )}>
      <span className="absolute left-4 top-4 z-10 -rotate-2 rounded-md bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">{deal.name}</span>
      <div className={cn("overflow-hidden bg-card", feature ? "aspect-[4/3] md:aspect-auto md:h-[380px]" : "aspect-[16/11]")}>
        <img src={img} alt={deal.name} loading="lazy" decoding="async" width={640} height={477}
          className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]" />
      </div>
      <div className={cn("flex flex-1 flex-col", feature ? "justify-center border-t border-border p-6 md:border-l md:border-t-0 md:p-10" : "px-5 pb-5 pt-1")}>
        <p className={cn("font-display font-bold leading-snug", feature ? "text-2xl md:text-[28px]" : "text-[17px]")}>{deal.description}</p>
        <div className={cn("flex flex-wrap items-center justify-between gap-3", feature ? "mt-6 md:mt-8" : "mt-auto pt-4")}>
          <span className={cn("font-price text-primary", feature ? "text-4xl" : "text-2xl")}>{formatRs(deal.price)}</span>
          <Button variant="pill" size={feature ? "lg" : "default"} aria-label={`Add ${deal.name} to cart`} onClick={add}>
            <ShoppingCart /> Add to Cart
          </Button>
        </div>
      </div>
    </article>
  );
}

/** Secondary offer: photo on the left, details on the right — sits beside a feature deal. */
export function DealCompact({ deal }: { deal: Deal }) {
  const cart = useCart();
  const img = dealImage(deal.image_url);
  return (
    <article className="group grid grid-cols-[44%_1fr] overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative overflow-hidden bg-card">
        <img src={img} alt={deal.name} loading="lazy" decoding="async" width={640} height={477} className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.04]" />
      </div>
      <div className="flex flex-col p-4 sm:p-5">
        <span className="w-fit -rotate-2 rounded-md bg-primary px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">{deal.name}</span>
        <p className="mt-3 font-display text-[15px] font-bold leading-snug">{deal.description}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          <span className="font-price text-xl text-primary">{formatRs(deal.price)}</span>
          <Button size="sm" aria-label={`Add ${deal.name} to cart`} onClick={() => {
            cart.add({ kind: "deal", id: deal.id, optionIds: [], optionNames: [], name: deal.name, variantName: deal.description, unitPrice: deal.price, image: img });
            toast.success(`${deal.name} added to cart`);
          }}><ShoppingCart /> Add</Button>
        </div>
      </div>
    </article>
  );
}
