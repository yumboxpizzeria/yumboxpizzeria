import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, ErrorBox, Loading, Panel, Toggle, rupeesInput } from "./ui";
import { ImagePicker } from "./Menu";

type ADeal = { id: string; name: string; slug: string; description: string; price: number; image_url: string | null; is_active: boolean; sort_order: number };

export function Deals() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-deals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("deals").select("id,name,slug,description,price,image_url,is_active,sort_order").order("sort_order");
      if (error) throw error; return data as ADeal[];
    },
  });
  const [edit, setEdit] = useState<ADeal | "new" | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-deals"] }); qc.invalidateQueries({ queryKey: ["deals"] }); };
  const quick = async (id: string, patch: Partial<ADeal>, msg: string) => {
    const { error } = await supabase.from("deals").update(patch).eq("id", id);
    if (error) { toast.error("Unable to update deal. Please try again."); return; }
    toast.success(msg); refresh();
  };
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return (
    <Panel title="Deals" action={<Button size="sm" onClick={() => setEdit("new")}>Add deal</Button>}>
      {!q.data!.length ? <Empty>No deals yet.</Empty> : (
        <ul className="divide-y divide-border">
          {q.data!.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <img src={dealImage(d.image_url)} alt="" className="h-12 w-12 rounded-lg bg-surface object-cover" />
              <div className="min-w-40 flex-1"><p className="font-semibold">{d.name}</p><p className="line-clamp-1 text-xs text-muted-foreground">{d.description}</p></div>
              <span className="font-semibold text-primary">{formatRs(d.price)}</span>
              <Toggle on={d.is_active} label={d.is_active ? "Active" : "Inactive"} onChange={(v) => quick(d.id, { is_active: v }, v ? "Deal is active" : "Deal is inactive")} />
              <Button size="sm" variant="outline" onClick={() => setEdit(d)}>Edit</Button>
            </li>
          ))}
        </ul>
      )}
      {edit && <DealDialog deal={edit === "new" ? null : edit} nextOrder={Math.max(0, ...q.data!.map((d) => d.sort_order)) + 10} onClose={() => setEdit(null)} onSaved={refresh} />}
    </Panel>
  );
}

function DealDialog({ deal, nextOrder, onClose, onSaved }: { deal: ADeal | null; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: deal?.name ?? "", description: deal?.description ?? "", price: deal ? String(deal.price) : "", sort_order: String(deal?.sort_order ?? nextOrder), image_url: deal?.image_url ?? "" });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const save = async () => {
    if (busy) return;
    if (f.name.trim().length < 2 || f.description.trim().length < 3 || f.price === "") { toast.error("Name, what's included and price are required."); return; }
    setBusy(true);
    const row = { name: f.name.trim(), description: f.description.trim(), price: Number(f.price), sort_order: Number(f.sort_order) || 0, image_url: f.image_url || null };
    const { error } = deal ? await supabase.from("deals").update(row).eq("id", deal.id)
      : await supabase.from("deals").insert({ ...row, slug: `${row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 6)}` });
    setBusy(false);
    if (error) { toast.error("Unable to save deal. Please try again."); return; }
    toast.success(deal ? "Deal updated successfully." : "Deal added."); onSaved(); onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display normal-case">{deal ? `Edit ${deal.name}` : "Add deal"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <ImagePicker value={f.image_url} fallback={dealImage(null)} folder="deals" uploading={uploading} setUploading={setUploading} onChange={(url) => setF({ ...f, image_url: url })} />
          <div className="space-y-1"><Label>Deal name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} /></div>
          <div className="space-y-1"><Label>What's included</Label><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} maxLength={300} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Price (Rs.)</Label><Input value={f.price} onChange={(e) => setF({ ...f, price: rupeesInput(e.target.value) })} inputMode="numeric" /></div>
            <div className="space-y-1"><Label>Display order</Label><Input value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value.replace(/\D/g, "") })} inputMode="numeric" /></div>
          </div>
          <Button className="w-full" onClick={save} disabled={busy || uploading}>{busy && <Loader2 className="animate-spin" />} Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
