import { Clock, Flame } from "lucide-react";
import { useShop } from "@/lib/shop";
import pizza from "@/assets/photos/pizza-thin-crust.webp";
import burger from "@/assets/photos/burger.webp";
import wings from "@/assets/photos/wings.webp";

/**
 * Menu page hero: a compact charcoal band. Desktop shows three real food photos on the right;
 * phones show text only so the first menu items appear without scrolling.
 */
export function MenuHero({ itemCount }: { itemCount: number }) {
  const shop = useShop();
  return (
    <section className="relative overflow-hidden bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-5 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-12 lg:px-8">
        <div>
          <p className="hidden items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-primary sm:inline-flex">
            <Flame className="h-3.5 w-3.5" aria-hidden /> Fresh • Hot • Made for Peshawar
          </p>
          <h1 className="text-[28px] font-extrabold leading-[1.05] text-secondary-foreground sm:mt-2 sm:text-4xl lg:text-5xl">
            Our menu
            <span className="hidden sm:inline">
              <br />
              <span className="text-primary">Real flavours</span>
            </span>
          </h1>
          <p className="mt-3 hidden max-w-md text-base leading-relaxed text-secondary-foreground/80 md:block">
            Pizzas, burgers, wings, wraps and more, cooked fresh when you order.
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-secondary-foreground/85 sm:mt-3 sm:text-sm md:mt-5">
            <li>{itemCount} items</li>
            <li className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" aria-hidden /> {shop.hours}
            </li>
          </ul>
        </div>

        <div className="relative hidden h-64 md:block lg:h-72" aria-hidden>
          <img
            src={burger}
            alt=""
            width={1000}
            height={750}
            decoding="async"
            className="absolute left-0 top-6 h-44 w-56 rounded-2xl object-cover shadow-lift ring-4 ring-secondary lg:h-52 lg:w-64"
          />
          <img
            src={pizza}
            alt=""
            width={1000}
            height={750}
            decoding="async"
            className="absolute right-0 top-0 h-52 w-64 rounded-2xl object-cover shadow-lift ring-4 ring-secondary lg:h-60 lg:w-72"
          />
          <img
            src={wings}
            alt=""
            width={1000}
            height={750}
            decoding="async"
            className="absolute bottom-0 left-1/3 h-40 w-52 rounded-2xl object-cover shadow-lift ring-4 ring-secondary lg:h-44 lg:w-56"
          />
        </div>
      </div>
    </section>
  );
}
