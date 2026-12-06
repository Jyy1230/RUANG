<div align="center">
  <img src="public/logo.svg" alt="RUANG" width="200" />

  <h1>Make room for care.</h1>
  <p><strong>AI-Powered 3D & AR Home-Care Readiness Planner</strong></p>
  <p>Helping Malaysian families and caregivers prepare a home that feels comfortable, familiar and ready for care.</p>
  <p><a href="https://ruang-homecare.vercel.app/"><strong>Live demo</strong></a> · <a href="#features">Features</a> · <a href="#tech-stack">Tech stack</a> · <a href="#getting-started">Getting started</a></p>
  <img src="public/images/ruang-hero-poster.webp" alt="Illustrative scene of a caregiver and an older family member at home" width="680" />
</div>

## About RUANG
RUANG is an AI-powered 3D & AR Home-Care Readiness Planner that helps families visualise, plan and assess their living spaces before bringing home essential care equipment.

By combining 3D visualisation, Augmented Reality (AR) and spatial assessment, RUANG allows users to preview how home-care equipment fits within their actual living environments, helping them make more informed decisions before purchasing or renting.

More than just visualising products, RUANG bridges the gap between equipment selection and real-world space suitability, making home-care preparation easier, smarter and more confident.

Our mission is simple: to help everyone create a home that is better prepared for care.

### Who it is for

- Family members and caregivers preparing a home for care or recovery.
- Older adults and people exploring options for everyday mobility and comfort.
- Households comparing home-care equipment before purchasing or renting.

## How it works

| Step | Experience |
| --- | --- |
| 1. Discover | Describe your situation to receive optional AI product suggestions, or browse and filter the equipment catalogue. |
| 2. Visualise | Inspect a product in interactive 3D and preview it in your own room using AR on a supported device. |
| 3. Check your space | Enter physical equipment and room dimensions to check the rectangular footprint in both orientations. |
| 4. Compare | Compare two equipment options using the same room dimensions and view their footprint diagrams side by side. |
| 5. Plan | Save equipment and checked results in My Plan, revisit measurements and export individual planning reports. |

Users can also open the independent AR experience to import their own 3D model without selecting a catalogue product.

## Features

| Feature | What RUANG offers |
| --- | --- |
| AI equipment discovery | Natural-language situation input and quick-start examples; up to three relevant catalogue products with concise reasons, practical considerations and direct product detail links. Product facts come from the catalogue, not AI-generated values. |
| Equipment catalogue | 12 active model-backed products across six categories; search, multi-category filters, supplier information, source-listed specifications and indicative RM pricing. |
| Interactive 3D & AR | Rotate and zoom product models; preview supported catalogue models in the real environment using native or browser AR. |
| Personal AR experience | Import a GLB file (up to 50 MB), inspect the model and explore it in AR. Supports personal objects, furniture and decorative items as well as care equipment. |
| AI room insights | Optionally analyse a room photo to identify visible considerations, furniture nearby, areas to measure and practical next steps. Review observations before saving them. |
| Space Check | Guided Equipment → Room → Results flow with automatic 0°/90° footprint evaluation, a 2D diagram and remaining-space or shortfall measurements. |
| AI space check insights | Explains why equipment fits or does not fit based on calculated results, suggests practical next steps and helps users explore alternative positions without changing the underlying measurements or fit calculations. |
| Equipment comparison | Compare two options within a category against the same room dimensions without overwriting individual saved checks. |
| Custom equipment | Add equipment not listed in the catalogue using physical dimensions and optional reference image, supplier and notes. Optional AI-assisted specification extraction is available for review. |
| My Plan | Save equipment before or after checking its footprint, view fit status counts, edit measurements, remove saved items and resume saved planning. |
| Reports | Individual A4 print / Save as PDF reports, text export and optional AI preparation summaries based on saved facts. |
| Accessible interface | Mobile-first design, adjustable text sizes, keyboard focus, clear controls, reduced-motion support and a warm teal-and-cream visual identity. |

