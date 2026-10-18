import {
  Beef,
  Pizza,
  Sandwich,
  Drumstick,
  Popcorn,
  CupSoda,
  Package,
  UtensilsCrossed,
  Tag,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  beef: Beef,
  pizza: Pizza,
  sandwich: Sandwich,
  drumstick: Drumstick,
  popcorn: Popcorn,
  "cup-soda": CupSoda,
  package: Package,
  tag: Tag,
};

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const I = (name && icons[name]) || UtensilsCrossed;
  return <I className={className} aria-hidden />;
}
