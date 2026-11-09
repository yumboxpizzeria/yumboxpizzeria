import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Pencil, Trash2, Wallet, Plus, Calendar, AlertCircle } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Empty, ErrorBox, Loading, Panel } from "./ui";

export const expenseLabel: Record<string, string> = {
  rent: "Rent",
  electricity: "Electricity",
  gas: "Gas",
  supplies: "Supplies & Ingredients",
  salaries: "Staff Salaries",
  delivery_fuel: "Delivery & Fuel",
  maintenance: "Repairs & Maintenance",
  other: "Miscellaneous",
};

const methodLabel: Record<string, string> = {
  cash: "Cash (Drawer)",
  bank: "Bank Transfer",
  jazzcash: "JazzCash",
  easypaisa: "EasyPaisa",
};

type Cat =
  | "rent"
  | "electricity"
  | "gas"
  | "supplies"
  | "salaries"
  | "delivery_fuel"
  | "maintenance"
  | "other";
type Meth = "cash" | "bank" | "jazzcash" | "easypaisa";
type Row = {
  id: string;
  category: Cat;
  amount: number;
  payment_method: Meth;
  expense_date: string;
  description: string | null;
};

const schema = z.object({
  category: z.enum([
    "rent",
    "electricity",
    "gas",
    "supplies",
    "salaries",
    "delivery_fuel",
    "maintenance",
    "other",
  ]),
  amount: z.number().int().positive("Amount must be more than 0").max(100000000),
  payment_method: z.enum(["cash", "bank", "jazzcash", "easypaisa"]),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  description: z.string().trim().max(500).nullable(),
});

const today = () => new Date().toLocaleDateString("en-CA");
const blank = () => ({
  category: "supplies" as Cat,
  amount: "",
  payment_method: "cash" as Meth,
  expense_date: today(),
  description: "",
});

export function Expenses() {
  const qc = useQueryClient();
  const [from, setFrom] = useState(today().slice(0, 8) + "01");
  const [to, setTo] = useState(today());
  const [f, setF] = useState(blank());
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ["expenses", from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expenses")
        .select("id,category,amount,payment_method,expense_date,description")
        .gte("expense_date", from)
        .lte("expense_date", to)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["expenses"] });
    qc.invalidateQueries({ queryKey: ["report"] });
    qc.invalidateQueries({ queryKey: ["current-shift"] });
  };

  const save = async () => {
    const parsed = schema.safeParse({
      ...f,
      amount: Number(f.amount),
      description: f.description.trim() || null,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check form values");
      return;
    }
    setBusy(true);
    const r = editId
      ? await supabase.from("expenses").update(parsed.data).eq("id", editId)
      : await supabase.from("expenses").insert(parsed.data);
    setBusy(false);
    if (r.error) {
      toast.error(r.error.message);
      return;
    }
    toast.success(editId ? "Expense updated successfully." : "Expense recorded.");
    setF(blank());
    setEditId(null);
    refresh();
  };

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const remove = async (id: string) => {
    setPendingDelete(null);
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Expense record removed.");
    refresh();
  };

  const rows = q.data ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const selectCls =
    "h-10 w-full rounded-xl border border-input bg-card px-3 text-xs sm:text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Operating Expenses
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Record daily shop expenditures, supplier supplies, utilities, and payroll deductions
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        {/* Expense Entry Form */}
        <Panel
          title={editId ? "Edit Expense Entry" : "Record New Expense"}
          subtitle="All entries are audited in shift reconciliation"
          icon={editId ? Pencil : Plus}
        >
          <div className="space-y-3.5 pt-1">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Expense Category
              </Label>
              <select
                value={f.category}
                onChange={(e) => setF({ ...f, category: e.target.value as Cat })}
                className={selectCls}
              >
                {Object.entries(expenseLabel).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Amount (Rs.)
              </Label>
              <Input
                value={f.amount}
                onChange={(e) =>
                  setF({ ...f, amount: e.target.value.replace(/\D/g, "").slice(0, 9) })
                }
                placeholder="0"
                inputMode="numeric"
                className="font-display text-base font-bold tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Payment Source
              </Label>
              <select
                value={f.payment_method}
                onChange={(e) => setF({ ...f, payment_method: e.target.value as Meth })}
                className={selectCls}
              >
                {Object.entries(methodLabel).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Expense Date
              </Label>
              <Input
                type="date"
                value={f.expense_date}
                onChange={(e) => setF({ ...f, expense_date: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Description / Note
              </Label>
              <Input
                value={f.description}
                onChange={(e) => setF({ ...f, description: e.target.value })}
                placeholder="e.g. Flour and mozzarella cheese batch #42"
                maxLength={500}
              />
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs text-amber-700">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Cash drawer payments automatically deduct from closing shift drawer
                  reconciliation.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button onClick={save} disabled={busy} className="flex-1 font-bold">
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <span>{editId ? "Update Expense" : "Save Expense"}</span>
              </Button>
              {editId && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditId(null);
                    setF(blank());
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
        </Panel>

        {/* Expenses List & Ledger */}
        <Panel
          title="Expenses Ledger"
          subtitle={`${rows.length} records in selected period`}
          icon={Wallet}
          action={
            <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-surface/50 p-1">
              <Calendar className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-7 w-32 border-0 bg-transparent p-0 text-xs shadow-none"
              />
              <span className="text-xs text-muted-foreground font-medium">to</span>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-7 w-32 border-0 bg-transparent p-0 text-xs shadow-none"
              />
            </div>
          }
        >
          {q.isLoading ? (
            <Loading label="Loading expense records..." />
          ) : q.error ? (
            <ErrorBox error={q.error} />
          ) : rows.length === 0 ? (
            <Empty icon={Wallet}>No recorded expenses within this date range.</Empty>
          ) : (
            <div className="space-y-4">
              <ul className="divide-y divide-border/60">
                {rows.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:bg-surface/50"
                  >
                    <div className="min-w-44 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-foreground">
                          {expenseLabel[r.category]}
                        </span>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          {methodLabel[r.payment_method]}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{r.expense_date}</span>
                        {r.description && <span>· {r.description}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-display text-base font-bold tabular-nums text-foreground">
                        {formatRs(r.amount)}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          onClick={() => {
                            setEditId(r.id);
                            setF({
                              ...r,
                              amount: String(r.amount),
                              description: r.description ?? "",
                            });
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setPendingDelete(r.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between rounded-xl bg-surface p-4 font-display text-base font-bold">
                <span className="text-muted-foreground">Total Period Expenses</span>
                <span className="tabular-nums text-primary-text">{formatRs(total)}</span>
              </div>
            </div>
          )}
        </Panel>
      </div>
      <AlertDialog open={!!pendingDelete} onOpenChange={(v) => !v && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              The record is removed from reports and shift cash. The deletion is kept in the
              activity log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => pendingDelete && remove(pendingDelete)}
            >
              Delete expense
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
