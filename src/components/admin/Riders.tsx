import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, Pencil, Phone, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { ridersQuery, riderShiftSummaryQuery, type Rider } from "@/lib/riders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, ErrorBox, Loading, Panel, Toggle } from "./ui";

export function Riders() {
  const qc = useQueryClient();
  const q = useQuery(ridersQuery);
  const summaryQ = useQuery(riderShiftSummaryQuery(null, true));
  const [editing, setEditing] = useState<Rider | "new" | null>(null);

  const summaryById = new Map(
    (summaryQ.data ?? []).filter((r) => r.rider_id).map((r) => [r.rider_id!, r]),
  );

  const toggleActive = async (r: Rider, next: boolean) => {
    const { error } = await supabase
      .from("riders")
      .update({ is_active: next, updated_at: new Date().toISOString() })
      .eq("id", r.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(next ? `${r.name} activated` : `${r.name} deactivated`);
    qc.invalidateQueries({ queryKey: ["riders"] });
  };

  const riders = q.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Delivery Riders
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Manage delivery riders, active availability, and current shift deliveries
          </p>
        </div>
        <Button onClick={() => setEditing("new")} className="font-semibold">
          <Plus className="h-4 w-4" /> Add Rider
        </Button>
      </div>

      <Panel
        title="Riders Directory"
        subtitle="Deactivating a rider hides them from new assignments without changing past order records"
        icon={Bike}
      >
        {q.isLoading ? (
          <Loading label="Loading riders..." />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : !riders.length ? (
          <Empty icon={Bike}>
            No riders added yet. Click &ldquo;Add Rider&rdquo; to create one.
          </Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {riders.map((r) => {
              const stats = summaryById.get(r.id);
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
                          <Bike className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-foreground">
                            {r.name}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span>{r.phone}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditing(r)}
                        aria-label={`Edit ${r.name}`}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-surface/60 p-2.5 text-xs">
                      <div>
                        <p className="text-[11px] text-muted-foreground">Shift Deliveries</p>
                        <p className="font-bold tabular-nums text-foreground">
                          {stats?.total_deliveries ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">COD Collected</p>
                        <p className="font-bold tabular-nums text-foreground">
                          {formatRs(stats?.cod_collected ?? 0)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
                    <span className="text-xs font-medium text-muted-foreground">
                      {r.is_active ? "Active" : "Inactive"}
                    </span>
                    <Toggle
                      on={r.is_active}
                      onChange={(next) => toggleActive(r, next)}
                      label={r.is_active ? "Active" : "Inactive"}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {editing && (
        <RiderDialog
          rider={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ["riders"] });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function RiderDialog({
  rider,
  onClose,
  onSaved,
}: {
  rider: Rider | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(rider?.name ?? "");
  const [phone, setPhone] = useState(rider?.phone ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const n = name.trim();
    const p = phone.trim();
    if (n.length < 2) {
      toast.error("Please enter rider name (at least 2 characters).");
      return;
    }
    if (p.length < 7) {
      toast.error("Please enter a valid phone number.");
      return;
    }

    setBusy(true);
    const res = rider
      ? await supabase
          .from("riders")
          .update({ name: n, phone: p, updated_at: new Date().toISOString() })
          .eq("id", rider.id)
      : await supabase.from("riders").insert({ name: n, phone: p });
    setBusy(false);

    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    toast.success(rider ? "Rider updated." : "Rider added.");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display">{rider ? "Edit Rider" : "Add Rider"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div>
            <label className="mb-1 block text-xs font-semibold text-foreground">Rider Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 60))}
              placeholder="e.g. Ali"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-foreground">Phone Number</label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value.slice(0, 20))}
              placeholder="03xx-xxxxxxx"
              inputMode="tel"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy} className="font-semibold">
            {busy ? "Saving..." : "Save Rider"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
