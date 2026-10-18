import React from "react";
import { Loader2, AlertCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  className,
}: {
  title?: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string | undefined;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/80 bg-card p-5 shadow-xs transition-shadow duration-200",
        className,
      )}
    >
      {(title || action || subtitle) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </div>
            )}
            <div>
              {title && (
                <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
              )}
              {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  tone,
  icon: Icon,
  subtext,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "primary" | "success" | "warning" | "destructive" | "neutral" | undefined;
  icon?: React.ComponentType<{ className?: string }>;
  subtext?: string;
}) {
  const toneMap = {
    primary: "text-primary bg-primary/10 border-primary/20",
    success: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
    warning: "text-amber-600 bg-amber-500/10 border-amber-500/20",
    destructive: "text-destructive bg-destructive/10 border-destructive/20",
    neutral: "text-foreground bg-muted border-border",
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-4.5 shadow-xs transition-all hover:border-border hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground">{label}</p>
        {Icon && (
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl border",
              tone ? toneMap[tone] : "border-border bg-surface text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <p
        className={cn(
          "mt-2 font-display text-2xl font-bold tracking-tight tabular-nums",
          tone === "primary"
            ? "text-primary"
            : tone === "success"
              ? "text-emerald-600"
              : tone === "destructive"
                ? "text-destructive"
                : "text-foreground",
        )}
      >
        {value}
      </p>
      {subtext && <p className="mt-1 text-xs text-muted-foreground">{subtext}</p>}
    </div>
  );
}

export function Loading({
  label,
  text,
}: {
  label?: string;
  text?: string;
}) {
  const displayLabel = label ?? text ?? "Loading data...";
  return (
    <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span className="text-xs font-medium text-muted-foreground">{displayLabel}</span>
    </div>
  );
}

export function Empty({
  children,
  icon: Icon = Info,
}: {
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-surface/50 p-8 text-center">
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <p className="max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="space-y-0.5">
        <p className="font-semibold">Unable to load data</p>
        <p className="text-xs opacity-90">
          {(error as Error)?.message ?? "An unexpected error occurred. Please try again."}
        </p>
      </div>
    </div>
  );
}

export function Toggle({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean | undefined;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      aria-pressed={on}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        on
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
          : "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full transition-colors",
          on ? "bg-emerald-500" : "bg-muted-foreground/40",
        )}
      />
      {label}
    </button>
  );
}

export const rupeesInput = (v: string) => v.replace(/\D/g, "").slice(0, 7);
