import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, MapPin, Store, Megaphone, Plus, Save, Phone, Clock, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs, type Announcement, type ShopInfo } from "@/lib/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Empty, ErrorBox, Loading, Panel, Toggle, rupeesInput } from "./ui";

type AArea = {
  id: string;
  name: string;
  fee: number;
  is_active: boolean;
  sort_order: number;
};

export function Areas() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-areas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("delivery_areas")
        .select("id,name,fee,is_active,sort_order")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data as AArea[];
    },
  });

  const [name, setName] = useState("");
  const [fee, setFee] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-areas"] });
    qc.invalidateQueries({ queryKey: ["areas"] });
  };

  const update = async (id: string, patch: Partial<AArea>, msg: string) => {
    const { error } = await supabase.from("delivery_areas").update(patch).eq("id", id);
    if (error) {
      toast.error("Unable to update area. Please try again.");
      return;
    }
    toast.success(msg);
    refresh();
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || name.trim().length < 2 || fee === "") return;
    setBusy(true);
    const { error } = await supabase.from("delivery_areas").insert({
      name: name.trim(),
      fee: Number(fee),
      sort_order: (q.data?.length ?? 0) * 10,
    });
    setBusy(false);
    if (error) {
      toast.error("Unable to add area. Please try again.");
      return;
    }
    toast.success("Delivery area added.");
    setName("");
    setFee("");
    refresh();
  };

  const areas = q.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Delivery Zones & Fees
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Define local delivery coverage areas and standard rider dispatch fees
        </p>
      </div>

      <Panel
        title="Active Delivery Coverage"
        subtitle={`${areas.length} configured neighborhoods`}
        icon={MapPin}
      >
        {q.isLoading ? (
          <Loading label="Loading delivery zones..." />
        ) : q.error ? (
          <ErrorBox error={q.error} />
        ) : !areas.length ? (
          <Empty icon={MapPin}>
            No delivery zones configured yet. Website orders will be limited to Collection until an
            area is added.
          </Empty>
        ) : (
          <div className="divide-y divide-border/60">
            {areas.map((a) => (
              <AreaRow key={a.id} a={a} onSave={update} />
            ))}
          </div>
        )}

        {/* Add Delivery Area Form */}
        <form
          onSubmit={add}
          className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-dashed border-border p-3.5 bg-surface/50"
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New area name (e.g. DHA Phase 5)"
            maxLength={60}
            className="min-w-48 flex-1"
          />
          <div className="relative w-36">
            <span className="pointer-events-none absolute left-3 top-2.5 text-xs font-semibold text-muted-foreground">
              Rs.
            </span>
            <Input
              value={fee}
              onChange={(e) => setFee(rupeesInput(e.target.value))}
              placeholder="Fee"
              inputMode="numeric"
              className="pl-8"
            />
          </div>
          <Button
            type="submit"
            disabled={busy || name.trim().length < 2 || fee === ""}
            className="gap-1.5 font-bold"
          >
            <Plus className="h-4 w-4" />
            <span>Add Area</span>
          </Button>
        </form>
      </Panel>
    </div>
  );
}

function AreaRow({
  a,
  onSave,
}: {
  a: AArea;
  onSave: (id: string, p: Partial<AArea>, m: string) => void;
}) {
  const [fee, setFee] = useState(String(a.fee));
  const changed = fee !== "" && fee !== String(a.fee);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-44 flex-1">
        <p className="font-display text-sm font-bold text-foreground">{a.name}</p>
        <p className="text-xs text-muted-foreground">
          Current rate: <span className="font-semibold text-foreground">{formatRs(a.fee)}</span>
        </p>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative w-28">
          <span className="pointer-events-none absolute left-2.5 top-2 text-xs font-semibold text-muted-foreground">
            Rs.
          </span>
          <Input
            value={fee}
            onChange={(e) => setFee(rupeesInput(e.target.value))}
            inputMode="numeric"
            className="h-8 pl-7 text-xs font-bold tabular-nums"
            aria-label={`${a.name} fee`}
          />
        </div>

        <Button
          size="sm"
          variant={changed ? "default" : "outline"}
          disabled={!changed}
          onClick={() => onSave(a.id, { fee: Number(fee) }, "Delivery fee updated.")}
          className="h-8 gap-1 text-xs font-bold"
        >
          <Save className="h-3 w-3" />
          <span>Save</span>
        </Button>

        <Toggle
          on={a.is_active}
          label={a.is_active ? "Active" : "Off"}
          onChange={(v) =>
            onSave(a.id, { is_active: v }, v ? "Delivery area active" : "Delivery area turned off")
          }
        />
      </div>
    </div>
  );
}

