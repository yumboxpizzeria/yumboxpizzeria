import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, ErrorBox, Loading, Panel } from "./ui";

export const expenseLabel: Record<string, string> = {
  rent: "Rent", electricity: "Electricity", gas: "Gas", supplies: "Supplies", salaries: "Salaries",
  delivery_fuel: "Delivery fuel", maintenance: "Maintenance", other: "Other",
};
const methodLabel: Record<string, string> = { cash: "Cash (from drawer)", bank: "Bank", jazzcash: "JazzCash", easypaisa: "EasyPaisa" };
type Cat = "rent" | "electricity" | "gas" | "supplies" | "salaries" | "delivery_fuel" | "maintenance" | "other";
type Meth = "cash" | "bank" | "jazzcash" | "easypaisa";
type Row = { id: string; category: Cat; amount: number; payment_method: Meth; expense_date: string; description: string | null };

const schema = z.object({
  category: z.enum(["rent", "electricity", "gas", "supplies", "salaries", "delivery_fuel", "maintenance", "other"]),
  amount: z.number().int().positive("Amount must be more than 0").max(100000000),
  payment_method: z.enum(["cash", "bank", "jazzcash", "easypaisa"]),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  description: z.string().trim().max(500).nullable(),
});

const today = () => new Date().toLocaleDateString("en-CA");
const blank = () => ({ category: "supplies" as Cat, amount: "", payment_method: "cash" as Meth, expense_date: today(), description: "" });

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
      const { data, error } = await supabase.from("expenses").select("id,category,amount,payment_method,expense_date,description")
        .gte("expense_date", from).lte("expense_date", to).order("expense_date", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["expenses"] }); qc.invalidateQueries({ queryKey: ["report"] }); qc.invalidateQueries({ queryKey: ["current-shift"] }); };

  const save = async () => {
    const parsed = schema.safeParse({ ...f, amount: Number(f.amount), description: f.description.trim() || null });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check the form"); return; }
    setBusy(true);
    const r = editId ? await supabase.from("expenses").update(parsed.data).eq("id", editId) : await supabase.from("expenses").insert(parsed.data);
    setBusy(false);
    if (r.error) { toast.error(r.error.message); return; }
    toast.success(editId ? "Expense updated." : "Expense added.");
    setF(blank()); setEditId(null); refresh();
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this expense? This is recorded in the activity log.")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Expense deleted."); refresh();
  };

  const rows = q.data ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const sel = "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm";

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Panel title={editId ? "Edit expense" : "Add expense"}>
        <div className="space-y-2">
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Cat })} className={sel}>
            {Object.entries(expenseLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <Input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "").slice(0, 9) })} placeholder="Amount (Rs.)" inputMode="numeric" />
          <select value={f.payment_method} onChange={(e) => setF({ ...f, payment_method: e.target.value as Meth })} className={sel}>
            {Object.entries(methodLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <Input type="date" value={f.expense_date} onChange={(e) => setF({ ...f, expense_date: e.target.value })} />
          <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Note (optional)" maxLength={500} />
          <p className="text-xs text-muted-foreground">Cash expenses are taken out of the expected cash when the shift is closed.</p>
          <div className="flex gap-2">
            <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} {editId ? "Save" : "Add expense"}</Button>
            {editId && <Button variant="ghost" onClick={() => { setEditId(null); setF(blank()); }}>Cancel</Button>}
          </div>
        </div>
      </Panel>
      <Panel title="Expenses" action={<div className="flex items-center gap-1"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36" /><span className="text-sm">to</span><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36" /></div>}>
        {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : rows.length === 0 ? <Empty>No expenses in this period.</Empty> : (
          <>
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{expenseLabel[r.category]} <span className="font-normal text-muted-foreground">· {methodLabel[r.payment_method]} · {r.expense_date}</span></p>
                    {r.description && <p className="truncate text-xs text-muted-foreground">{r.description}</p>}
                  </div>
                  <span className="font-bold tabular-nums">{formatRs(r.amount)}</span>
                  <button type="button" aria-label="Edit" onClick={() => { setEditId(r.id); setF({ ...r, amount: String(r.amount), description: r.description ?? "" }); }}><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label="Delete" onClick={() => remove(r.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-bold"><span>Total</span><span>{formatRs(total)}</span></div>
          </>
        )}
      </Panel>
    </div>
  );
}
