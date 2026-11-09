import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useFreeDelivery } from "@/lib/delivery";
import { useShop } from "@/lib/shop";

function Clause({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-base normal-case tracking-normal text-foreground">
        {title}
      </h2>
      <p className="mt-1 leading-relaxed text-muted-foreground">{children}</p>
    </section>
  );
}

/** Terms of service text. Hours, phone and delivery wording come from the shop settings. */
export function TermsContent() {
  const freeDelivery = useFreeDelivery();
  const shop = useShop();
  return (
    <div className="space-y-5 text-sm">
      <Clause title="1. Delivery & collection">
        We deliver across Peshawar, {shop.hours.replace(/\s*daily$/i, "")} daily.{" "}
        {freeDelivery
          ? "Delivery is currently free"
          : `Standard delivery starts from Rs. ${DELIVERY_FEE_FROM}`}{" "}
        with a minimum order of Rs. {MIN_ORDER_DELIVERY} for delivery orders.
        {!freeDelivery &&
          " The exact delivery fee depends on distance and is confirmed by phone before your order is dispatched."}
      </Clause>
      <Clause title="2. Preparation & changes">
        Every pizza, burger and side is cooked fresh once your order is confirmed. To change or
        cancel an order, call us straight away, before the kitchen starts preparing it.
      </Clause>
      <Clause title="3. Payment methods">
        We accept Cash on Delivery (COD), JazzCash, EasyPaisa, and Direct Card payment upon arrival
        or in-store collection.
      </Clause>
      <Clause title="4. Halal">
        All meat, poultry and ingredients used in our dishes are halal and prepared under strict
        hygiene guidelines.
      </Clause>
      <Clause title="5. Quality guarantee & replacement">
        If an item arrives incorrect, damaged or spilled, contact us by phone or WhatsApp (
        {shop.phone}) within 30 minutes of delivery with a photo of the food and receipt, and we
        will arrange a fresh replacement or an order credit.
      </Clause>
    </div>
  );
}

/** Privacy policy text. */
export function PrivacyContent() {
  const shop = useShop();
  return (
    <div className="space-y-5 text-sm">
      <Clause title="1. Information we collect">
        When you order, we collect your name, phone number and (for delivery) your address. We need
        these to prepare your order and send our rider to you. Email is optional.
      </Clause>
      <Clause title="2. How we use it">
        Your phone number is used only for order updates, confirming your address and rider contact
        during delivery.
      </Clause>
      <Clause title="3. On your device">
        Your cart is stored in your browser. If you tick “Remember my details” at checkout, your
        name, phone, email and address are also stored in your browser only, so you don't have to
        type them again. Untick the box on your next order to remove them.
      </Clause>
      <Clause title="4. Sharing">
        We never sell, rent or share customer details with marketing services or unauthorised third
        parties.
      </Clause>
      <Clause title="5. Questions">
        For questions about your order information or privacy, email {shop.email} or call{" "}
        {shop.phone}.
      </Clause>
    </div>
  );
}
