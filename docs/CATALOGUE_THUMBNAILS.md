# Transparent catalogue thumbnails

All 12 active products have separate 640×640 RGBA WebP renders in
`public/images/catalogue/`. They are rendered offline from the existing configured
v1/v2/v3 GLBs using the already-installed Three.js, GLTFLoader, RoomEnvironment,
Playwright and Sharp tooling. No dependencies, paid generation or provider calls
are added. The original product images used by details, My Plan and reports stay
unchanged, as do homepage category illustrations.

The renderer reads the default model pose, materials, colours and textures. An
orthographic camera frames the complete projected model bounds with breathing
room. The product and ground-shadow layers are rendered separately; only the
low-opacity shadow layer is softened before alpha compositing. No colour-keying,
white-pixel removal, model scaling, geometry editing or animation processing is
performed. A hash audit verifies every GLB and USDZ byte-for-byte before/after.

The catalogue image container is square, edge-to-edge, centred and uses contain.
Its background is set by category only:

| Category | Colour |
| --- | --- |
| Hospital Beds | #AFCFC7 |
| Wheelchairs | #D6B7BA |
| Walking Aids | #DCC7A7 |
| Commode Chairs | #BCCDD7 |
| Comfort & Wellness | #CDC0D3 |
| Home & Living | #BBCBAD |

White card bodies, cream page, buttons, product facts and links remain intact.
The Hi3D model render identification sits below the image so it cannot cover
product parts on smaller screens. If no transparent render is registered, the
original image is retained on its existing linen background.

`src/features/planning/catalogue-thumbnails.json` records the source paths,
GLB/USDZ hashes and output sizes (approximately 9–38 KB per thumbnail).

Regenerate only when a source asset intentionally changes:

```sh
node --conditions=react-server --import tsx scripts/render-catalogue-thumbnails.mjs
```

Verify against the running production build:

```sh
node scripts/verify-catalogue-thumbnails.mjs
```

Set `RUANG_PLAYWRIGHT_MODULE` to the existing Playwright module if necessary.
Checks cover alpha channels/corners, complete opaque bounds, file sizes,
GLB/USDZ hashes, all six exact colours, image framing, labels, category filters,
saved-state preservation, no catalogue model downloads, and mobile/desktop at
A/A+/A++. This does not modify or newly certify native AR or physical scale.

## Compact product card presentation

Product cards show the thumbnail, product name, supplier, compact primary offer
and a small muted Hi3D attribution at the bottom. Their full-height link remains
clickable and flex layout keeps each grid row equal in height. Homepage category
cards retain their existing arrows and presentation.

The catalogue-only price formatter omits purchase/rental/promotional labels and
alternative offers. Monthly prices retain `/month`; an essential quantity or
package basis is retained so a set price is never implied to be a single-unit
price. Full alternatives, promotion flags and rental terms continue to use the
unchanged `priceLabel` on Equipment Details and elsewhere.
