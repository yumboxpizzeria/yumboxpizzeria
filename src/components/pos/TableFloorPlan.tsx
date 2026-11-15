import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Utensils,
  Plus,
  Clock,
  Receipt,
  Pencil,
  CheckCircle2,
  Users,
  Search,
  Sparkles,
} from "lucide-react";
import { queueQueryFor, type QueueOrder } from "@/lib/pos";
import { formatRs } from "@/lib/menu";
import { formatOrderDateTime } from "@/lib/dateTime";
import { printOrder } from "@/lib/print";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const DEFAULT_TABLES = [
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"
];

export function TableFloorPlan({
  canCash,
  onSelectTableForOrder,
  onEditOrder,
}: {
  canCash: boolean;
  onSelectTableForOrder: (tableNo: string) => void;
  onEditOrder: (order: QueueOrder) => void;
}) {
  const { data: raw = [], isLoading } = useQuery(queueQueryFor(canCash));
  const [filter, setFilter] = useState<"all" | "occupied" | "available">("all");
  const [search, setSearch] = useState("");

  // Map active dine-in orders by table_number
  const { tableMap, allTables, stats } = useMemo(() => {
    const activeOrders = raw.filter(
      (o) =>
        o.table_number &&
        o.status !== "completed" &&
        o.status !== "cancelled"
    );

    const map = new Map<string, QueueOrder>();
    const extraTables = new Set<string>();

    for (const o of activeOrders) {
      if (o.table_number) {
        map.set(o.table_number, o);
        if (!DEFAULT_TABLES.includes(o.table_number)) {
          extraTables.add(o.table_number);
        }
      }
    }

    const mergedTables = [...DEFAULT_TABLES, ...Array.from(extraTables)].sort((a, b) => {
      const numA = parseInt(a, 10);
      const numB = parseInt(b, 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });

    const totalOccupied = map.size;
    const totalAvailable = mergedTables.length - totalOccupied;
    const activeRevenue = Array.from(map.values()).reduce((sum, o) => sum + (o.total || 0), 0);

    return {
      tableMap: map,
      allTables: mergedTables,
      stats: {
        total: mergedTables.length,
        occupied: totalOccupied,
        available: totalAvailable,
        activeRevenue,
      },
    };
  }, [raw]);

  // Filtered table list
  const displayedTables = useMemo(() => {
    return allTables.filter((tableNo) => {
      const isOccupied = tableMap.has(tableNo);
      if (filter === "occupied" && !isOccupied) return false;
      if (filter === "available" && isOccupied) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const o = tableMap.get(tableNo);
        const matchesTable = tableNo.toLowerCase().includes(q) || `table ${tableNo}`.toLowerCase().includes(q);
        const matchesOrder = o && (
          o.order_number.toLowerCase().includes(q) ||
          (o.customer_name && o.customer_name.toLowerCase().includes(q))
        );
        return matchesTable || matchesOrder;
      }
      return true;
    });
  }, [allTables, tableMap, filter, search]);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3 font-sans antialiased">
      {/* Top Header & Stats Overview Bar */}
      <header className="shrink-0 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card border border-border p-3.5 rounded-2xl shadow-2xs">
        <div>
          <h1 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
            <Utensils className="h-5 w-5 text-primary-cta" />
            <span>Dine-in Tables & Floor Plan</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time table status, running bills, and 1-tap table ordering
          </p>
        </div>

        {/* Quick Stats Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1.5 border border-border">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-bold text-foreground">
              {stats.available} Available
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-primary-soft px-3 py-1.5 border border-primary/20">
            <span className="h-2 w-2 rounded-full bg-primary-cta animate-pulse" />
            <span className="text-xs font-bold text-primary-text">
              {stats.occupied} Occupied
            </span>
          </div>

          {stats.activeRevenue > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl bg-surface px-3 py-1.5 border border-border">
              <span className="text-xs text-muted-foreground font-semibold">Running:</span>
              <span className="text-xs font-bold font-price text-foreground">
                {formatRs(stats.activeRevenue)}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Filter Tabs & Search Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 bg-surface p-1 rounded-xl border border-border">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
              filter === "all"
                ? "bg-card text-foreground shadow-2xs font-black"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            All Tables ({allTables.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("occupied")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
              filter === "occupied"
                ? "bg-card text-foreground shadow-2xs font-black"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Occupied ({stats.occupied})
          </button>
          <button
            type="button"
            onClick={() => setFilter("available")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
              filter === "available"
                ? "bg-card text-foreground shadow-2xs font-black"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Available ({stats.available})
          </button>
        </div>

        {/* Fast Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter table or order #..."
            className="w-full h-9 pl-9 pr-3 text-xs rounded-xl bg-card border border-border text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary shadow-2xs"
          />
        </div>
      </div>

      {/* =========================================================================
          INDEPENDENT SCROLLABLE TABLES GRID
          ========================================================================= */}
      <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1 pb-4">
        {displayedTables.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground rounded-2xl border border-dashed border-border bg-card/60">
            No tables match the selected filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-3 content-start">
            {displayedTables.map((tableNo) => {
              const order = tableMap.get(tableNo);
              const isOccupied = !!order;

              return (
                <div
                  key={tableNo}
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border p-3.5 transition-all shadow-2xs",
                    isOccupied
                      ? "border-primary/40 bg-card hover:shadow-md"
                      : "border-border bg-card/90 hover:border-emerald-500/50 hover:bg-card hover:shadow-md",
                  )}
                >
                  <div>
                    {/* Table Header: Table Number & Status Pill */}
                    <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
                      <div>
                        <span className="font-heading text-base font-black text-foreground">
                          Table {tableNo}
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {isOccupied ? "Occupied" : "Empty & Clean"}
                        </p>
                      </div>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                          isOccupied
                            ? "bg-primary-soft text-primary-text border border-primary/20"
                            : "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20",
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isOccupied ? "bg-primary-cta animate-pulse" : "bg-emerald-500",
                          )}
                        />
                        {isOccupied ? "Dine-in" : "Free"}
                      </span>
                    </div>

                    {/* Table Body Content */}
                    {isOccupied && order ? (
                      <div className="pt-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-foreground">
                            Order #{order.order_number}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {formatOrderDateTime(order.created_at)}
                          </span>
                        </div>

                        {/* Items preview */}
                        <div className="text-[11px] text-muted-foreground line-clamp-2">
                          {(order.order_items || [])
                            .map((it) => `${it.quantity}x ${it.item_name}`)
                            .join(", ")}
                        </div>

                        {/* Running Total */}
                        <div className="flex items-baseline justify-between pt-1 border-t border-border/40">
                          <span className="text-[11px] text-muted-foreground font-semibold">
                            Bill Total:
                          </span>
                          <span className="font-price text-sm font-black text-foreground">
                            {formatRs(order.total)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500/40 mb-1" />
                        <p className="font-medium text-foreground/80">Table Available</p>
                        <p className="text-[11px] text-muted-foreground">Ready for new guests</p>
                      </div>
                    )}
                  </div>

                  {/* Table Bottom Action Buttons */}
                  <div className="pt-3 border-t border-border/60 mt-2">
                    {isOccupied && order ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onEditOrder(order)}
                          className="h-8 text-xs font-bold border-border bg-surface hover:bg-surface/80 text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1 text-primary-cta" />
                          <span>Add/Edit</span>
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            printOrder(order as any, "receipt").catch(console.error);
                          }}
                          className="h-8 text-xs font-bold bg-primary-cta hover:bg-primary-cta-hover text-white shadow-2xs"
                        >
                          <Receipt className="h-3.5 w-3.5 mr-1" />
                          <span>Bill Slip</span>
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => onSelectTableForOrder(tableNo)}
                        className="w-full h-8 text-xs font-bold bg-primary-soft hover:bg-primary-cta text-primary-text hover:text-white transition-all shadow-2xs cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        <span>Seat & Order</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
