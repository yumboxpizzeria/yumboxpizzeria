# YUMBOX — Production Readiness Plan

System ka zyada tar hissa ban chuka hai (customer site, online ordering, POS, receipts, admin, reports, expenses, shifts). Production-ready karne ke liye yeh kaam rehta hai:

## 1. Owner se chahiye (aap ki taraf se)
- **Delivery areas skip:** Website par filhaal collection rahegi. Phone/POS delivery ke waqt cashier delivery charges manually enter karega; ye order total mein save hokar receipt par **Delivery Charges** ke naam se print honge.
- **Real photos:** har deal aur product ki apni tasweer (abhi category-level placeholder photos hain; sab deals ek hi photo use kar rahi hain).
- **Extras on burgers/others?** Filhaal extras sirf pizzas par hain — confirm karein.

## 2. Testing (main karunga)
- **Full signed-in POS test:** walk-in order, payment, change calculation, status steps end-to-end.
- **Shift test:** expense add karke shift close karna, expected cash aur difference verify karna.
- **Sold-out/inactive guard test:** inactive item order se reject hota hai ya nahi.
- **Old orders price safety:** price change ke baad purane orders ka total unchanged rehta hai.
- **Receipt printer test:** 80mm thermal printer par KOT + receipt alignment (aapke printer par).
- **Responsive audit:** har page phone + desktop par final check.

## 3. Security audit
- 18 pending security warnings (staff functions ki access) ka review — har function role-check karta hai, lekin ek formal pass karke findings resolve/ignore mark karunga.
- Final security scan + publish se pehle critical findings clear.

## 4. Launch
- Sab tests pass hone ke baad **Publish** — site live ho jayegi.
- Optional: custom domain (jaise yumbox.pk) connect karna — Project Settings > Domains se.

## Tarteeb (order of work)
1. Main tamam tests (section 2) run karunga aur jo issue mile fix karunga.
2. Security warnings review + final scan.
3. Aapki approval par Publish.

**Note:** KDS (kitchen screen) aur inventory/stock tracking aapke instructions ke mutabiq shamil nahi hain — woh add nahi honge.
