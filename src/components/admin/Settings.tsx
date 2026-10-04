import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs, type Announcement, type ShopInfo } from "@/lib/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Empty, ErrorBox, Loading, Panel, Toggle, rupeesInput } from "./ui";

type AArea = { id: string; name: string; fee: number; is_active: boolean; sort_order: number };

export function Areas() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-areas"],
    queryFn: async () => { const { data, error } = await supabase.from("delivery_areas").select("id,name,fee,is_active,sort_order").order("sort_order").order("name"); if (error) throw error; return data as AArea[]; },
  });
  const [name, setName] = useState(""); const [fee, setFee] = useState(""); const [busy, setBusy] = useState(false);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-areas"] }); qc.invalidateQueries({ queryKey: ["areas"] }); };
  const update = async (id: string, patch: Partial<AArea>, msg: string) => {
    const { error } = await supabase.from("delivery_areas").update(patch).eq("id", id);
    if (error) { toast.error("Unable to update area. Please try again."); return; }
    toast.success(msg); refresh();
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || name.trim().length < 2 || fee === "") return;
    setBusy(true);
    const { error } = await supabase.from("delivery_areas").insert({ name: name.trim(), fee: Number(fee), sort_order: (q.data?.length ?? 0) * 10 });
    setBusy(false);
    if (error) { toast.error("Unable to add area. Please try again."); return; }
    toast.success("Delivery area added."); setName(""); setFee(""); refresh();
  };
  return (
    <Panel title="Delivery areas & fees">
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data!.length ? (
        <Empty>No delivery areas configured yet. Customers can only choose Collection until you add one.</Empty>
      ) : (
        <ul className="divide-y divide-border">{q.data!.map((a) => <AreaRow key={a.id} a={a} onSave={update} />)}</ul>
      )}
      <form onSubmit={add} className="mt-4 flex flex-wrap gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Area name" maxLength={60} className="max-w-xs" />
        <Input value={fee} onChange={(e) => setFee(rupeesInput(e.target.value))} placeholder="Fee (Rs.)" inputMode="numeric" className="w-32" />
        <Button type="submit" disabled={busy}>Add area</Button>
      </form>
    </Panel>
  );
}

function AreaRow({ a, onSave }: { a: AArea; onSave: (id: string, p: Partial<AArea>, m: string) => void }) {
  const [fee, setFee] = useState(String(a.fee));
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <span className="min-w-32 flex-1 font-semibold">{a.name}</span>
      <span className="text-xs text-muted-foreground">Now {formatRs(a.fee)}</span>
      <Input value={fee} onChange={(e) => setFee(rupeesInput(e.target.value))} inputMode="numeric" className="h-8 w-24" aria-label={`${a.name} fee`} />
      <Button size="sm" variant="outline" disabled={fee === "" || fee === String(a.fee)} onClick={() => onSave(a.id, { fee: Number(fee) }, "Delivery fee updated.")}>Save</Button>
      <Toggle on={a.is_active} label={a.is_active ? "Active" : "Off"} onChange={(v) => onSave(a.id, { is_active: v }, v ? "Area turned on" : "Area turned off")} />
    </li>
  );
}

export function ShopSettings() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("key,value").in("key", ["shop", "announcement"]);
      if (error) throw error;
      return { shop: data.find((r) => r.key === "shop")?.value as ShopInfo | undefined, ann: data.find((r) => r.key === "announcement")?.value as Announcement | undefined };
    },
  });
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [phones, setPhones] = useState("");
  const [ann, setAnn] = useState<Announcement>({ enabled: false, text: "", subtext: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data?.shop) { setShop(q.data.shop); setPhones(q.data.shop.phones.join(", ")); }
    if (q.data?.ann) setAnn({ subtext: "", ...q.data.ann });
  }, [q.data]);

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!shop) return <Empty>Shop details are missing.</Empty>;

  const save = async () => {
    if (busy) return;
    const ph = phones.split(",").map((p) => p.trim()).filter(Boolean);
    if (!shop.name.trim() || !shop.address.trim() || !ph.length) { toast.error("Name, address and at least one phone are required."); return; }
    setBusy(true);
    const a = await supabase.from("settings").update({ value: { ...shop, phones: ph } }).eq("key", "shop");
    const b = await supabase.from("settings").update({ value: ann }).eq("key", "announcement");
    setBusy(false);
    if (a.error || b.error) { toast.error("Unable to save settings. Please try again."); return; }
    toast.success("Settings saved."); qc.invalidateQueries({ queryKey: ["admin-settings"] }); qc.invalidateQueries({ queryKey: ["settings"] });
  };
  const field = (k: keyof ShopInfo, label: string) => (
    <div className="space-y-1"><Label>{label}</Label><Input value={String(shop[k] ?? "")} onChange={(e) => setShop({ ...shop, [k]: e.target.value })} /></div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Shop details">
        <div className="space-y-3">
          {field("name", "Shop name")}
          {field("address", "Address")}
          <div className="space-y-1"><Label>Phone numbers (comma separated)</Label><Input value={phones} onChange={(e) => setPhones(e.target.value)} /></div>
          {field("whatsapp", "WhatsApp link")}
          {field("email", "Email")}
          {field("hours", "Opening hours")}
          <div className="flex items-center gap-2"><Toggle on={shop.accepting_orders} label={shop.accepting_orders ? "Taking online orders" : "Online orders paused"} onChange={(v) => setShop({ ...shop, accepting_orders: v })} /></div>
        </div>
      </Panel>
      <Panel title="Website announcement banner">
        <div className="space-y-3">
          <Toggle on={ann.enabled} label={ann.enabled ? "Showing on website" : "Hidden"} onChange={(v) => setAnn({ ...ann, enabled: v })} />
          <div className="space-y-1"><Label>Headline</Label><Input value={ann.text} onChange={(e) => setAnn({ ...ann, text: e.target.value })} maxLength={120} /></div>
          <div className="space-y-1"><Label>Small text</Label><Input value={ann.subtext ?? ""} onChange={(e) => setAnn({ ...ann, subtext: e.target.value })} maxLength={160} /></div>
        </div>
      </Panel>
      <div className="lg:col-span-2"><Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save settings</Button></div>
    </div>
  );
}
