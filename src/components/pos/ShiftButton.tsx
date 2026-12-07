import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatOrderDateTime } from "@/lib/dateTime";
import { printShiftSummary } from "@/lib/print";
import { riderShiftSummaryQuery } from "@/lib/riders";
import { cn } from "@/lib/utils";

export type Shift = {
  id: string;
  opened_at: string;
  opening_cash: number;
  cash_sales: number;
  rider_cash: number;
  cash_expenses: number;
  expected_cash: number;
  opened_by: string | null;
};

export function currentShiftQuery() {
  return {
    queryKey: ["current-shift"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("current_shift");
      if (error) throw error;
      return data as unknown as Shift | null;
    },
  };
}

export function ShiftButton({
  isOpen,
  onOpenChange,
}: {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const qc = useQueryClient();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const q = useQuery({
    ...currentShiftQuery(),
    refetchInterval: open ? 15_000 : 30_000,
  });
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const s = q.data;
  const riderSummaryQ = useQuery({
    ...riderShiftSummaryQuery(s?.id, open && !!s),
    refetchInterval: open ? 15_000 : false,
  });
  const riderRows = riderSummaryQ.data ?? [];
  const counted = amount === "" ? null : Number(amount);

  const act = async () => {
    if (busy || counted === null) return;
    setBusy(true);
    const r = s
      ? await supabase.rpc("close_shift", { _shift_id: s.id, _counted_cash: counted, _note: note })
      : await supabase.rpc("open_shift", { _opening_cash: counted });
    setBusy(false);
    if (r.error) {
      toast.error(r.error.message);
      return;
    }
    toast.success(s ? "Shift closed." : "Shift opened.");

    if (s) {
      // Print closing reconciliation summary
      printShiftSummary({
        ...s,
        counted_cash: counted,
        difference: counted - s.expected_cash,
        note,
        closed_at: new Date().toISOString(),
      }).catch(console.error);
    }

    setAmount("");
    setNote("");
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["current-shift"] });
    qc.invalidateQueries({ queryKey: ["admin-shifts"] });
  };

  return (
    <>
      <Button
        size="sm"
        variant={s ? "outline" : "default"}
        className={cn(
          "gap-2 font-bold rounded-2xl h-11 sm:h-12 px-4 border text-xs sm:text-sm transition-all shadow-2xs cursor-pointer",
          s
            ? "bg-card border-border text-foreground hover:bg-surface"
            : "bg-primary-cta hover:bg-primary-cta-hover text-white shadow-xs animate-pulse",
        )}
        onClick={() => {
          setOpen(true);
          q.refetch();
        }}
      >
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            s ? "bg-emerald-500 animate-pulse" : "bg-white",
          )}
        />
        {s ? "Shift Active" : "Start Shift"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display normal-case flex items-center justify-between">
              <span>{s ? "Current shift" : "Open shift"}</span>
              {s && (
                <button
                  type="button"
                  onClick={() => printShiftSummary(s)}
                  className="text-xs font-normal text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="h-3 w-3" /> Print Slip
                </button>
              )}
            </DialogTitle>
          </DialogHeader>
          {s && (
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt>Opened</dt>
                <dd className="font-mono text-xs">{formatOrderDateTime(s.opened_at)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Opening cash</dt>
                <dd>{formatRs(s.opening_cash)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>(+) Cash sales (counter)</dt>
                <dd>{formatRs(s.cash_sales)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>(+) Cash from riders</dt>
                <dd>{formatRs(s.rider_cash)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>(−) Cash expenses</dt>
                <dd>{formatRs(s.cash_expenses)}</dd>
              </div>
              <div className="flex justify-between font-bold">
                <dt>Expected cash in drawer</dt>
                <dd>{formatRs(s.expected_cash)}</dd>
              </div>
              {counted !== null && (
                <div
                  className={`flex justify-between font-bold ${counted - s.expected_cash < 0 ? "text-destructive" : "text-success"}`}
                >
                  <dt>Difference</dt>
                  <dd>
                    {counted - s.expected_cash < 0 ? "-" : ""}
                    {formatRs(Math.abs(counted - s.expected_cash))}
                  </dd>
                </div>
              )}
            </dl>
          )}
          {s && riderRows.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-surface/50 p-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Rider Cash Summary
              </p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th className="pb-1.5 font-semibold">Rider</th>
                    <th className="pb-1.5 text-right font-semibold">Deliveries</th>
                    <th className="pb-1.5 text-right font-semibold">COD Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {riderRows.map((r) => (
                    <tr key={`${r.rider_id ?? "none"}-${r.rider_name}`}>
                      <td className="py-1.5 font-medium text-foreground">
                        {r.rider_name}
                        {r.online_paid > 0 && (
                          <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                            (Online/Card: {formatRs(r.online_paid)})
                          </span>
                        )}
                        {r.cod_pending > 0 && (
                          <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                            (Unpaid: {formatRs(r.cod_pending)})
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                        {r.total_deliveries}
                      </td>
                      <td className="py-1.5 text-right font-semibold tabular-nums text-foreground">
                        {formatRs(r.cod_collected)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-bold text-foreground">
                    <td className="pt-2" colSpan={2}>
                      Total Rider Cash
                    </td>
                    <td className="pt-2 text-right tabular-nums">{formatRs(s.rider_cash)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <Input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))}
            placeholder={s ? "Counted cash in drawer" : "Opening cash in drawer"}
            inputMode="numeric"
          />
          {s && (
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              maxLength={300}
            />
          )}
          <Button
            onClick={act}
            disabled={busy || counted === null}
            variant={s ? "destructive" : "default"}
          >
            {busy && <Loader2 className="animate-spin" />} {s ? "Close shift" : "Open shift"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