export function ShopSettings() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("settings")
        .select("key,value")
        .in("key", ["shop", "announcement"]);
      if (error) throw error;
      return {
        shop: data.find((r) => r.key === "shop")?.value as ShopInfo | undefined,
        ann: data.find((r) => r.key === "announcement")?.value as Announcement | undefined,
      };
    },
  });

  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [phones, setPhones] = useState("");
  const [ann, setAnn] = useState<Announcement>({ enabled: false, text: "", subtext: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.data?.shop) {
      setShop(q.data.shop);
      setPhones(q.data.shop.phones.join(", "));
    }
    if (q.data?.ann) {
      setAnn({ subtext: "", ...q.data.ann });
    }
  }, [q.data]);

  if (q.isLoading) return <Loading label="Loading shop configuration..." />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!shop) return <Empty icon={Store}>Shop configuration could not be loaded.</Empty>;

  const save = async () => {
    if (busy) return;
    const ph = phones
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (!shop.name.trim() || !shop.address.trim() || !ph.length) {
      toast.error("Store name, physical address and at least one phone number are required.");
      return;
    }
    setBusy(true);
    const a = await supabase
      .from("settings")
      .update({ value: { ...shop, phones: ph } })
      .eq("key", "shop");
    const b = await supabase.from("settings").update({ value: ann }).eq("key", "announcement");
    setBusy(false);
    if (a.error || b.error) {
      toast.error("Unable to save settings. Please try again.");
      return;
    }
    toast.success("Settings saved successfully.");
    qc.invalidateQueries({ queryKey: ["admin-settings"] });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };

  const field = (
    k: keyof ShopInfo,
    label: string,
    icon?: React.ComponentType<{ className?: string }>,
  ) => {
    const Icon = icon;
    return (
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
          {Icon && <Icon className="h-3.5 w-3.5" />}
          <span>{label}</span>
        </Label>
        <Input
          value={String(shop[k] ?? "")}
          onChange={(e) => setShop({ ...shop, [k]: e.target.value })}
        />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Shop Configuration & Hours
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Manage branch metadata, public hotline numbers, online ordering status, and website
          notices
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Store Profile */}
        <Panel
          title="Store Details & Operations"
          subtitle="Customer-facing store profile & order availability"
          icon={Store}
        >
          <div className="space-y-3.5 pt-1">
            {field("name", "Shop Brand Name", Store)}
            {field("address", "Physical Branch Address", MapPin)}

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase">
                <Phone className="h-3.5 w-3.5" />
                <span>Hotline Phone Numbers (comma separated)</span>
              </Label>
              <Input
                value={phones}
                onChange={(e) => setPhones(e.target.value)}
                placeholder="0300-1234567, 0321-7654321"
              />
            </div>

            {field("whatsapp", "WhatsApp Direct Order Link", Phone)}
            {field("email", "Business Email Address", Mail)}
            {field("hours", "Store Operating Hours", Clock)}

            <div className="flex items-center justify-between rounded-xl border border-border/80 bg-surface/50 p-3">
              <div>
                <p className="text-xs font-bold text-foreground">Online Website Orders</p>
                <p className="text-[11px] text-muted-foreground">
                  Allow guests to place delivery/takeaway orders online
                </p>
              </div>
              <Toggle
                on={shop.accepting_orders}
                label={shop.accepting_orders ? "Taking Orders" : "Paused"}
                onChange={(v) => setShop({ ...shop, accepting_orders: v })}
              />
            </div>
          </div>
        </Panel>

        {/* Website Announcement Banner */}
        <Panel
          title="Website Announcement Banner"
          subtitle="Top banner broadcasted across all public customer pages"
          icon={Megaphone}
        >
          <div className="space-y-3.5 pt-1">
            <div className="flex items-center justify-between rounded-xl border border-border/80 bg-surface/50 p-3">
              <div>
                <p className="text-xs font-bold text-foreground">Free Delivery Offer</p>
                <p className="text-[11px] text-muted-foreground">
                  Shows "Free delivery" across the website. Remember to confirm Rs. 0 delivery fees
                  on orders while this is on.
                </p>
              </div>
              <Toggle
                on={ann.free_delivery === true}
                label={ann.free_delivery === true ? "On" : "Off"}
                onChange={(v) => setAnn({ ...ann, free_delivery: v })}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/80 bg-surface/50 p-3">
              <div>
                <p className="text-xs font-bold text-foreground">Banner Visibility</p>
                <p className="text-[11px] text-muted-foreground">
                  Display highlight banner above navigation bar
                </p>
              </div>
              <Toggle
                on={ann.enabled}
                label={ann.enabled ? "Visible" : "Hidden"}
                onChange={(v) => setAnn({ ...ann, enabled: v })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Headline Banner Message
              </Label>
              <Input
                value={ann.text}
                onChange={(e) => setAnn({ ...ann, text: e.target.value })}
                placeholder="e.g. 20% Off on all Large Pizzas this weekend!"
                maxLength={120}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-muted-foreground uppercase">
                Subtext / Coupon Note (Optional)
              </Label>
              <Input
                value={ann.subtext ?? ""}
                onChange={(e) => setAnn({ ...ann, subtext: e.target.value })}
                placeholder="e.g. Use code YUMMY at checkout · Valid till midnight"
                maxLength={160}
              />
            </div>

            {/* Live Banner Preview */}
            <div className="mt-4 rounded-xl border border-border/80 bg-surface/40 p-3">
              <p className="mb-2 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Live Preview
              </p>
              <div className="rounded-lg bg-primary/10 border border-primary/20 p-2.5 text-center">
                <p className="font-display text-xs font-bold text-primary-text">
                  {ann.text || "Your headline announcement text will appear here"}
                </p>
                {ann.subtext && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{ann.subtext}</p>
                )}
              </div>
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-2">
          <Button onClick={save} disabled={busy} className="w-full sm:w-auto font-bold gap-2">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4" />
            <span>Save All Settings</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
