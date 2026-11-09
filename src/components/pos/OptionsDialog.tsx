import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatRs, type Product } from "@/lib/menu";
import { cn } from "@/lib/utils";

export function OptionsDialog({
  product,
  onClose,
  onAdd,
}: {
  product: Product | null;
  onClose: () => void;
  onAdd: (p: Product, variantId: string | undefined, optionIds: string[]) => void;
}) {
  const variants = product?.variants ?? [];
  const [variantId, setVariantId] = useState<string | undefined>();
  const [opts, setOpts] = useState<string[]>([]);
  useEffect(() => {
    setVariantId(variants[0]?.id);
    setOpts([]);
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product) return null;
  const allOpts = product.modifiers.flatMap((m) => m.options);
  const unit =
    (variants.find((v) => v.id === variantId)?.price ?? product.base_price ?? 0) +
    allOpts.filter((o) => opts.includes(o.id)).reduce((s, o) => s + o.price, 0);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display normal-case">{product.name}</DialogTitle>
        </DialogHeader>
        {variants.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Select Size
            </p>
            <div
              className={cn(
                "grid gap-2",
                variants.length === 4
                  ? "grid-cols-2 sm:grid-cols-4"
                  : variants.length === 3
                    ? "grid-cols-3"
                    : "grid-cols-2",
              )}
            >
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariantId(v.id)}
                  aria-pressed={variantId === v.id}
                  className={cn(
                    "rounded-xl border p-2.5 text-center transition-all cursor-pointer",
                    variantId === v.id
                      ? "border-primary bg-primary/10 text-primary-text font-bold shadow-2xs"
                      : "border-border bg-card text-foreground hover:border-foreground/30",
                  )}
                >
                  <span className="block text-sm font-semibold">{v.name}</span>
                  <span className="block font-price text-xs font-bold mt-0.5">
                    {formatRs(v.price)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {product.modifiers.map((m) => (
          <div key={m.id} className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {m.name}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {m.options.map((o) => {
                const on = opts.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() =>
                      setOpts((s) => (on ? s.filter((x) => x !== o.id) : [...s, o.id]))
                    }
                    aria-pressed={on}
                    className={cn(
                      "rounded-xl border p-2.5 text-left text-sm transition-all cursor-pointer flex items-center justify-between",
                      on
                        ? "border-primary bg-primary/10 font-bold text-primary-text shadow-2xs"
                        : "border-border bg-card text-foreground hover:border-foreground/30",
                    )}
                  >
                    <span>{o.name}</span>
                    <span className="font-price text-xs font-bold">+{formatRs(o.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <Button
          size="lg"
          onClick={() => onAdd(product, variantId, opts)}
          disabled={variants.length > 0 && !variantId}
          className="w-full min-h-12 font-bold text-sm shadow-xs"
        >
          Add to Order — {formatRs(unit)}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
