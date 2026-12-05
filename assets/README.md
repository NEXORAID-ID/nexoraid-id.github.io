# NEXORAID visual assets

- `logo.svg`, `favicon.svg`: existing vector mark, recolored purple / pink / blue; transparent background.
- `nexoraid-logo-transparent.png`: final hero artwork, RGBA PNG with real alpha. Generated and edited using the built-in ImageGen tool. The original opaque variants are not used in the site.

Final edit prompt:

> BACKGROUND EXTRACTION ONLY. Return a real transparent-background PNG with a genuine alpha channel. Remove ALL opaque black/navy background from the supplied NEXORAID sculpture, including negative spaces between orbital lines and between the N strokes. Keep the exact purple pink blue metallic N sculpture and its luminous thin orbital rings, preserve all object geometry and colors. Every area outside sculpture and orbit line glow must be alpha=0, with antialiased translucent edges. NO black background, NO white background, NO checkerboard painted into pixels. Actual RGBA PNG transparency. Same framing and square image. This is a compositing asset for a website. Keep generous transparent margins so nothing is clipped.

Website text and controls are native HTML/CSS; artwork is not used as a screenshot of the UI.

## Approved catalog product images
Optional source-managed field `product_image` on a canonical SKU in `services-data.js`: `assets/product-<exact-sku-id>.png`, `.jpg` or `.webp`. Only use an Owner-approved image you have rights to use; add the raster file with the same commit. Each image must be at most 512 KiB; 640×360 is recommended. Build rejects missing, symlinked (including ancestor-directory escape), malformed PNG/JPEG/static WebP, oversized dimensions (>4096 per side) or unsafe references. Structural validation is not a full decode or malware scan; use only approved raster assets. Remove the field to remove the product image. No image is assigned without approval; the existing category icon remains the fallback. This does not implement dashboard upload or a new storage binding.
