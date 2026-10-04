import { Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";
import { CategoryIcon } from "./CategoryIcon";
import type { Category } from "@/lib/menu";
import { cn } from "@/lib/utils";

const tab = "flex min-w-[96px] flex-1 flex-col items-center justify-center gap-1.5 snap-start rounded-xl px-3 py-3.5 sm:py-4 text-sm font-semibold transition-all duration-300 ease-out";
const on = "scale-105 bg-primary text-primary-foreground shadow-md";
const off = "bg-surface text-foreground hover:bg-primary-soft";

export function CategoryTabs({ categories, active, showAll = true }: { categories: Category[]; active?: string | undefined; showAll?: boolean }) {
  return (
    <nav aria-label="Categories" className="no-scrollbar -mx-4 flex gap-3 snap-x snap-mandatory overflow-x-auto px-4 py-2">
      {showAll && (
        <Link to="/menu" search={{}} className={cn(tab, !active ? on : off)}>
          <LayoutGrid className="h-6 w-6" aria-hidden />All
        </Link>
      )}
      {categories.map((c) => (
        <Link key={c.id} to="/menu" search={{ category: c.slug }} className={cn(tab, active === c.slug ? on : off)}>
          <CategoryIcon name={c.icon} className="h-6 w-6" />{c.name}
        </Link>
      ))}
      <Link to="/deals" className={cn(tab, off)}>
        <CategoryIcon name="tag" className="h-6 w-6" />Deals
      </Link>
    </nav>
  );
}
