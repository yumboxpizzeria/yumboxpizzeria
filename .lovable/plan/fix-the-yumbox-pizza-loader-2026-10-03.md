# Fix the YUMBOX pizza loader

## Goal
Make the opening loader look like a polished, complete pizza animation instead of loose or faded slices.

## Changes
- Adapt the uploaded SVG pizza artwork into the existing React loader, using its matching base-and-slice clip paths so the pizza stays perfectly circular.
- Use the uploaded 850ms lift-and-return motion for one slice while the remaining pizza stays correctly assembled.
- Keep the real YUMBOX wordmark and improve the spacing and visual balance around it.
- Keep the uploaded quick timing and soft fade, while retaining the existing safety fallback so loading can never block the website.
- Preserve reduced-motion support for customers who disable animations.

## Validation
- Check the full animation cycle rather than a single frame.
- Verify desktop and mobile sizes, centering, fade-out, and no visual overflow.
- Confirm the site opens normally and reports no errors.

## Scope
Only the opening pizza loader will change. The deal popup, website pages, ordering, cart, pricing, and backend will remain untouched.