### Equipment categories

<table>
  <tr>
    <td align="center" width="33%"><img src="public/images/clay-bed.webp" alt="" width="130" /><br /><strong>Hospital Beds</strong></td>
    <td align="center" width="33%"><img src="public/images/clay-wheelchair.webp" alt="" width="130" /><br /><strong>Wheelchairs</strong></td>
    <td align="center" width="33%"><img src="public/images/clay-walker.webp" alt="" width="130" /><br /><strong>Walking Aids</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/images/clay-commode.webp" alt="" width="130" /><br /><strong>Commode Chairs</strong></td>
    <td align="center"><img src="public/images/comfort-wellness.webp" alt="" width="130" /><br /><strong>Comfort &amp; Wellness</strong></td>
    <td align="center"><img src="public/images/home-living.webp" alt="" width="130" /><br /><strong>Home &amp; Living</strong></td>
  </tr>
</table>

### How Hi3D is used

Hi3D-generated, product-matched 3D models are integrated into RUANG as GLB assets, with corresponding USDZ assets for compatible Apple devices. Models are prepared with mobile-friendly textures, product renders and orthographic top views while preserving the original supplied models.

For personalisation, users can create a model in Hi3D, download the GLB, and import it into RUANG's AR workspace. Live model generation is not required to use RUANG's primary experience; the separate generation regression tool defaults to mock mode.

## Tech stack

| Layer | Technology |
| --- | --- |
| Web framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript |
| Styling and interface | Tailwind CSS 4, CSS design tokens, Lucide React, Inter |
| AI | Vercel AI SDK, Vercel AI Gateway, Google Gemini 2.5 Flash-Lite (configurable text and vision models) |
| AI validation | Zod, structured model outputs, server-side request validation |
| 3D and AR | Hi3D, Google `<model-viewer>`, glTF/GLB, USDZ, WebXR, Android Scene Viewer and iOS Quick Look |
| Asset preparation | Sharp, glTF Validator, fflate and texture optimisation |
| Planning engine | Deterministic TypeScript footprint calculations and SVG-based diagrams |
| Persistence | Browser localStorage for saved plans and explicitly saved AI records; temporary imports and unsaved planning inputs in memory |
| Reporting | Dedicated HTML/CSS print layout, browser PDF export and plain-text summaries |
| Hosting | Vercel |
| Development and testing | Node.js 22+, npm, ESLint, TypeScript, Node test runner and tsx |

## Architecture

```mermaid
flowchart TD
    U[Family / caregiver] --> W[RUANG mobile-first web app]
    W --> C[Equipment catalogue]
    W --> A[Optional AI assistance]
    W --> V[3D viewer and AR]
    W --> P[Space planning engine]
    C --> V
    C --> P
    A --> G[Server-side Next.js API]
    G --> M[Vercel AI Gateway / Gemini]
    V --> H[Hi3D GLB and USDZ assets]
    V --> D[Supported device AR]
    P --> S[My Plan / localStorage]
    S --> R[Individual report / PDF]
```

**AI assists; calculations decide the footprint result.** The AI layer interprets descriptions, selects relevant existing product IDs, identifies visible room considerations and explains recorded planning facts. The numerical result comes from the deterministic planning engine, never from AI-estimated dimensions or an AR screenshot.

### Project structure

```text
src/
  app/                 # Next.js pages and server API routes
  components/          # Shared navigation, UI and 3D viewer
  features/
    ai/                # Discovery, room insights, extraction and summaries
    create/            # GLB import and texture optimisation
    home/              # Homepage animation
    planning/          # Catalogue, model assets and product presentation
    spatial/           # Space Check, comparison, saved plans and reports
    preview/           # Model previews
  lib/
    ai/                # Server-side AI context and service
    ar/                # Imported-model scale and USDZ preparation
    generation/        # Hi3D integration and mock workflow
    import/            # GLB validation
  styles/              # Shared visual tokens
public/                # Brand assets, illustrations, models and media
docs/                  # Technical documentation and model audits
scripts/               # Asset processing and browser verification
tests/                 # Automated regression tests
```

