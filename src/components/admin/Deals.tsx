import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Sparkles, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, ErrorBox, Loading, Toggle, rupeesInput } from "./ui";
import { ImagePicker } from "./Menu";

type ADeal = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
};

export function Deals() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-deals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deals")
        .select("id,name,slug,description,price,image_url,is_active,sort_order")
        .order("sort_order");
      if (error) throw error;
      return data as ADeal[];
    },
  });

  const [edit, setEdit] = useState<ADeal | "new" | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-deals"] });
    qc.invalidateQueries({ queryKey: ["deals"] });
  };

  const quick = async (id: string, patch: Partial<ADeal>, msg: string) => {
    const { error } = await supabase.from("deals").update(patch).eq("id", id);
    if (error) {
      toast.error("Unable to update deal. Please try again.");
      return;
    }
    toast.success(msg);
    refresh();
  };

  if (q.isLoading) return <Loading label="Loading deals..." />;
  if (q.error) return <ErrorBox error={q.error} />;

  const deals = q.data ?? [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Special Deals & Bundles
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Configure combo offers, family deals, and promotional pricing visible in POS & Website
          </p>
        </div>
        <Button
          onClick={() => setEdit("new")}
          className="gap-1.5 bg-primary font-bold text-primary-foreground shadow-xs"
        >
          <Plus className="h-4 w-4" />
          <span>Add Deal</span>
        </Button>
      </div>

      {/* Deals Grid */}
      {!deals.length ? (
        <Empty icon={Sparkles}>
          No deals created yet. Click "Add Deal" to build your first promotional package.
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {deals.map((d) => (
            <div
              key={d.id}
              className={`flex flex-col justify-between rounded-2xl border bg-card p-4.5 shadow-xs transition-all hover:shadow-sm ${
                d.is_active ? "border-border/80" : "border-border/50 opacity-75"
              }`}
            >
              <div>
                <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-xl bg-surface">
                  <img
                    src={dealImage(d.image_url, d.name, d.description)}
                    alt={d.name}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  <div className="absolute right-2.5 top-2.5">
                    <Toggle
                      on={d.is_active}
                      label={d.is_active ? "Active" : "Inactive"}
                      onChange={(v) =>
                        quick(d.id, { is_active: v }, v ? "Deal activated" : "Deal deactivated")
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-foreground">{d.name}</h3>
                    <span className="font-display text-base font-bold tabular-nums text-primary-text">
                      {formatRs(d.price)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                    {d.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Order: #{d.sort_order}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEdit(d)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Deal Dialog */}
      {edit && (
        <DealDialog
          deal={edit === "new" ? null : edit}
          nextOrder={Math.max(0, ...deals.map((d) => d.sort_order)) + 10}
          onClose={() => setEdit(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

function DealDialog({
  deal,
  nextOrder,
  onClose,
  onSaved,
}: {
  deal: ADeal | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    name: deal?.name ?? "",
    description: deal?.description ?? "",
    price: deal ? String(deal.price) : "",
    sort_order: String(deal?.sort_order ?? nextOrder),
    image_url: deal?.image_url ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const save = async () => {
    if (busy) return;
    if (f.name.trim().length < 2 || f.description.trim().length < 3 || f.price === "") {
      toast.error("Name, what's included and price are required.");
      return;
    }
    setBusy(true);
    const row = {
      name: f.name.trim(),
      description: f.description.trim(),
      price: Number(f.price),
      sort_order: Number(f.sort_order) || 0,
      image_url: f.image_url || null,
    };
    const { error } = deal
      ? await supabase.from("deals").update(row).eq("id", deal.id)
      : await supabase.from("deals").insert({
          ...row,
          slug: `${row.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 6)}`,
        });
    setBusy(false);
    if (error) {
      toast.error("Unable to save deal. Please try again.");
      return;
    }
    toast.success(deal ? "Deal updated successfully." : "Deal added.");
    onSaved();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">
            {deal ? `Edit ${deal.name}` : "Create New Deal"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <ImagePicker
            value={f.image_url}
            fallback={dealImage(null, f.name, f.description)}
            folder="deals"
            uploading={uploading}
            setUploading={setUploading}
            onChange={(url) => setF({ ...f, image_url: url })}
          />

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-muted-foreground uppercase">Deal Title</Label>
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              placeholder="e.g. Family Feast Deal 1"
              maxLength={60}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-muted-foreground uppercase">
              What's Included
            </Label>
            <Textarea
              value={f.description}
              onChange={(e) => setF({ ...f, description: e.target.value })}
              placeholder="e.g. 1 Large Pizza, 1 Regular Garlic Bread, 1.5L Soft Drink"
              rows={2}
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Price (Rs.)
              </Label>
              <Input
                value={f.price}
                onChange={(e) => setF({ ...f, price: rupeesInput(e.target.value) })}
                placeholder="0"
                inputMode="numeric"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Display Order
              </Label>
              <Input
                value={f.sort_order}
                onChange={(e) => setF({ ...f, sort_order: e.target.value.replace(/\D/g, "") })}
                inputMode="numeric"
              />
            </div>
          </div>

          <Button className="w-full font-bold" onClick={save} disabled={busy || uploading}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <span>{deal ? "Save Changes" : "Create Deal"}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
