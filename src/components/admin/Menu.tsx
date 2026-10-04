import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { imageFor } from "@/lib/images";
import { uploadMenuImage } from "@/lib/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, ErrorBox, Loading, Panel, Toggle, rupeesInput } from "./ui";

type AVariant = { id: string; name: string; price: number; sort_order: number };
type AProduct = { id: string; category_id: string; name: string; description: string | null; image_url: string | null; base_price: number | null; is_active: boolean; sort_order: number; product_variants: AVariant[] };
type ACat = { id: string; name: string; slug: string; sort_order: number; is_active: boolean };

const invalidateMenu = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["admin-menu"] });
  qc.invalidateQueries({ queryKey: ["menu"] });
};

export function Menu() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-menu"],
    queryFn: async () => {
      const [c, p, m] = await Promise.all([
        supabase.from("categories").select("id,name,slug,sort_order,is_active").order("sort_order"),
        supabase.from("products").select("id,category_id,name,description,image_url,base_price,is_active,sort_order,product_variants(id,name,price,sort_order)").order("sort_order"),
        supabase.from("modifiers").select("id,name,modifier_options(id,name,price,sort_order)"),
      ]);
      if (c.error) throw c.error; if (p.error) throw p.error; if (m.error) throw m.error;
      return { cats: c.data as ACat[], prods: p.data as AProduct[], mods: m.data };
    },
  });
  const [edit, setEdit] = useState<AProduct | "new" | null>(null);
  const [catId, setCatId] = useState<string | null>(null);

  const quick = async (id: string, patch: { is_active: boolean }, msg: string) => {
    const { error } = await supabase.from("products").update(patch).eq("id", id);
    if (error) { toast.error("Unable to update product. Please try again."); return; }
    toast.success(msg); invalidateMenu(qc);
  };

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const { cats, prods, mods } = q.data!;
  const activeCat = catId ?? cats[0]?.id ?? null;
  const list = prods.filter((p) => p.category_id === activeCat);

  return (
    <div className="space-y-4">
      <Categories cats={cats} active={activeCat} onPick={setCatId} />
      <Panel title={`Items — ${cats.find((c) => c.id === activeCat)?.name ?? ""}`} action={<Button size="sm" onClick={() => setEdit("new")}>Add item</Button>}>
        {list.length === 0 ? <Empty>No items in this category.</Empty> : (
          <ul className="divide-y divide-border">
            {list.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <img src={imageFor(p.image_url, cats.find((c) => c.id === p.category_id)?.slug)} alt="" className="h-12 w-12 rounded-lg bg-surface object-contain" />
                <div className="min-w-40 flex-1">
                  <p className="font-semibold">{p.name} {!p.is_active && <span className="text-xs font-normal text-muted-foreground">(hidden)</span>}</p>
                  <p className="text-xs text-muted-foreground">{p.product_variants.length ? p.product_variants.sort((a, b) => a.sort_order - b.sort_order).map((v) => `${v.name} ${formatRs(v.price)}`).join(" · ") : p.base_price != null ? formatRs(p.base_price) : "No price"}</p>
                </div>
                <Toggle on={p.is_active} label={p.is_active ? "Active" : "Inactive"} onChange={(v) => quick(p.id, { is_active: v }, v ? `${p.name} is active` : `${p.name} is inactive`)} />
                <Button size="sm" variant="outline" onClick={() => setEdit(p)}>Edit</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Extras (add-ons)">
        {mods.length === 0 ? <Empty>No extras set up.</Empty> : mods.map((m) => (
          <div key={m.id} className="mb-3">
            <p className="mb-1 text-sm font-semibold">{m.name}</p>
            <ul className="divide-y divide-border">{[...m.modifier_options].sort((a, b) => a.sort_order - b.sort_order).map((o) => <OptionRow key={o.id} o={o} />)}</ul>
          </div>
        ))}
      </Panel>
      {edit && <ProductDialog product={edit === "new" ? null : edit} categoryId={activeCat!} cats={cats} onClose={() => setEdit(null)} />}
    </div>
  );
}

function OptionRow({ o }: { o: { id: string; name: string; price: number } }) {
  const qc = useQueryClient();
  const [price, setPrice] = useState(String(o.price));
  const save = async (patch: { price: number }) => {
    const { error } = await supabase.from("modifier_options").update(patch).eq("id", o.id);
    if (error) { toast.error("Unable to update extra. Please try again."); return; }
    toast.success("Extra updated successfully."); invalidateMenu(qc);
  };
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <span className="min-w-32 flex-1 text-sm">{o.name}</span>
      <Input value={price} onChange={(e) => setPrice(rupeesInput(e.target.value))} className="h-8 w-24" inputMode="numeric" aria-label={`${o.name} price`} />
      <Button size="sm" variant="outline" disabled={price === String(o.price) || price === ""} onClick={() => save({ price: Number(price) })}>Save</Button>
    </li>
  );
}

function Categories({ cats, active, onPick }: { cats: ACat[]; active: string | null; onPick: (id: string) => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (id: string | null, patch: Partial<ACat>) => {
    setBusy(true);
    const { error } = id ? await supabase.from("categories").update(patch).eq("id", id)
      : await supabase.from("categories").insert({ name: patch.name!, slug: patch.slug!, sort_order: patch.sort_order ?? 0 });
    setBusy(false);
    if (error) { toast.error(error.message.includes("duplicate") ? "A category with this name already exists." : "Unable to save category. Please try again."); return false; }
    toast.success(id ? "Category updated." : "Category added."); invalidateMenu(qc); return true;
  };
  const move = (c: ACat, dir: -1 | 1) => save(c.id, { sort_order: c.sort_order + dir * 15 });
  return (
    <Panel title="Categories">
      <div className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <div key={c.id} className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${c.id === active ? "border-primary bg-primary/5" : "border-border"}`}>
            <button type="button" className="px-1 text-sm font-semibold" onClick={() => onPick(c.id)}>{c.name}{!c.is_active && " (hidden)"}</button>
            <button type="button" aria-label="Move left" className="px-1 text-xs text-muted-foreground" onClick={() => move(c, -1)}>◀</button>
            <button type="button" aria-label="Move right" className="px-1 text-xs text-muted-foreground" onClick={() => move(c, 1)}>▶</button>
            <Toggle on={c.is_active} label={c.is_active ? "On" : "Off"} onChange={(v) => save(c.id, { is_active: v })} />
            <button type="button" className="px-1 text-xs text-primary underline" onClick={() => { const n = prompt("Rename category", c.name)?.trim(); if (n) save(c.id, { name: n }); }}>Rename</button>
          </div>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={async (e) => {
        e.preventDefault(); const n = name.trim(); if (n.length < 2) return;
        const slug = n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (await save(null, { name: n, slug, sort_order: Math.max(0, ...cats.map((c) => c.sort_order)) + 10 })) setName("");
      }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" className="max-w-xs" maxLength={40} />
        <Button type="submit" variant="outline" disabled={busy}>Add category</Button>
      </form>
    </Panel>
  );
}

function ProductDialog({ product, categoryId, cats, onClose }: { product: AProduct | null; categoryId: string; cats: ACat[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: product?.name ?? "", description: product?.description ?? "", category_id: product?.category_id ?? categoryId,
    base_price: product?.base_price != null ? String(product.base_price) : "", sort_order: String(product?.sort_order ?? 0), image_url: product?.image_url ?? "",
  });
  const [variants, setVariants] = useState(() => (product?.product_variants ?? []).sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ ...v, priceS: String(v.price) })));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const slugCat = cats.find((c) => c.id === f.category_id)?.slug ?? "";

  const save = async () => {
    if (busy) return;
    if (f.name.trim().length < 2) { toast.error("Please enter a name."); return; }
    if (!variants.length && f.base_price === "") { toast.error("Please enter a price."); return; }
    if (variants.some((v) => v.priceS === "")) { toast.error("Every size needs a price."); return; }
    setBusy(true);
    const row = {
      name: f.name.trim(), description: f.description.trim() || null, category_id: f.category_id,
      base_price: variants.length ? null : Number(f.base_price), sort_order: Number(f.sort_order) || 0, image_url: f.image_url || null,
    };
    let id = product?.id;
    if (id) {
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) { setBusy(false); toast.error("Unable to update product. Please try again."); return; }
    } else {
      const slug = `${row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase.from("products").insert({ ...row, slug }).select("id").single();
      if (error) { setBusy(false); toast.error("Unable to add product. Please try again."); return; }
      id = data.id;
    }
    for (const v of variants) {
      if (v.price !== Number(v.priceS) || !product) {
        const { error } = await supabase.from("product_variants").update({ price: Number(v.priceS) }).eq("id", v.id);
        if (error) { setBusy(false); toast.error("Unable to update a size price."); return; }
      }
    }
    setBusy(false);
    toast.success(product ? "Product updated successfully." : "Product added.");
    invalidateMenu(qc); onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display normal-case">{product ? `Edit ${product.name}` : "Add item"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <ImagePicker value={f.image_url} fallback={imageFor(null, slugCat)} folder="products" uploading={uploading} setUploading={setUploading} onChange={(url) => setF({ ...f, image_url: url })} />
          <div className="space-y-1"><Label>Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></div>
          <div className="space-y-1"><Label>Description</Label><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} maxLength={300} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Category</Label>
              <select value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })} className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm">
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Display order</Label><Input value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value.replace(/\D/g, "") })} inputMode="numeric" /></div>
          </div>
          {variants.length ? (
            <div className="space-y-2"><Label>Sizes & prices (Rs.)</Label>
              {variants.map((v) => (
                <div key={v.id} className="flex items-center gap-2">
                  <span className="w-24 text-sm">{v.name}</span>
                  <Input value={v.priceS} onChange={(e) => setVariants((vs) => vs.map((x) => x.id === v.id ? { ...x, priceS: rupeesInput(e.target.value) } : x))} inputMode="numeric" className="w-28" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1"><Label>Price (Rs.)</Label><Input value={f.base_price} onChange={(e) => setF({ ...f, base_price: rupeesInput(e.target.value) })} inputMode="numeric" className="w-32" /></div>
          )}
          <p className="text-xs text-muted-foreground">Price changes apply to new orders only. Past orders keep the price they were placed at.</p>
          <Button className="w-full" onClick={save} disabled={busy || uploading}>{busy && <Loader2 className="animate-spin" />} Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ImagePicker({ value, fallback, folder, onChange, uploading, setUploading }: { value: string; fallback: string; folder: "products" | "deals"; onChange: (url: string) => void; uploading: boolean; setUploading: (b: boolean) => void }) {
  return (
    <div className="flex items-center gap-3">
      <img src={value || fallback} alt="" className="h-20 w-20 rounded-lg bg-surface object-contain" />
      <div className="space-y-1.5">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary">
          {uploading && <Loader2 className="h-4 w-4 animate-spin" />} {value ? "Replace photo" : "Upload photo"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={async (e) => {
            const file = e.target.files?.[0]; e.target.value = "";
            if (!file) return;
            setUploading(true);
            try { onChange(await uploadMenuImage(file, folder)); toast.success("Photo uploaded — press Save to apply."); }
            catch (err) { toast.error((err as Error).message); }
            finally { setUploading(false); }
          }} />
        </label>
        {value && <button type="button" className="block text-xs text-destructive underline" onClick={() => onChange("")}>Remove photo</button>}
        <p className="text-xs text-muted-foreground">JPG, PNG or WEBP, up to 5 MB.</p>
      </div>
    </div>
  );
}