## Getting started

### Prerequisites

- Node.js 22 or newer
- npm
- A modern browser (a compatible mobile device is required for native AR)

```bash
git clone https://github.com/Jyy1230/RUANG.git
cd RUANG
npm ci
```

Copy the environment template:

```bash
# macOS / Linux / Git Bash
cp .env.example .env.local
```

```bat
:: Windows Command Prompt
copy .env.example .env.local
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

The core catalogue, 3D viewer, manual planning, local saves and reporting do not require AI or Hi3D credentials.

| Variable | Purpose |
| --- | --- |
| `HI3D_MOCK_MODE` | Keep `true` for development and demos without paid generation calls. |
| `AI_GATEWAY_API_KEY` | Optional server-only Vercel AI Gateway key for live AI assistance. |
| `RUANG_AI_ENABLED` | Set to `false` to disable AI requests. |
| `RUANG_AI_TEXT_MODEL` | Defaults to `google/gemini-2.5-flash-lite`. |
| `RUANG_AI_VISION_MODEL` | Defaults to `google/gemini-2.5-flash-lite`. |

Other optional generation integration settings are documented in [`.env.example`](.env.example) and [the generation documentation](docs/PHASE_3.md). Never commit `.env.local` or API credentials.

### Development checks

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

Use the deployed HTTPS URL to test AR on a compatible Android or iOS device. See [AR testing](docs/AR_TESTING.md) and [imported Quick Look notes](docs/IMPORTED_QUICK_LOOK.md). Desktop viewer tests do not establish successful native AR placement.

## Privacy, accuracy and limitations

- RUANG does not require an account. Saved plans are stored locally in the browser, not synchronised across devices. Imported GLB files are temporary.
- AI is optional and requires explicit consent before relevant inputs are sent to an external provider. RUANG does not persist original AI room or specification photos; reviewed observations and summaries are saved only when requested.
- Space Check compares rectangular floor footprints based on entered dimensions. It does not assess obstacles, medical safety, accessibility, delivery routes or required caregiving clearances.
- Product renders and AR models are visual references. Model geometry is not independent verification of a product's physical dimensions. Some previews are approximate and uniformly scalable.
- Supplier prices, specifications and availability should be confirmed with the supplier before renting or purchasing. AI suggestions are exploratory planning information, not clinical advice.
- Native AR availability and behaviour depend on the device, browser and installed AR services.

## Further documentation

- [Catalogue, Hi3D asset integration and model audits](docs/COMPLETE_CATALOGUE.md)
- [Catalogue thumbnail rendering](docs/CATALOGUE_THUMBNAILS.md)
- [GLB import](docs/GLB_IMPORT.md)
- [Footprint planning MVP](docs/FOOTPRINT_MVP.md)
- [AI setup and privacy controls](docs/PHASE_8.md)
- [Equipment discovery form](docs/DISCOVERY_FORM.md)
- [Room photo analysis](docs/ROOM_ANALYSIS.md)
- [Individual print reports](docs/PRINT_REPORTS.md)
- [Development and regression documentation](docs/)

The earlier phase-by-phase README is retained in [repository history](https://github.com/Jyy1230/RUANG/blob/16f175bd41cdf6bcf72c5a2ef6c9ac91027d6fc5/README.md). Historical documents may describe features outside the current demo flow.

## Acknowledgements

Developed by the RUANG hackathon team. Special thanks to Hi3D for the AI 3D creation technology used in the model workflow, and to the open-source projects and tools that support the application.

---

<div align="center">
  <strong>RUANG — Make room for care.</strong><br />
  <a href="https://ruang-homecare.vercel.app/">Explore the live application</a>
</div>
