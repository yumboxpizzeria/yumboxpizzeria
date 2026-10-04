# YUMBOX — Pizza Loader + Opening Deal Banner

Do chhoti additions, koi existing functionality change nahi hogi.

## 1. Pizza Loader (website load hone tak)
- Jab site pehli dafa load ho rahi ho (data aa raha ho), full-screen branded loader dikhega:
  - YUMBOX logo (existing real logo) + ek animated pizza slice / spinning pizza icon
  - Light background, orange #FF6B00 accent, Anton/Inter fonts — locked identity ke mutabiq
  - Sirf initial page load aur menu data loading par; har click par nahi
- Menu page ke existing skeleton cards waise hi rahenge (woh achhe hain) — loader sirf us waqt jab kuch bhi render nahi hua ho

## 2. Deal Banner on First Open
- Site open hote hi ek attractive deal popup/banner dikhega:
  - Database se aaj ki pehli active deal (photo, naam, price) — koi hardcoded deal nahi
  - "Order Now" button jo us deal ko cart mein add kare ya deals page par le jaye
  - Close (×) button; ek dafa band karne par session mein dobara nahi dikhega (sessionStorage)
  - Mobile par bottom sheet style, desktop par center card
  - Agar koi active deal na ho to banner bilkul nahi dikhega

## Technical
- Loader: `src/routes/__root.tsx` mein ek `SiteLoader` component (CSS animation, koi naya package nahi)
- Deal banner: naya component `src/components/site/DealPopup.tsx`, `dealsQuery` se pehli active deal; `SiteLayout` mein mount
- Dono light theme tokens use karenge; koi route/DB/business-logic change nahi
- Verify: Playwright se desktop + mobile par loader aur banner check
