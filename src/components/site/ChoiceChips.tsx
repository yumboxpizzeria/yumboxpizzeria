import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Choice<V extends string = string> = {
  value: V;
  label: ReactNode;
  /** Secondary line, e.g. a price or a short hint. */
  sub?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
};

/** Shared look for selectable cards: the selected one gets a brand border, tint and a tick. */
export const choiceClass = (selected: boolean, extra?: string) =>
  cn(
    "relative flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-[border-color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
    selected
      ? "border-primary-cta bg-primary-soft font-bold text-foreground shadow-xs ring-1 ring-primary-cta"
      : "border-border bg-card font-medium text-foreground hover:border-foreground/30 hover:bg-surface",
    extra,
  );

function Tick({ on }: { on: boolean }) {
  return on ? (
    <Check className="ml-auto h-4 w-4 shrink-0 text-primary-cta" aria-hidden />
  ) : (
    <span className="ml-auto h-4 w-4 shrink-0" aria-hidden />
  );
}

/**
 * Single choice (radio group) rendered as tappable cards. Arrow keys move between options,
 * screen readers announce "radio, 2 of 4, checked".
 */
export function RadioChips<V extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
  itemClassName,
  showTick = true,
}: {
  value: V | undefined;
  onValueChange: (v: V) => void;
  options: Choice<V>[];
  /** Accessible name of the group. */
  label: string;
  className?: string;
  itemClassName?: string;
  showTick?: boolean;
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value ?? ""}
      onValueChange={(v) => onValueChange(v as V)}
      aria-label={label}
      className={cn("grid gap-2", className)}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <RadioGroupPrimitive.Item
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className={choiceClass(on, itemClassName)}
          >
            {o.icon}
            <span className="min-w-0 flex-1">
              <span className="block leading-tight">{o.label}</span>
              {o.sub && (
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {o.sub}
                </span>
              )}
            </span>
            {showTick && <Tick on={on} />}
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );
}

/** Multiple choice (checkboxes) rendered as the same cards. */
export function CheckChips<V extends string>({
  values,
  onToggle,
  options,
  label,
  className,
  itemClassName,
}: {
  values: V[];
  onToggle: (v: V) => void;
  options: Choice<V>[];
  label: string;
  className?: string;
  itemClassName?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("grid gap-2", className)}>
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            role="checkbox"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onToggle(o.value)}
            className={choiceClass(on, itemClassName)}
          >
            {o.icon}
            <span className="min-w-0 flex-1">
              <span className="block leading-tight">{o.label}</span>
              {o.sub && (
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {o.sub}
                </span>
              )}
            </span>
            <Tick on={on} />
          </button>
        );
      })}
    </div>
  );
}

/** Compact two-way switch (e.g. Delivery / Pickup) with radio semantics and arrow-key support. */
export function SegmentedChoice<V extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
  size = "md",
}: {
  value: V;
  onValueChange: (v: V) => void;
  options: Choice<V>[];
  label: string;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={(v) => onValueChange(v as V)}
      aria-label={label}
      orientation="horizontal"
      className={cn(
        "inline-grid grid-flow-col auto-cols-fr rounded-full border border-border bg-surface p-1",
        className,
      )}
    >
      {options.map((o) => (
        <RadioGroupPrimitive.Item
          key={o.value}
          value={o.value}
          className={cn(
            "flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            size === "sm" ? "min-h-8 px-3 text-xs" : "min-h-10 px-4 text-sm",
            o.value === value
              ? "bg-card font-bold text-primary-text shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          <span>{o.label}</span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
