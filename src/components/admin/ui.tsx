import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string | undefined }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-4", className)}>
      {(title || action) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{title && <h3 className="text-base">{title}</h3>}{action}</div>}
      {children}
    </section>
  );
}
export function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "primary" | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", tone === "primary" && "text-primary")}>{value}</p>
    </div>
  );
}
export function Loading() { return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-primary" /></div>; }
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{children}</p>;
}
export function ErrorBox({ error }: { error: unknown }) {
  return <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">Couldn't load this. {(error as Error)?.message ?? ""}</p>;
}
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean | undefined }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!on)} aria-pressed={on}
      className={cn("rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-50", on ? "border-success/40 bg-success/10 text-success" : "border-border bg-surface text-muted-foreground")}>
      {label}
    </button>
  );
}
export const rupeesInput = (v: string) => v.replace(/\D/g, "").slice(0, 7);
