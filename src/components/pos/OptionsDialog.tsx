import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatRs, type Product } from "@/lib/menu";
import { cn } from "@/lib/utils";

export function OptionsDialog({ product, onClose, onAdd }: {
  product: Product | null;
  onClose: () => void;
  onAdd: (p: Product, variantId: string | undefined, optionIds: string[]) => void;
}) {
  const variants = product?.variants ?? [];
  const [variantId, setVariantId] = useState<string | undefined>();
  const [opts, setOpts] = useState<string[]>([]);
  useEffect(() => { setVariantId(variants[0]?.id); setOpts([]); }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product) return null;
  const allOpts = product.modifiers.flatMap((m) => m.options);
  const unit = (variants.find((v) => v.id === variantId)?.price ?? product.base_price ?? 0) + allOpts.filter((o) => opts.includes(o.id)).reduce((s, o) => s + o.price, 0);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display normal-case">{product.name}</DialogTitle></DialogHeader>
        {variants.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold">Size</p>
            <div className="grid grid-cols-3 gap-2">
              {variants.map((v) => (
                <button key={v.id} type="button" onClick={() => setVariantId(v.id)}
                  className={cn("rounded-lg border p-3 text-sm font-semibold", variantId === v.id ? "border-primary bg-primary/10 text-primary" : "border-border")}>
                  {v.name}<span className="block text-xs font-medium">{formatRs(v.price)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {product.modifiers.map((m) => (
          <div key={m.id}>
            <p className="mb-2 text-sm font-semibold">{m.name}</p>
            <div className="grid grid-cols-2 gap-2">
              {m.options.map((o) => {
                const on = opts.includes(o.id);
                return (
                  <button key={o.id} type="button" onClick={() => setOpts((s) => on ? s.filter((x) => x !== o.id) : [...s, o.id])}
                    className={cn("rounded-lg border p-2.5 text-left text-sm", on ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border")}>
                    {o.name} <span className="text-xs">+{formatRs(o.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <Button size="lg" onClick={() => onAdd(product, variantId, opts)} disabled={variants.length > 0 && !variantId}>
          Add — {formatRs(unit)}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
