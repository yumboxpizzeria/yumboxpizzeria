import { useState, useEffect } from "react";
import { formatRs, type Deal, type Product } from "@/lib/menu";
import { getDealConfigurableSlots, type DealSlot } from "@/lib/dealsConfig";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Stable reference: an inline `= []` default would change every render and loop the effect below.
const NO_PRODUCTS: Product[] = [];

export interface DealOptionsDialogProps {
  deal: Deal | null;
  open: boolean;
  onOpenChange: (open: boolean) => unknown;
  products?: Product[] | undefined;
  onConfirm: (choices: { [slotId: string]: string }, summary: string, optionList: string[]) => void;
}

export function DealOptionsDialog({
  deal,
  open,
  onOpenChange,
  products = NO_PRODUCTS,
  onConfirm,
}: DealOptionsDialogProps) {
  const [slots, setSlots] = useState<DealSlot[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});

  useEffect(() => {
    if (deal && open) {
      const configSlots = getDealConfigurableSlots(deal, products);
      setSlots(configSlots);

      // Pre-select defaults
      const initial: Record<string, string> = {};
      configSlots.forEach((s) => {
        initial[s.id] = s.defaultChoice || s.options[0] || "";
      });
      setSelected(initial);
    }
  }, [deal, open, products]);

  if (!deal) return null;

  const handleConfirm = () => {
    const optionList: string[] = [];
    const parts: string[] = [];

    slots.forEach((s) => {
      const choice = selected[s.id];
      if (choice) {
        parts.push(`${s.title}: ${choice}`);
        optionList.push(`${s.title}: ${choice}`);
      }
    });

    const summary = parts.join(" · ");
    onConfirm(selected, summary, optionList);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-4 sm:p-5 border-b border-border/80 bg-surface/50">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Customize Deal</span>
          </div>
          <DialogTitle className="text-lg font-heading font-bold text-foreground mt-0.5">
            {deal.name}
          </DialogTitle>
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <span className="line-clamp-1">{deal.description}</span>
            <span className="font-price font-bold text-primary text-sm shrink-0 ml-2">
              {formatRs(deal.price)}
            </span>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {slots.map((s) => (
            <div key={s.id} className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>{s.title}</span>
                <span className="text-[11px] font-normal text-primary lowercase">required</span>
              </Label>
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                {s.options.map((opt) => {
                  const isChecked = selected[s.id] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelected({ ...selected, [s.id]: opt })}
                      className={cn(
                        "flex items-center justify-between gap-1.5 rounded-lg border p-2.5 text-left text-xs transition-all cursor-pointer font-medium",
                        isChecked
                          ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                          : "border-border/80 bg-card hover:bg-surface text-foreground",
                      )}
                    >
                      <span className="truncate">{opt}</span>
                      {isChecked && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="p-4 border-t border-border/80 bg-surface/30">
          <Button
            type="button"
            variant="default"
            size="lg"
            className="w-full font-bold min-h-11"
            onClick={handleConfirm}
          >
            Add to Order • {formatRs(deal.price)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
