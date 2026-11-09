import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Search,
  Pencil,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  FolderTree,
  UtensilsCrossed,
  Sparkles,
  Check,
  X,
  Filter,
  Save,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { imageFor } from "@/lib/images";
import { uploadMenuImage } from "@/lib/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Empty, ErrorBox, Loading, Panel, Toggle, rupeesInput } from "./ui";
import { cn } from "@/lib/utils";

type AVariant = { id: string; name: string; price: number; sort_order: number; isNew?: boolean };
type AProduct = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number | null;
  is_active: boolean;
  sort_order: number;
  product_variants: AVariant[];
};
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
        supabase
          .from("products")
          .select(
            "id,category_id,name,description,image_url,base_price,is_active,sort_order,product_variants(id,name,price,sort_order)",
          )
          .order("sort_order"),
        supabase.from("modifiers").select("id,name,modifier_options(id,name,price,sort_order)"),
      ]);
      if (c.error) throw c.error;
      if (p.error) throw p.error;
      if (m.error) throw m.error;
      return { cats: c.data as ACat[], prods: p.data as AProduct[], mods: m.data };
    },
  });

  const [editProduct, setEditProduct] = useState<AProduct | "new" | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<ACat | null>(null);
  const [toggleBusyId, setToggleBusyId] = useState<string | null>(null);

  const quickToggleProduct = async (id: string, patch: { is_active: boolean }, msg: string) => {
    setToggleBusyId(id);
    const { error } = await supabase.from("products").update(patch).eq("id", id);
    setToggleBusyId(null);
    if (error) {
      toast.error("Unable to update product. Please try again.");
      return;
    }
    toast.success(msg);
    invalidateMenu(qc);
  };

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;

  const { cats, prods, mods } = q.data!;

  // Default to first category if none selected
  const activeCatId = selectedCatId ?? cats[0]?.id ?? null;
  const currentCategory = cats.find((c) => c.id === activeCatId);

  // Compute accurate real-time stats
  const totalCats = cats.length;
  const activeCatsCount = cats.filter((c) => c.is_active).length;
  const totalProducts = prods.length;
  const activeProductsCount = prods.filter((p) => p.is_active).length;

  const itemCountByCat = prods.reduce<Record<string, number>>((acc, p) => {
    acc[p.category_id] = (acc[p.category_id] || 0) + 1;
    return acc;
  }, {});

  // Filter products for the active category + search query + status
  const categoryProducts = prods.filter((p) => p.category_id === activeCatId);

  const filteredProducts = categoryProducts.filter((p) => {
    const matchesSearch =
      searchQuery === "" ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && p.is_active) ||
      (statusFilter === "hidden" && !p.is_active);

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-heading">
              Menu Management
            </h1>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary-text">
              Operations
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Manage live categories, products, multi-size pricing, availability, and pizza extras.
          </p>

          {/* Accurate Real-Data Stat Counters */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 font-medium text-foreground border border-border/60">
              <FolderTree className="h-3.5 w-3.5 text-primary-text" />
              <span>
                <strong>{totalCats}</strong> Categories ({activeCatsCount} Active)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 font-medium text-foreground border border-border/60">
              <UtensilsCrossed className="h-3.5 w-3.5 text-primary-text" />
              <span>
                <strong>{totalProducts}</strong> Items ({activeProductsCount} Active)
              </span>
            </span>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAddCatModal(true)}
            className="h-10 px-3.5 font-semibold"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Category
          </Button>
          <Button
            size="sm"
            onClick={() => setEditProduct("new")}
            className="h-10 px-4 font-semibold shadow-xs"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Item
          </Button>
        </div>
      </div>

      {/* Main 2-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Categories Manager (4 cols on lg) */}
        <div className="lg:col-span-4 space-y-4">
          <CategoryManager
            cats={cats}
            activeId={activeCatId}
            itemCounts={itemCountByCat}
            onSelect={setSelectedCatId}
            onOpenAdd={() => setShowAddCatModal(true)}
            onOpenEdit={setEditingCat}
          />
        </div>

        {/* Right Column: Products in Category (8 cols on lg) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            {/* Category Header & Filter Controls */}
            <div className="p-4 sm:p-5 border-b border-border/80 bg-surface/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-foreground">
                      {currentCategory?.name ?? "Select Category"}
                    </h2>
                    {!currentCategory?.is_active && (
                      <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {categoryProducts.length} {categoryProducts.length === 1 ? "item" : "items"} in
                    this category
                  </p>
                </div>

                <Button
                  size="sm"
                  onClick={() => setEditProduct("new")}
                  className="h-9 px-3.5 font-semibold"
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Add to{" "}
                  {currentCategory?.name || "Category"}
                </Button>
              </div>

              {/* Search & Filter Bar */}
              <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search items by name..."
                    className="h-9 pl-9 pr-8 text-xs bg-card"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-semibold text-muted-foreground hidden sm:inline">
                    Status:
                  </span>
                  {(["all", "active", "hidden"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={cn(
                        "h-8 rounded-lg px-2.5 text-xs font-semibold capitalize transition-colors cursor-pointer",
                        statusFilter === st
                          ? "bg-primary-cta text-white"
                          : "bg-card border border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Product List Content */}
            <div className="p-0">
              {filteredProducts.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-semibold text-foreground">No menu items found</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {searchQuery
                      ? "Try searching with a different term or clear the filter."
                      : "Add the first item to this category."}
                  </p>
                  {searchQuery ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 text-xs"
                      onClick={() => setSearchQuery("")}
                    >
                      Clear Search
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="mt-3 text-xs"
                      onClick={() => setEditProduct("new")}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add First Item
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-border/80">
                  {filteredProducts.map((p) => {
                    const sortedVariants = [...p.product_variants].sort(
                      (a, b) => a.sort_order - b.sort_order,
                    );
                    const isBusy = toggleBusyId === p.id;
                    const catSlug = cats.find((c) => c.id === p.category_id)?.slug;

                    return (
                      <li
                        key={p.id}
                        className={cn(
                          "flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:px-4 sm:py-2.5 transition-colors hover:bg-surface/40",
                          !p.is_active && "opacity-75 bg-surface/20",
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={imageFor(p.image_url, catSlug, p.name)}
                            alt={p.name}
                            className="h-10 w-10 sm:h-11 sm:w-11 rounded-lg bg-surface object-contain border border-border/60 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-xs sm:text-sm text-foreground">
                                {p.name}
                              </p>
                              {!p.is_active && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-muted-foreground/15 px-1.5 py-0.2 text-[9px] font-bold text-muted-foreground">
                                  <EyeOff className="h-2.5 w-2.5" /> Hidden
                                </span>
                              )}
                            </div>

                            {p.description && (
                              <p className="text-[11px] text-muted-foreground line-clamp-1">
                                {p.description}
                              </p>
                            )}

                            {/* Accurately Render Sizes & Prices */}
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {sortedVariants.length > 0 ? (
                                sortedVariants.map((v) => (
                                  <span
                                    key={v.id}
                                    className="inline-flex items-center gap-1 rounded bg-surface border border-border/80 px-1.5 py-0.2 text-[10px] font-medium text-foreground"
                                  >
                                    <span className="text-muted-foreground font-semibold">
                                      {v.name}:
                                    </span>
                                    <strong className="text-primary-text font-price">
                                      {formatRs(v.price)}
                                    </strong>
                                  </span>
                                ))
                              ) : p.base_price != null ? (
                                <span className="inline-flex items-center gap-1 rounded bg-surface border border-border/80 px-1.5 py-0.2 text-[10px] font-medium text-foreground">
                                  <span className="text-muted-foreground font-semibold">
                                    Price:
                                  </span>
                                  <strong className="text-primary-text font-price">
                                    {formatRs(p.base_price)}
                                  </strong>
                                </span>
                              ) : (
                                <span className="text-[10px] text-destructive font-medium">
                                  No price set
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions: Toggle Active/Inactive + Edit */}
                        <div className="flex items-center justify-end gap-1.5 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-border/50">
                          <Toggle
                            on={p.is_active}
                            disabled={isBusy}
                            label={p.is_active ? "Active" : "Hidden"}
                            onChange={(v) =>
                              quickToggleProduct(
                                p.id,
                                { is_active: v },
                                v
                                  ? `${p.name} is now active on website/POS`
                                  : `${p.name} is hidden`,
                              )
                            }
                          />

                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 font-semibold text-xs cursor-pointer hover:border-primary hover:text-primary-text"
                            onClick={() => setEditProduct(p)}
                          >
                            <Pencil className="mr-1 h-3 w-3" /> Edit
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Extras (Add-ons) Section */}
      <ExtrasManager mods={mods} />

      {/* Product Edit / Add Dialog */}
      {editProduct && (
        <ProductDialog
          product={editProduct === "new" ? null : editProduct}
          categoryId={activeCatId!}
          cats={cats}
          onClose={() => setEditProduct(null)}
        />
      )}

      {/* Category Add Modal */}
      {showAddCatModal && (
        <AddCategoryDialog
          cats={cats}
          open={showAddCatModal}
          onClose={() => setShowAddCatModal(false)}
        />
      )}

      {/* Category Rename Modal */}
      {editingCat && (
        <RenameCategoryDialog
          cat={editingCat}
          open={!!editingCat}
          onClose={() => setEditingCat(null)}
        />
      )}
    </div>
  );
}

/* =========================================================================
   Category Manager Component: Structured, readable layout with controls
   ========================================================================= */
function CategoryManager({
  cats,
  activeId,
  itemCounts,
  onSelect,
  onOpenAdd,
  onOpenEdit,
}: {
  cats: ACat[];
  activeId: string | null;
  itemCounts: Record<string, number>;
  onSelect: (id: string) => void;
  onOpenAdd: () => void;
  onOpenEdit: (cat: ACat) => void;
}) {
  const qc = useQueryClient();
  const [movingId, setMovingId] = useState<string | null>(null);

  const saveCategory = async (id: string, patch: Partial<ACat>) => {
    setMovingId(id);
    const { error } = await supabase.from("categories").update(patch).eq("id", id);
    setMovingId(null);
    if (error) {
      toast.error("Unable to update category. Please try again.");
      return;
    }
    toast.success("Category updated.");
    invalidateMenu(qc);
  };

  const moveOrder = (c: ACat, dir: -1 | 1) =>
    saveCategory(c.id, { sort_order: c.sort_order + dir * 15 });

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-border bg-surface/30">
        <div>
          <h2 className="text-base font-bold text-foreground">Categories</h2>
          <p className="text-xs text-muted-foreground">{cats.length} total categories</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={onOpenAdd}
          className="h-8 px-2.5 text-xs font-semibold"
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Add
        </Button>
      </div>

      <div className="p-2 space-y-1 max-h-[600px] overflow-y-auto">
        {cats.map((c, idx) => {
          const isActive = c.id === activeId;
          const count = itemCounts[c.id] || 0;
          const isBusy = movingId === c.id;

          return (
            <div
              key={c.id}
              className={cn(
                "group flex items-center justify-between gap-2 rounded-lg p-2 transition-all border",
                isActive
                  ? "border-primary/40 bg-primary/5 text-primary-text shadow-2xs font-semibold"
                  : "border-transparent bg-transparent hover:bg-surface/60 text-foreground",
                !c.is_active && "opacity-60",
              )}
            >
              {/* Category Select Trigger */}
              <button
                type="button"
                onClick={() => onSelect(c.id)}
                className="flex min-h-10 items-center gap-2 min-w-0 flex-1 rounded-lg text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className="text-[11px] text-muted-foreground font-normal">
                    {count} {count === 1 ? "item" : "items"} {!c.is_active && "• (Hidden)"}
                  </p>
                </div>
              </button>

              {/* Structured Controls: Reorder, Active Toggle, Rename */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Reorder Buttons */}
                <div className="flex flex-col">
                  <button
                    type="button"
                    disabled={idx === 0 || isBusy}
                    onClick={() => moveOrder(c, -1)}
                    aria-label={`Move ${c.name} up`}
                    className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === cats.length - 1 || isBusy}
                    onClick={() => moveOrder(c, 1)}
                    aria-label={`Move ${c.name} down`}
                    className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Status Toggle */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveCategory(c.id, { is_active: !c.is_active })}
                  aria-label={c.is_active ? `Hide ${c.name}` : `Show ${c.name}`}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-bold border transition-colors cursor-pointer",
                    c.is_active
                      ? "border-emerald-500/30 bg-emerald-50 text-emerald-700"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  {c.is_active ? "On" : "Off"}
                </button>

                {/* Edit / Rename button */}
                <button
                  type="button"
                  onClick={() => onOpenEdit(c)}
                  aria-label={`Rename ${c.name}`}
                  className="p-1.5 text-muted-foreground hover:text-primary-text rounded hover:bg-surface cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================================
   Add Category Modal (Accessible Dialog replacing clunky prompts)
   ========================================================================= */
function AddCategoryDialog({
  cats,
  open,
  onClose,
}: {
  cats: ACat[];
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    setBusy(true);
    const { error } = await supabase.from("categories").insert({
      name: trimmed,
      slug,
      sort_order: Math.max(0, ...cats.map((c) => c.sort_order)) + 10,
    });
    setBusy(false);

    if (error) {
      toast.error(
        error.message.includes("duplicate")
          ? "A category with this name already exists."
          : "Unable to add category. Please try again.",
      );
      return;
    }

    toast.success("Category added successfully.");
    invalidateMenu(qc);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Add New Category</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Create a new category for your menu items (e.g. Desserts, Platters, Shakes).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-cat-name" className="text-xs font-semibold">
              Category Name
            </Label>
            <Input
              id="new-cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Crispy Platters"
              maxLength={40}
              autoFocus
              className="h-10"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || name.trim().length < 2}>
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Create Category
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* =========================================================================
   Rename Category Modal
   ========================================================================= */
function RenameCategoryDialog({
  cat,
  open,
  onClose,
}: {
  cat: ACat;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(cat.name);
  const [busy, setBusy] = useState(false);

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }

    setBusy(true);
    const { error } = await supabase.from("categories").update({ name: trimmed }).eq("id", cat.id);
    setBusy(false);

    if (error) {
      toast.error("Unable to rename category. Please try again.");
      return;
    }

    toast.success("Category renamed successfully.");
    invalidateMenu(qc);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Rename Category</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Update the display name for this category across website and staff systems.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleRename} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="rename-cat-name" className="text-xs font-semibold">
              Category Name
            </Label>
            <Input
              id="rename-cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoFocus
              className="h-10"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || name.trim().length < 2 || name === cat.name}>
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* =========================================================================
   Extras (Add-ons) Management Section
   ========================================================================= */
function ExtrasManager({
  mods,
}: {
  mods: Array<{
    id: string;
    name: string;
    modifier_options: Array<{ id: string; name: string; price: number; sort_order: number }>;
  }>;
}) {
  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-border bg-surface/30 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Extras & Add-ons</h2>
          <p className="text-xs text-muted-foreground">
            Manage optional modifiers and crust toppings prices.
          </p>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-6">
        {mods.length === 0 ? (
          <Empty>No extras set up.</Empty>
        ) : (
          mods.map((m) => (
            <div key={m.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {m.name}
                </h3>
              </div>

              <div className="rounded-lg border border-border/70 overflow-hidden">
                <ul className="divide-y divide-border/60">
                  {[...m.modifier_options]
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((o) => (
                      <OptionRow key={o.id} o={o} />
                    ))}
                </ul>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function OptionRow({ o }: { o: { id: string; name: string; price: number } }) {
  const qc = useQueryClient();
  const [price, setPrice] = useState(String(o.price));
  const [saving, setSaving] = useState(false);

  const save = async (patch: { price: number }) => {
    setSaving(true);
    const { error } = await supabase.from("modifier_options").update(patch).eq("id", o.id);
    setSaving(false);
    if (error) {
      toast.error("Unable to update extra. Please try again.");
      return;
    }
    toast.success(`${o.name} updated to ${formatRs(patch.price)}`);
    invalidateMenu(qc);
  };

  const isChanged = price !== String(o.price) && price !== "";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-3 bg-card hover:bg-surface/30 transition-colors">
      <div className="flex items-center gap-2 min-w-40">
        <span className="text-sm font-semibold text-foreground">{o.name}</span>
        <span className="text-xs text-muted-foreground font-price">
          Current: {formatRs(o.price)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
            Rs.
          </span>
          <Input
            value={price}
            onChange={(e) => setPrice(rupeesInput(e.target.value))}
            className="h-8.5 w-28 pl-8 text-xs font-price font-bold"
            inputMode="numeric"
            aria-label={`${o.name} price in rupees`}
          />
        </div>

        <Button
          size="sm"
          disabled={!isChanged || saving}
          onClick={() => save({ price: Number(price) })}
          className={cn("h-8.5 px-3 text-xs font-semibold", isChanged && "bg-primary-cta text-white")}
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Save className="mr-1 h-3.5 w-3.5" />
          )}
          Save
        </Button>
      </div>
    </li>
  );
}

/* =========================================================================
   Product Dialog (Add / Edit) with ImagePicker & Variant Support
   ========================================================================= */
function ProductDialog({
  product,
  categoryId,
  cats,
  onClose,
}: {
  product: AProduct | null;
  categoryId: string;
  cats: ACat[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: product?.name ?? "",
    description: product?.description ?? "",
    category_id: product?.category_id ?? categoryId,
    base_price: product?.base_price != null ? String(product.base_price) : "",
    sort_order: String(product?.sort_order ?? 0),
    image_url: product?.image_url ?? "",
  });

  const [variants, setVariants] = useState(() =>
    (product?.product_variants ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((v) => ({ ...v, priceS: String(v.price) })),
  );
  const [deletedVariantIds, setDeletedVariantIds] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const slugCat = cats.find((c) => c.id === f.category_id)?.slug ?? "";

  const save = async () => {
    if (busy) return;
    if (f.name.trim().length < 2) {
      toast.error("Please enter a product name.");
      return;
    }
    if (!variants.length && f.base_price === "") {
      toast.error("Please enter a base price.");
      return;
    }
    if (variants.some((v) => !v.name.trim())) {
      toast.error("Every size must have a name.");
      return;
    }
    if (variants.some((v) => v.priceS === "")) {
      toast.error("Every size needs a price.");
      return;
    }

    setBusy(true);
    const row = {
      name: f.name.trim(),
      description: f.description.trim() || null,
      category_id: f.category_id,
      base_price: variants.length ? null : Number(f.base_price),
      sort_order: Number(f.sort_order) || 0,
      image_url: f.image_url || null,
    };

    let id = product?.id;
    if (id) {
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) {
        setBusy(false);
        toast.error("Unable to update product. Please try again.");
        return;
      }
    } else {
      const slug = `${row.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase
        .from("products")
        .insert({ ...row, slug })
        .select("id")
        .single();
      if (error) {
        setBusy(false);
        toast.error("Unable to add product. Please try again.");
        return;
      }
      id = data.id;
    }

    if (deletedVariantIds.length) {
      const { error: delError } = await supabase
        .from("product_variants")
        .delete()
        .in("id", deletedVariantIds);
      if (delError) {
        // Fallback for variants referenced by previous orders
        await supabase
          .from("product_variants")
          .update({ is_available: false })
          .in("id", deletedVariantIds);
      }
    }

    for (const v of variants) {
      if ((v as { isNew?: boolean }).isNew) {
        const { error } = await supabase.from("product_variants").insert({
          product_id: id,
          name: v.name.trim() || "Regular",
          price: Number(v.priceS),
          sort_order: v.sort_order,
        });
        if (error) {
          setBusy(false);
          toast.error(`Unable to add ${v.name} size.`);
          return;
        }
      } else if (
        v.price !== Number(v.priceS) ||
        v.name !== product?.product_variants?.find((pv) => pv.id === v.id)?.name ||
        !product
      ) {
        const { error } = await supabase
          .from("product_variants")
          .update({ price: Number(v.priceS), name: v.name.trim() })
          .eq("id", v.id);
        if (error) {
          setBusy(false);
          toast.error("Unable to update size price.");
          return;
        }
      }
    }

    setBusy(false);
    toast.success(product ? "Product updated successfully." : "Product added.");
    invalidateMenu(qc);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {product ? `Edit ${product.name}` : "Add Menu Item"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Configure photos, naming, category placement, and sizes for this item.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Photo upload picker */}
          <div className="rounded-xl border border-border p-3 bg-surface/30">
            <Label className="text-xs font-semibold mb-2 block">Item Photography</Label>
            <ImagePicker
              value={f.image_url}
              fallback={imageFor(null, slugCat, f.name)}
              folder="products"
              uploading={uploading}
              setUploading={setUploading}
              onChange={(url) => setF({ ...f, image_url: url })}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Product Name</Label>
            <Input
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              placeholder="e.g. Chicken Tikka Pizza"
              maxLength={80}
              className="h-10"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Description / Ingredients</Label>
            <Textarea
              value={f.description}
              onChange={(e) => setF({ ...f, description: e.target.value })}
              placeholder="e.g. Tikka chicken chunks, fresh onions, spiced sauce & 100% mozzarella"
              rows={2}
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Category</Label>
              <select
                value={f.category_id}
                onChange={(e) => setF({ ...f, category_id: e.target.value })}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Display Order</Label>
              <Input
                value={f.sort_order}
                onChange={(e) => setF({ ...f, sort_order: e.target.value.replace(/\D/g, "") })}
                inputMode="numeric"
                className="h-10"
              />
            </div>
          </div>

          {/* Sizing & Pricing Structure */}
          {variants.length ? (
            <div className="space-y-2.5 rounded-xl border border-border p-3.5 bg-surface/30">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Sizes & Pricing (Rs.)</Label>
                <span className="text-[11px] text-muted-foreground font-medium">
                  {variants.length} sizes configured
                </span>
              </div>

              <div className="space-y-2">
                {variants.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2.5 p-2 rounded-lg bg-card border border-border/80"
                  >
                    <div className="flex-1">
                      <Input
                        value={v.name}
                        onChange={(e) =>
                          setVariants((vs) =>
                            vs.map((x) => (x.id === v.id ? { ...x, name: e.target.value } : x)),
                          )
                        }
                        placeholder="Size name (e.g. Small, Medium, Large, Extra Large)"
                        className="text-xs font-semibold h-9"
                      />
                    </div>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                        Rs.
                      </span>
                      <Input
                        value={v.priceS}
                        onChange={(e) =>
                          setVariants((vs) =>
                            vs.map((x) =>
                              x.id === v.id ? { ...x, priceS: rupeesInput(e.target.value) } : x,
                            ),
                          )
                        }
                        placeholder="Price"
                        inputMode="numeric"
                        className="w-28 sm:w-32 pl-8 text-xs font-price font-bold h-9"
                      />
                    </div>
                    {(v.isNew || variants.length > 1) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                        onClick={() => {
                          if (!v.isNew) {
                            setDeletedVariantIds((ids) => [...ids, v.id]);
                          }
                          setVariants((vs) => vs.filter((x) => x.id !== v.id));
                        }}
                        title="Remove size"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Variant Adder Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {!variants.some(
                  (v) => v.name.toLowerCase().includes("extra") || v.name.toLowerCase() === "xl",
                ) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-8.5 font-semibold text-primary-text hover:bg-primary/10 border-primary/30"
                    onClick={() =>
                      setVariants((vs) => [
                        ...vs,
                        {
                          id: crypto.randomUUID(),
                          name: "Extra Large",
                          price: 1999,
                          priceS: "1999",
                          sort_order: vs.length + 1,
                          isNew: true,
                        },
                      ])
                    }
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add Extra Large (XL)
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8.5 font-semibold hover:bg-surface border-border"
                  onClick={() =>
                    setVariants((vs) => [
                      ...vs,
                      {
                        id: crypto.randomUUID(),
                        name: "",
                        price: 0,
                        priceS: "",
                        sort_order: vs.length + 1,
                        isNew: true,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Custom Size
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-border p-3.5 bg-surface/30">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Standard Item Price (Rs.)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 font-semibold text-primary-text hover:bg-primary/10"
                  onClick={() =>
                    setVariants([
                      {
                        id: crypto.randomUUID(),
                        name: "Small",
                        price: Number(f.base_price) || 550,
                        priceS: f.base_price || "550",
                        sort_order: 1,
                        isNew: true,
                      },
                      {
                        id: crypto.randomUUID(),
                        name: "Medium",
                        price: 1050,
                        priceS: "1050",
                        sort_order: 2,
                        isNew: true,
                      },
                      {
                        id: crypto.randomUUID(),
                        name: "Large",
                        price: 1550,
                        priceS: "1550",
                        sort_order: 3,
                        isNew: true,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Convert to Multi-Size
                </Button>
              </div>
              <div className="relative max-w-xs">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                  Rs.
                </span>
                <Input
                  value={f.base_price}
                  onChange={(e) => setF({ ...f, base_price: rupeesInput(e.target.value) })}
                  inputMode="numeric"
                  className="pl-9 text-xs font-price font-bold h-10"
                />
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground leading-normal">
            ℹ️ Price changes apply to new orders immediately. Past customer orders and historical
            receipts retain their original prices.
          </p>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy || uploading}>
              Cancel
            </Button>
            <Button onClick={save} disabled={busy || uploading} className="min-w-28 font-semibold">
              {busy ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Save Item
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* =========================================================================
   ImagePicker (Exported for Deals.tsx and Menu.tsx)
   ========================================================================= */
export function ImagePicker({
  value,
  fallback,
  folder,
  onChange,
  uploading,
  setUploading,
}: {
  value: string;
  fallback: string;
  folder: "products" | "deals";
  onChange: (url: string) => void;
  uploading: boolean;
  setUploading: (b: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <img
        src={value || fallback}
        alt=""
        className="h-20 w-20 rounded-xl bg-surface object-contain border border-border/80 p-1 shrink-0"
      />
      <div className="space-y-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary-text transition-colors shadow-2xs">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {value ? "Change photo" : "Upload photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setUploading(true);
              try {
                onChange(await uploadMenuImage(file, folder));
                toast.success("Photo uploaded — press Save to apply.");
              } catch (err) {
                toast.error((err as Error).message);
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        {value && (
          <button
            type="button"
            className="block text-[11px] text-destructive hover:underline cursor-pointer"
            onClick={() => onChange("")}
          >
            Remove custom photo
          </button>
        )}
        <p className="text-[11px] text-muted-foreground">JPG, PNG or WEBP up to 5 MB.</p>
      </div>
    </div>
  );
}
