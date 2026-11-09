import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ShieldCheck,
  Clock,
  History,
  User,
  Shield,
  Key,
  BadgeAlert,
  Calendar,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { roleLabel } from "@/lib/staff";
import { Empty, ErrorBox, Loading, Panel, Toggle } from "./ui";
import { cn } from "@/lib/utils";

const ROLES = ["admin", "manager", "cashier", "kitchen"] as const;

export function Staff({ myId }: { myId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-staff"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_staff");
      if (error) throw error;
      return data;
    },
  });

  const set = async (uid: string, role: (typeof ROLES)[number], grant: boolean) => {
    const { error } = await supabase.rpc("admin_set_role", {
      _user_id: uid,
      _role: role,
      _grant: grant,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(
      grant ? `${roleLabel[role]} permission granted.` : `${roleLabel[role]} permission removed.`,
    );
    qc.invalidateQueries({ queryKey: ["admin-staff"] });
    qc.invalidateQueries({ queryKey: ["user_roles"] });
  };

  const users = q.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Staff Accounts & Permissions
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Authorize staff roles for POS counter checkout, kitchen queue display, and store
          management
        </p>
      </div>

      <Panel
        title="Active Team Members"
        subtitle="Staff create their login via the staff sign-in portal and are approved here"
        icon={ShieldCheck}
      >
        {q.isLoading ? (
          <Loading label="Loading staff accounts..." />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : !users.length ? (
          <Empty icon={User}>No staff accounts registered yet.</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {users.map((u) => {
              const isMe = u.user_id === myId;
              return (
                <div
                  key={u.user_id}
                  className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4.5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-display text-sm font-bold text-foreground break-all">
                            {u.email}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {u.full_name || "Staff Member"} {isMe && "· (You)"}
                          </p>
                        </div>
                      </div>
                      {u.roles.length === 0 && (
                        <span className="rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                          Pending Approval
                        </span>
                      )}
                    </div>

                    <div className="mt-4 border-t border-border/60 pt-3">
                      <p className="mb-2 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Role Access
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ROLES.map((r) => {
                          const active = u.roles.includes(r);
                          const disabled = r === "admin" && isMe;
                          return (
                            <Toggle
                              key={r}
                              on={active}
                              label={roleLabel[r]!}
                              disabled={disabled}
                              onChange={(v) => set(u.user_id, r, v)}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

export function Shifts() {
  const q = useQuery({
    queryKey: ["admin-shifts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shifts")
        .select("*")
        .order("opened_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const shifts = q.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Cash Register Shifts
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Drawer opening floats, daily cash collections, recorded cash expenses, and closing
          reconciliation
        </p>
      </div>

      <Panel
        title="Shift Ledger"
        subtitle="Historical and currently active cashier register sessions"
        icon={Clock}
      >
        {q.isLoading ? (
          <Loading label="Loading register shifts..." />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : !shifts.length ? (
          <Empty icon={Clock}>
            No register shifts recorded yet. Shifts are opened and closed by cashiers in the POS.
          </Empty>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-border bg-surface/60 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Opened</th>
                  <th className="px-4 py-3">Status / Closed</th>
                  <th className="px-4 py-3 text-right">Opening Float</th>
                  <th className="px-4 py-3 text-right">Cash Intake</th>
                  <th className="px-4 py-3 text-right">Expected Drawer</th>
                  <th className="px-4 py-3 text-right">Counted Cash</th>
                  <th className="px-4 py-3 text-right">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {shifts.map((s) => {
                  const isOpen = !s.closed_at;
                  const diff = s.difference;
                  return (
                    <tr
                      key={s.id}
                      className={cn(
                        "hover:bg-surface/50 transition-colors",
                        isOpen && "bg-emerald-500/[0.03]",
                      )}
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-foreground">
                        {new Date(s.opened_at).toLocaleString("en-PK", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isOpen ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-600 animate-pulse">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span>Active Shift</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {new Date(s.closed_at!).toLocaleString("en-PK", {
                              day: "numeric",
                              month: "short",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-display font-medium tabular-nums text-foreground">
                        {formatRs(s.opening_cash)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-display font-medium tabular-nums text-foreground">
                        {s.cash_sales != null ? formatRs(s.cash_sales) : "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-display font-medium tabular-nums text-foreground">
                        {s.expected_cash != null ? formatRs(s.expected_cash) : "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-display font-bold tabular-nums text-foreground">
                        {s.counted_cash != null ? formatRs(s.counted_cash) : "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {diff != null ? (
                          <span
                            className={cn(
                              "font-display font-bold tabular-nums",
                              diff < 0
                                ? "text-destructive"
                                : diff > 0
                                  ? "text-blue-600"
                                  : "text-emerald-600",
                            )}
                          >
                            {diff < 0 ? "-" : diff > 0 ? "+" : ""}
                            {formatRs(Math.abs(diff))}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

const entityLabel: Record<string, string> = {
  products: "Product Item",
  product_variants: "Size Variant Price",
  deals: "Special Deal",
  categories: "Menu Category",
  delivery_areas: "Delivery Zone",
  settings: "Shop Configuration",
  modifier_options: "Extra Modifier",
  user_roles: "Staff Access Role",
  shifts: "Register Shift",
  orders: "Customer Order",
  payments: "Payment Transaction",
};

const KEYS = [
  "name",
  "price",
  "base_price",
  "fee",
  "is_active",
  "role",
  "status",
  "sort_order",
  "description",
  "image_url",
];

function summary(details: unknown): string {
  const d = (details ?? {}) as {
    old?: Record<string, unknown> | null;
    new?: Record<string, unknown> | null;
  };
  if (d.old && d.new) {
    const ch = Object.keys(d.new).filter(
      (k) => k !== "updated_at" && JSON.stringify(d.new![k]) !== JSON.stringify(d.old![k]),
    );
    return (
      ch
        .map((k) =>
          k === "value"
            ? "values modified"
            : k === "image_url"
              ? "photo updated"
              : `${k.replace(/_/g, " ")}: ${fmt(d.old![k])} → ${fmt(d.new![k])}`,
        )
        .join("; ") || "no significant change"
    );
  }
  const row = d.new ?? d.old;
  if (row) {
    return KEYS.filter((k) => k in row)
      .slice(0, 3)
      .map((k) => `${k.replace(/_/g, " ")}: ${fmt(row[k])}`)
      .join("; ");
  }
  return Object.entries((details ?? {}) as Record<string, unknown>)
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${fmt(v)}`)
    .join("; ");
}

const fmt = (v: unknown) =>
  typeof v === "boolean"
    ? v
      ? "yes"
      : "no"
    : v == null
      ? "—"
      : typeof v === "object"
        ? "…"
        : String(v).slice(0, 60);

export function Audit() {
  const q = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id,actor_id,action,entity,entity_id,details,created_at")
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      const staff = await supabase.rpc("admin_list_staff");
      const emails = new Map((staff.data ?? []).map((s) => [s.user_id, s.email]));
      return data.map((r) => ({
        ...r,
        who: r.actor_id ? (emails.get(r.actor_id) ?? "Staff Member") : "System / Trigger",
      }));
    },
  });

  const logs = q.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Activity & Audit Trail
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Immutable audit log generated by PostgreSQL triggers across administrative operations
        </p>
      </div>

      <Panel
        title="Audit Logs"
        subtitle="Recent administrative operations and state modifications"
        icon={History}
      >
        {q.isLoading ? (
          <Loading label="Fetching audit records..." />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : !logs.length ? (
          <Empty icon={History}>No recorded audit events.</Empty>
        ) : (
          <ul className="divide-y divide-border/60 text-xs sm:text-sm">
            {logs.map((r) => {
              const actionBadge =
                r.action === "INSERT"
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                  : r.action === "DELETE"
                    ? "bg-destructive/10 text-destructive border-destructive/20"
                    : "bg-blue-500/10 text-blue-600 border-blue-500/20";

              return (
                <li
                  key={r.id}
                  className="grid gap-2 py-3 md:grid-cols-[180px_190px_1fr] items-center hover:bg-surface/50 transition-colors"
                >
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString("en-PK", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>

                  <span className="truncate font-medium text-foreground">{r.who}</span>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-md bg-surface px-1.5 py-0.5 font-bold text-foreground">
                      {entityLabel[r.entity] ?? r.entity}
                    </span>
                    <span
                      className={cn(
                        "rounded-md border px-1.5 py-0.5 font-bold uppercase tracking-wider text-[10px]",
                        actionBadge,
                      )}
                    >
                      {r.action}
                    </span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground break-words">{summary(r.details)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
