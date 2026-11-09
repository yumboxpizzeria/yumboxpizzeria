import { useState, useEffect } from "react";
import { formatRs, type Category, type Deal, type Product } from "@/lib/menu";
import { getDealConfigurableSlots, type DealSlot } from "@/lib/dealsConfig";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioChips } from "./ChoiceChips";

// Stable references: an inline `= []` default would change every render and loop the effect below.
const NO_PRODUCTS: Product[] = [];
const NO_CATEGORIES: Category[] = [];

export interface DealOptionsDialogProps {
  deal: Deal | null;
  open: boolean;
  onOpenChange: (open: boolean) => unknown;
  products?: Product[] | undefined;
  categories?: Category[] | undefined;
  /** POS keeps its fast flow: every slot starts on its first option. The website makes the
   * customer pick each pizza flavour so nothing is ordered by accident. */
  preselectAll?: boolean;
  onConfirm: (choices: { [slotId: string]: string }, summary: string, optionList: string[]) => void;
}

/** Drinks get a sensible default; food choices (pizza flavours) are always picked by the customer. */
const hasDefault = (s: DealSlot) => s.id === "drink";

export function DealOptionsDialog({
  deal,
  open,
  onOpenChange,
  products = NO_PRODUCTS,
  categories = NO_CATEGORIES,
  preselectAll = false,
  onConfirm,
}: DealOptionsDialogProps) {
  const [slots, setSlots] = useState<DealSlot[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    if (deal && open) {
      const configSlots = getDealConfigurableSlots(deal, products, categories);
      setSlots(configSlots);
      const initial: Record<string, string> = {};
      configSlots.forEach((s) => {
        if (preselectAll || hasDefault(s)) initial[s.id] = s.defaultChoice || s.options[0] || "";
      });
      setSelected(initial);
      setShowMissing(false);
    }
  }, [deal, open, products, categories, preselectAll]);

  if (!deal) return null;

  const missing = slots.filter((s) => !selected[s.id]);

  const handleConfirm = () => {
    if (missing.length) {
      setShowMissing(true);
      return;
    }
    const optionList = slots
      .filter((s) => selected[s.id])
      .map((s) => `${s.title}: ${selected[s.id]}`);
    onConfirm(selected, optionList.join(" · "), optionList);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border/80 bg-surface/50 p-4 pr-12 text-left sm:p-5 sm:pr-12">
          <p className="text-xs font-bold uppercase tracking-wider text-primary-text">
            Customize deal
          </p>
          <DialogTitle className="mt-0.5 font-heading text-lg text-foreground">
            {deal.name}
          </DialogTitle>
          <DialogDescription className="flex items-start justify-between gap-3 pt-1 text-xs text-muted-foreground">
            <span>{deal.description}</span>
            <span className="shrink-0 font-price text-sm text-foreground">
              {formatRs(deal.price)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {slots.map((s) => {
            const isMissing = showMissing && !selected[s.id];
            return (
              <fieldset key={s.id} className="space-y-2">
                <legend className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span>{s.title}</span>
                  <span
                    className={
                      isMissing
                        ? "text-[11px] font-bold normal-case text-destructive"
                        : "text-[11px] font-semibold normal-case text-muted-foreground"
                    }
                  >
                    {isMissing ? "Please choose one" : "Required · choose 1"}
                  </span>
                </legend>
                <RadioChips
                  label={s.title}
                  value={selected[s.id]}
                  onValueChange={(v) => setSelected((cur) => ({ ...cur, [s.id]: v }))}
                  options={s.options.map((o) => ({ value: o, label: o }))}
                  className="grid-cols-2"
                />
              </fieldset>
            );
          })}
        </div>

        <DialogFooter className="border-t border-border/80 bg-card p-4">
          <Button
            type="button"
            size="lg"
            className="min-h-12 w-full font-bold"
            onClick={handleConfirm}
          >
            {missing.length && showMissing
              ? `Choose ${missing.map((m) => m.title.toLowerCase()).join(" & ")}`
              : `Add to Order · ${formatRs(deal.price)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
