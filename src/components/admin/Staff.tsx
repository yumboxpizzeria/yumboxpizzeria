import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { roleLabel } from "@/lib/staff";
import { Empty, ErrorBox, Loading, Panel, Toggle } from "./ui";

const ROLES = ["admin", "manager", "cashier", "kitchen"] as const;

export function Staff({ myId }: { myId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-staff"],
    queryFn: async () => { const { data, error } = await supabase.rpc("admin_list_staff"); if (error) throw error; return data; },
  });
  const set = async (uid: string, role: (typeof ROLES)[number], grant: boolean) => {
    const { error } = await supabase.rpc("admin_set_role", { _user_id: uid, _role: role, _grant: grant });
    if (error) { toast.error(error.message); return; }
    toast.success(grant ? `${roleLabel[role]} role given` : `${roleLabel[role]} role removed`);
    qc.invalidateQueries({ queryKey: ["admin-staff"] });
  };
  return (
    <Panel title="Staff accounts">
      <p className="mb-3 text-sm text-muted-foreground">New staff create their own account on the staff sign-in page. They then appear here and you choose what they can do.</p>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No accounts yet.</Empty> : (
        <ul className="divide-y divide-border">
          {q.data.map((u) => (
            <li key={u.user_id} className="flex flex-wrap items-center gap-2 py-3">
              <div className="min-w-48 flex-1"><p className="break-all font-semibold">{u.email}</p><p className="text-xs text-muted-foreground">{u.full_name ?? ""} {u.roles.length === 0 && "· no access yet"}</p></div>
              {ROLES.map((r) => (
                <Toggle key={r} on={u.roles.includes(r)} label={roleLabel[r]!} disabled={r === "admin" && u.user_id === myId}
                  onChange={(v) => set(u.user_id, r, v)} />
              ))}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Shifts() {
  const q = useQuery({
    queryKey: ["admin-shifts"],
    queryFn: async () => { const { data, error } = await supabase.from("shifts").select("*").order("opened_at", { ascending: false }).limit(50); if (error) throw error; return data; },
  });
  return (
    <Panel title="Shifts">
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No shifts yet. Cashiers open and close shifts from the POS.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr>{["Opened", "Closed", "Opening", "Cash sales", "Expected", "Counted", "Difference"].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {q.data.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-3">{new Date(s.opened_at).toLocaleString("en-PK")}</td>
                  <td className="py-2 pr-3">{s.closed_at ? new Date(s.closed_at).toLocaleString("en-PK") : <span className="font-semibold text-success">Open</span>}</td>
                  <td className="py-2 pr-3">{formatRs(s.opening_cash)}</td>
                  <td className="py-2 pr-3">{s.cash_sales != null ? formatRs(s.cash_sales) : "—"}</td>
                  <td className="py-2 pr-3">{s.expected_cash != null ? formatRs(s.expected_cash) : "—"}</td>
                  <td className="py-2 pr-3">{s.counted_cash != null ? formatRs(s.counted_cash) : "—"}</td>
                  <td className={`py-2 pr-3 font-semibold ${s.difference != null && s.difference < 0 ? "text-destructive" : ""}`}>{s.difference != null ? `${s.difference < 0 ? "-" : ""}${formatRs(Math.abs(s.difference))}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

const entityLabel: Record<string, string> = { products: "Item", product_variants: "Size price", deals: "Deal", categories: "Category", delivery_areas: "Delivery area", settings: "Settings", modifier_options: "Extra", user_roles: "Staff role", shifts: "Shift", orders: "Order", payments: "Payment" };
const KEYS = ["name", "price", "base_price", "fee", "is_active", "role", "status", "sort_order", "description", "image_url"];

function summary(details: unknown): string {
  const d = (details ?? {}) as { old?: Record<string, unknown> | null; new?: Record<string, unknown> | null };
  if (d.old && d.new) {
    const ch = Object.keys(d.new).filter((k) => k !== "updated_at" && JSON.stringify(d.new![k]) !== JSON.stringify(d.old![k]));
    return ch.map((k) => k === "value" ? "values changed" : k === "image_url" ? "photo changed" : `${k.replace(/_/g, " ")}: ${fmt(d.old![k])} → ${fmt(d.new![k])}`).join("; ") || "no change";
  }
  const row = d.new ?? d.old;
  if (row) return KEYS.filter((k) => k in row).slice(0, 3).map((k) => `${k.replace(/_/g, " ")}: ${fmt(row[k])}`).join("; ");
  return Object.entries((details ?? {}) as Record<string, unknown>).map(([k, v]) => `${k.replace(/_/g, " ")}: ${fmt(v)}`).join("; ");
}
const fmt = (v: unknown) => typeof v === "boolean" ? (v ? "yes" : "no") : v == null ? "—" : typeof v === "object" ? "…" : String(v).slice(0, 60);

export function Audit() {
  const q = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("id,actor_id,action,entity,entity_id,details,created_at").order("created_at", { ascending: false }).limit(150);
      if (error) throw error;
      const staff = await supabase.rpc("admin_list_staff");
      const emails = new Map((staff.data ?? []).map((s) => [s.user_id, s.email]));
      return data.map((r) => ({ ...r, who: r.actor_id ? emails.get(r.actor_id) ?? "Staff member" : "System" }));
    },
  });
  return (
    <Panel title="Activity log">
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No activity yet.</Empty> : (
        <ul className="divide-y divide-border text-sm">
          {q.data.map((r) => (
            <li key={r.id} className="grid gap-1 py-2 md:grid-cols-[160px_200px_1fr]">
              <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("en-PK")}</span>
              <span className="break-all text-xs">{r.who}</span>
              <span><b>{entityLabel[r.entity] ?? r.entity}</b> {r.action} — <span className="break-words text-muted-foreground">{summary(r.details)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
