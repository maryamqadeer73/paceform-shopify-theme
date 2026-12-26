# PACEFORM — Shopify Online Store 2.0 Theme

A premium, cinematic athletic footwear Shopify theme built with **Shopify Liquid**, **Online Store 2.0 JSON templates**, **vanilla JavaScript**, and **CSS3**.

## Key Features

- **Cinematic Particle Hero**: Full-screen Deep Navy (`#080D20`) hero with lightweight HTML5 Canvas particle assembly forming a running shoe silhouette, glowing backdrop, optional background video, and separate desktop/mobile shoe imagery.
- **Sticky Transparent-to-White Header**: Smoothly transitions from transparent over the dark hero to frosted white on scroll.
- **Homepage Editorial Flow**:
  1. Announcement Bar
  2. Sticky Navigation Header
  3. Cinematic Hero (`PACE WITHOUT LIMITS.`)
  4. Featured Product Showcase
  5. Three Ways To Run (`THREE WAYS TO RUN.`)
  6. Interactive Product Features (`01` / `02` / `03`)
  7. Scroll-Driven Exploded Construction (`SIX LAYERS. ONE SHOE.`)
  8. Brand Story (`BUILT FOR EVERY MOVE.`)
  9. Newsletter (`STAY IN MOTION.`)
  10. Footer with payment icons & social links
- **Full Shopping Experience**: Slide-out AJAX Cart Drawer with free shipping progress bar, Predictive Search overlay, Quick Shop modal, Wishlist (`localStorage`), Recently Viewed products, Variant & Inventory handling, Image Zoom, Collection Filtering & Sorting, and Customer Accounts.
- **Accessibility & Performance**: Respects `prefers-reduced-motion`, uses `IntersectionObserver`, and avoids heavy third-party JS dependencies.

## Deployment to Shopify

### Option 1: GitHub Integration (Recommended)
1. Push the contents of the `theme/` directory (or connect the `theme/` root) to a GitHub repository.
2. In **Shopify Admin → Online Store → Themes → Add theme → Connect from GitHub**, select your repository and branch.

### Option 2: ZIP Upload
1. Zip the contents of `theme/` (so `assets/`, `config/`, `layout/`, `locales/`, `sections/`, `snippets/`, `templates/` are at the root of the ZIP).
2. In **Shopify Admin → Online Store → Themes → Add theme → Upload zip file**, upload the archive.
