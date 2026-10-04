import { useState } from "react";
import { Plus, Minus, ShoppingCart, Check, Flame } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCart } from "@/lib/cart";
import { formatRs, productFromPrice, type Product } from "@/lib/menu";
import { imageFor } from "@/lib/images";
import { cn } from "@/lib/utils";

export function ProductCard({ product, categorySlug }: { product: Product; categorySlug?: string | undefined }) {
  const cart = useCart();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const img = imageFor(product.image_url, categorySlug);
  const from = productFromPrice(product);
  const needsOptions = product.variants.length > 0 || product.modifiers.length > 0;
  const available = from !== null;

  const quickAdd = () => {
    if (needsOptions) return setOpen(true);
    cart.add({ kind: "product", id: product.id, optionIds: [], optionNames: [], name: product.name, unitPrice: product.base_price!, image: img });
    toast(`${product.name} added to cart`, { icon: <Flame className="h-4 w-4 text-primary" /> });
    setAdded(true); setTimeout(() => setAdded(false), 1500);
  };

  return (
    <article data-reveal className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg">
      <button type="button" onClick={() => needsOptions && available && setOpen(true)} className="relative block aspect-[4/3] overflow-hidden bg-card" tabIndex={needsOptions ? 0 : -1} aria-label={needsOptions ? `Customise ${product.name}` : undefined}>
        <img src={img} alt={product.name} loading="lazy" decoding="async" width={640} height={477}
          className="h-full w-full object-contain p-2 transition-transform duration-300 ease-out group-hover:scale-105" />
      </button>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
        <h3 className="font-display text-[15px] font-bold leading-tight sm:text-base">{product.name}</h3>
        {product.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>}
        <p className="font-price mt-auto pt-2 pb-3 text-lg text-primary">
          {from !== null && (product.variants.length > 1 ? <><span className="text-xs font-semibold text-muted-foreground">from </span>{formatRs(from)}</> : formatRs(from))}
        </p>
        <Button className={cn("min-h-11 w-full transition-all duration-300 ease-out active:scale-95", added ? "bg-success text-success-foreground hover:bg-success" : "hover:bg-[#E55A00]")} size="sm" disabled={!available} onClick={quickAdd} aria-label={`Add ${product.name} to cart`}>
          {added ? <><Check /> Added</> : <><ShoppingCart /> {needsOptions ? "Choose & Add" : "Add to Cart"}</>}
        </Button>
      </div>
      {needsOptions && open && <ProductDialog product={product} img={img} open={open} onOpenChange={setOpen} />}
    </article>
  );
}

function ProductDialog({ product, img, open, onOpenChange }: { product: Product; img: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const cart = useCart();
  const variants = product.variants;
  const [variantId, setVariantId] = useState<string | undefined>(variants[0]?.id);
  const [opts, setOpts] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const variant = variants.find((v) => v.id === variantId);
  const allOpts = product.modifiers.flatMap((m) => m.options);
  const chosen = allOpts.filter((o) => opts.includes(o.id));
  const unit = (variant?.price ?? product.base_price ?? 0) + chosen.reduce((s, o) => s + o.price, 0);

  const add = () => {
    if (variants.length && !variant) return;
    cart.add({
      kind: "product", id: product.id, variantId: variant?.id, variantName: variant?.name,
      optionIds: chosen.map((o) => o.id), optionNames: chosen.map((o) => o.name),
      name: product.name, unitPrice: unit, image: img,
    }, qty);
    toast(`${product.name} added to cart`, { icon: <Flame className="h-4 w-4 text-primary" /> });
    onOpenChange(false);
    setOpts([]); setQty(1);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card p-0 sm:max-w-md sm:rounded-2xl">
        <img src={img} alt="" className="aspect-[4/3] w-full bg-card object-contain p-4" />
        <div className="space-y-5 p-5">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-xl">{product.name}</DialogTitle>
            {product.description && <DialogDescription>{product.description}</DialogDescription>}
          </DialogHeader>
          {variants.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Choose size</legend>
              <div className="grid grid-cols-3 gap-2">
                {variants.map((v) => (
                  <button key={v.id} type="button" onClick={() => setVariantId(v.id)} aria-pressed={v.id === variantId}
                    className={cn("rounded-lg border p-3 text-center transition-colors", v.id === variantId ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-foreground/30")}>
                    <span className="block text-sm font-semibold">{v.name}</span>
                    <span className="font-price block text-xs text-primary">{formatRs(v.price)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {product.modifiers.map((m) => (
            <fieldset key={m.id}>
              <legend className="mb-2 text-sm font-semibold">{m.name} <span className="font-normal text-muted-foreground">(optional)</span></legend>
              <div className="space-y-2">
                {m.options.map((o) => {
                  const on = opts.includes(o.id);
                  return (
                    <label key={o.id} className={cn("flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5", on ? "border-primary bg-primary/10" : "border-border bg-surface")}>
                      <span className="flex items-center gap-3 text-sm">
                        <input type="checkbox" className="accent-primary h-4 w-4" checked={on}
                          onChange={() => setOpts((p) => (on ? p.filter((x) => x !== o.id) : [...p, o.id]))} />
                        {o.name}
                      </span>
                      <span className="font-price text-xs text-muted-foreground">+{formatRs(o.price)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-border">
              <button className="p-2.5" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center font-semibold">{qty}</span>
              <button className="p-2.5" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(50, q + 1))}><Plus className="h-4 w-4" /></button>
            </div>
            <Button size="lg" className="flex-1" onClick={add}>Add to cart · {formatRs(unit * qty)}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
