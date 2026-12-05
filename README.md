# ruang.

**Make room for care.** An AR home care readiness planner for Malaysian families and caregivers, built on the existing Next.js / TypeScript / Tailwind / model-viewer foundation.

## Current catalogue

12 active products now have matching GLBs, hosted USDZs, product renders and orthographic top views. The seven latest owner-supplied models are integrated; original files remain separate. BED-002, WC-002 and H-001 are retired from new choices while their saved records remain compatible. Jessy's `2df7fc6` text-size controls, multi-category filters and in-site confirmations are retained. See [current assets, sources, verification and phone test instructions](docs/COMPLETE_CATALOGUE.md). Older phase sections below describe historical scope.

The catalogue uses transparent model thumbnails on category-specific Morandi
backgrounds. See [thumbnail rendering and verification](docs/CATALOGUE_THUMBNAILS.md).

## Individual PDF reports

Individual reports use a dedicated A4 print document with one logo, ordinary supplier
links and no website controls. See [print behaviour and actual PDF checks](docs/PRINT_REPORTS.md).

## Equipment discovery

“What equipment do I need?” uses one situation description and compact examples,
then recommends up to three specific active catalogue products with concise reasons and direct detail links. Product facts and pricing come from catalogue data. See [form behaviour and fixture checks](docs/DISCOVERY_FORM.md).

## Room photo insights

The optional room-analysis panel uses compact bullet-point findings, explicit consent
and one reviewed Save & continue action. See [room-analysis behaviour and fixture
checks](docs/ROOM_ANALYSIS.md).

## Run locally

The homepage uses a local 524 KB looping hero video without playback controls, with
off-screen pausing and a reduced-motion poster. See [hero media notes and focused
verification](docs/HERO_ANIMATION.md).

Use Node 22+ and npm. From the repository root:

```sh
npm ci
cp .env.example .env.local
npm run dev -- --hostname 0.0.0.0 --port 3000
```

Open http://localhost:3000. Keep `HI3D_MOCK_MODE=true`. No credentials are needed for the planning, sample viewer or local GLB import. For production: `npm run build`, then `npm start`. Existing credential names remain compatible; never commit `.env.local`, keys or node_modules.

## Phase 4 and 4.1 review scope

- Warm Linen / Teal / Seafoam / Sand design system, Inter typography, `ruang.` identity, metadata and favicon.
- Home → Equipment → Equipment details → import matching GLB / 3D & AR → Check your space → Compare → My Plan.
- Four clearly labelled illustrative catalogue entries: hospital bed, wheelchair, walking frame, commode. No verified suppliers, prices, dimensions or availability. No matching equipment GLBs are bundled; importing is explicit.
- Fit checks use manually entered centimetres. The equipment rectangle plus optional clearance on each side is compared with the available rectangle. Compares both rectangle orientations, or retains an explicitly chosen orientation. Results: Footprint Fits, Needs Review, Does Not Fit; unconfirmed physical sizes remain unknown. No automatic 3D rotation, obstacle, doorway, care access or medical safety assessment. Drafts survive navigation.
- Comparison shows user-entered dimensions and assessments. My Plan persists locally on this device and copies or downloads a plain-text summary with source/date, orientation and user-selected allowance. Imported GLBs are not persisted.
- The detailed Phase 4 request and the subsequently supplied `RUANG_Product_Brief.pdf` guide this implementation. See [brief alignment review](docs/BRIEF_ALIGNMENT.md) for remaining asset/data gaps. Bundled home and equipment SVG illustrations are original project artwork, not supplier photography.

## Preserved technical workflows

`/import` (also `/create`) uses the existing GLB validator, file replacement/removal, optional 2048px texture optimisation and interactive ModelViewer. `/preview` retains the licensed sample chair; `/preview?task=…` retains generation results. Rotation, zoom, reset, auto-rotation, bounding-box dimensions and AR handling remain intact. An imported model is never replaced with the sample.

`/tools/generation` retains image upload/preview, mock submission and task polling for regression testing, outside primary navigation. Live mode controls are disabled there. The existing server-only integration and paid-submission gates are retained, with no live requests made during this phase. See [Phase 3 technical documentation](docs/PHASE_3.md). Legacy `OBJEX_LIVE_ACCESS_TOKEN`, headers, handles and storage names intentionally remain unchanged.

Local GLB AR uses WebXR / iOS Quick Look; native Android Scene Viewer cannot fetch browser Blob URLs. iOS imported USDZ preparation and uniform initial scaling remain unchanged. The sample chair remains available for regression testing. Uploaded-model Quick Look rendering remains a known physical-device verification issue: desktop tests do not prove that iOS AR works. See [imported Quick Look notes](docs/IMPORTED_QUICK_LOOK.md) and [AR testing](docs/AR_TESTING.md).

Model bounding boxes and adjusted AR preview dimensions are not verified physical product measurements. Free pinch scaling is not calibrated sizing. Supplier confirmation is required before equipment purchase or rental.

## Architecture and verification

- `src/app`: routes and metadata; `src/components`: shared shell, UI and existing 3D viewer.
- `src/features/planning`: sample catalogue, local planning UI and pure fit calculation.
- `src/features/create`: original GLB and image upload workflows.
- `src/lib/ar`, `src/lib/import`, `src/lib/generation`: existing validation, conversion and secure API logic.
- `src/styles/tokens.css`: reusable design tokens; `public/illustrations`: original SVG artwork.

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

See [Phase 4 deployment and manual rebranding](docs/PHASE_4.md). Phase 4/4.1 review notes and branches are historical; current release instructions are in the Phase 7 notes. Git identity: Joan Yee <joanyee2003@gmail.com>.

Phase 4.1 refreshes the mobile presentation, imagery and progressive disclosure while preserving fit, persistence, uploads and AR processing. See [UI polish review notes](docs/PHASE_4_1.md). Local generated artwork is conceptual, not verified product photography. Texture options are in Advanced Settings; model/AR technical details are expandable. Production supplied for this phase: https://ruang-homecare.vercel.app.

Repository: https://github.com/Jyy1230/RUANG · Existing Vercel project: **ruang**. The rename is verified; earlier Phase 4 manual rename notes are historical.

## Phase 5 — clay visual identity

The supplied three-screen reference guides a simpler Home layout, a caregiver-and-parent clay hero, four individual clay equipment illustrations, a prominent catalogue import action, and compact detail/viewer controls. See [Phase 5 verification and release notes](docs/PHASE_5.md). The artwork is conceptual and does not replace interactive GLB models or establish physical dimensions. All Phase 4 and 4.1 functionality is retained. The user has authorised merging the tested Phase 5 branch into main and deployment to the existing production domain.

## Phase 6 — integrated planning and motion

The hero and illustrated workflow cards now guide distinct planning actions. Equipment context follows import, preview, confirmed space checks and saved plans. Comparison uses compact thumbnails; the footprint diagram is generated from real inputs; My Plan has next-action and saved feedback. Lightweight CSS/IntersectionObserver motion respects reduced motion and never transforms the actual AR scene. See [Phase 6 notes](docs/PHASE_6.md). The bundled sample remains the licensed Sheen Chair; matching care-equipment models and verified same-category variants are not supplied.

## Phase 7 — home preparation planning

Space Check now supports Basic Footprint Check or Advanced Space Planning with independent, user-reviewed left/right/front/rear allowances. Doorway Check compares confirmed transport width/configuration with a clear opening. Add custom equipment without a GLB; compare same-category options under shared criteria; track planning progress and optional steps in My Plan. View the private local A4 report and use Print / Save as PDF; existing copy/text export remains. See [Phase 7 calculations, migration, privacy and model-readiness notes](docs/PHASE_7.md).

Existing saved plans are migrated in place under the unchanged storage key. Small reference thumbnails are optional; quota failures are reported. Planning results are not clinical safety, accessibility or delivery-route assessments. No new Hi3D models or paid calls are used.

## Phase 8 — contextual AI assistance

Six optional workflows use server-only Vercel AI Gateway: equipment discovery on Home/Equipment; reviewed specification extraction in custom equipment; room photo observations and layout alternatives in Space Check; planning explanations in Space Check/Doorway/Compare; and an explicitly saved preparation summary in My Plan/report. The manual journey, deterministic calculations, old local plans and 3D/AR pipeline remain available without AI.

Install with `npm ci`. The default model for text and vision is `google/gemini-2.5-flash-lite`, configurable via `RUANG_AI_TEXT_MODEL` and `RUANG_AI_VISION_MODEL`. The existing Production `AI_GATEWAY_API_KEY` is used only server-side. Local/Preview environments without a key show an honest unavailable state. `RUANG_AI_ENABLED=false` disables AI. Builds/tests never make paid AI/Hi3D calls; routine provider tests use injection.

Before explicit submission, users consent to sending the displayed inputs to an external AI service. Images are compressed locally, not saved by RUANG, and no source photos enter localStorage. AI summaries/confirmed observations use a separate local key and are saved only on request. AI extraction is not supplier verification; unit conversion is deterministic and measurements require review.

See [Phase 8 setup, controls, models, verification and phone testing](docs/PHASE_8.md). Serverless in-memory abuse controls are best effort; the existing Gateway budget and optional kill switch remain important. No automatic requests/retries, new services, paid plans, provider keys or model fallbacks were added.

Phase 8.1 improves layout output validation and partial-result handling, adds a labelled deterministic manual orientation fallback, separates AI extraction review from physical measurement confirmation, and moves the compact AI summary below the saved plan. See [Phase 8.1 reliability notes](docs/PHASE_8_1.md). No 3D/AR processing or Hi3D credentials/workflows are changed.

## Phase 9 — mobile product polish

The Home journey, reusable equipment/category cards, Discovery presentation, equipment details, viewer toolbar, numbered Space Check sections, extraction/room-analysis panels, stacked mobile comparison and My Plan checklist/report actions share the existing RUANG design system. PR #3 category intent and English-interface behaviour are retained. Primary navigation stays Home / Equipment / My Plan.

See [Phase 9 release and browser verification](docs/PHASE_9.md). `scripts/verify-phase9.mjs` checks stacked mobile cards, tablet/desktop columns, shared calculations, preferences, checklist persistence, report/PDF, 16px form inputs, navigation and real viewer controls at 320–430px and larger sizes. Existing six-workflow, reliability and Discovery browser scripts remain available. No live AI or Hi3D calls are needed for these checks.

## Phase 9.1

AI planning responses retain safe optional content, while calculated facts and recorded missing-field states remain application-owned. Layout options lead with diagrams; the optional four-stage journey connects existing pages. See [implementation and verification](docs/PHASE_9_1.md). Existing GLB/AR processing and Hi3D mock mode are unchanged.

## Brand assets

The supplied doorway-r reference is recreated as flat, font-independent SVG paths in `public/logo.svg`; the symbol replaces the first letter rather than accompanying another “r”. `public/logo-icon.svg` is the standalone mark, and `public/favicon.svg` is the small-icon version. Shared placement uses `src/components/brand/logo.tsx`. The header, footer and printable report use the same wordmark. Brand artwork uses Deep Teal #205D60, Sand #D9C0A2 and Terracotta #B96F54; social/Apple backgrounds use Linen #F7F5EF. No application-wide colour tokens or features were changed.

PNG bookmark icons (192/512px), the Apple icon (180px), the Next.js icon copy and the 1200×630 sharing card are derived assets. Regenerate with `node scripts/generate-brand-assets.mjs` after changing the master SVGs. This does not add PWA installation or offline functionality.

## Mobile visual refinement

The latest visual pass adds warm section framing, full-bleed square equipment images, concise equipment/import screens and compact measurement/result disclosures. It preserves the existing journey, saved data, six AI workflows and model/AR processing. See [scope and regression checks](docs/VISUAL_REFINEMENT.md). `scripts/verify-visual-refinement.mjs` checks responsive image bounds and real navigation/save behaviour with a clean synthetic plan and no live AI requests.

The landing hero and How it works backgrounds extend to both mobile viewport edges with 24px inner padding and 40px vertical padding. Their inner illustrations/cards remain rounded. Catalogue import/custom actions stay below the grid as equal-sized primary/outlined buttons, and Resume plan uses the same outlined secondary treatment. Routes and data handling are unchanged.

## Phase 10.2 — Guided space planning

Space Check now uses Equipment → Room → Access → Results with persistent per-equipment drafts, followed by an independent doorway check and saved results summary. AI consent/insights and stacked layout comparisons remain optional, with all numerical facts owned by the original engine. See [workflow, boundaries and verification](docs/PHASE_10_2.md). No model-processing or paid-provider changes were made.

Phase 10.3 refines doorway input/results and comparison setup, shared criteria, stacked results, option details and explicit preferred-option confirmation. Existing calculations and individual plans remain authoritative. See [implementation and validation notes](docs/PHASE_10_3.md).

Space Check uses a consistent sequential progress stepper with equipment-specific resume checkpoints; saved measurements stay prefilled and separate from completion states. See [progress behaviour and regression notes](docs/PROGRESS_STEPPER.md).

My Plan now provides focused dashboard, grouped issues, equipment detail, checklist and AI summary views, with shared preparation progress and a complete expandable/printable report. Text downloads and manual reporting remain available without AI. See [preparation journey notes](docs/PREPARATION_JOURNEY.md).

Real supplier catalogue: six researched products (4 December 2026), three original Hi3D GLBs, audited hosted USDZ copies and dimension-configured fixed-scale catalogue AR. Legacy plans and uncalibrated custom imports remain separate. See [sources, geometry audits, compatibility and physical-device test procedure](docs/REAL_CATALOGUE_AND_AR.md). Photos with unconfirmed rights are not republished; model renders/category placeholders are labelled.

Temporary planning inputs now last only for the current loaded page and client-side navigation. Refresh or **Start planning** clears drafts; **Resume plan** and saved-plan Edit actions restore intentionally saved facts. My Plan includes a confirmed reset utility with separate opt-ins for custom equipment and AI notes. See [Fresh planning sessions](docs/FRESH_PLANNING_SESSIONS.md) for storage compatibility and regression testing.

The targeted [mobile action refinement](docs/MOBILE_ACTION_REFINEMENT.md) standardises comparison, supplier, equipment-detail and preview buttons and clarifies the static Hi3D import guide. Existing data, session, AI, validation and 3D/AR logic remain unchanged. Run `scripts/verify-mobile-actions.mjs` for the focused mobile/desktop browser checks.

[Additional catalogue integration](docs/ADDITIONAL_CATALOGUE.md) adds two Remeds beds, an iElder hoist and LEW-01/02 wheelchairs. Two beds have preserved originals, aligned GLBs, matching USDZs and model-render thumbnails. The hoist model awaits resend; its entry and the wheelchairs remain usable for confirmed measurement-based planning without unrelated sample fallbacks.

### Final footprint MVP

The active journey is Equipment → Room → Results, with automatic two-position footprint checks, compact shared-room equipment comparison and a simple My Plan/report overview. Doorway and extra-space tasks are retired from the active UI; historical records remain intact. All six opt-in AI features and existing GLB/AR workflows remain available. Five lightweight orthographic model renders support the measured 2D diagrams. See [implementation and focused checks](docs/FOOTPRINT_MVP.md).

The latest UI cleanup keeps sources internally while shortening product specifications and AR guidance. Room AI uses one expandable form; comparison uses compact selectors, five essential rows, a factual outcome and paired layouts at a common scale. Sample assets remain available internally at `/preview?sample=true`, without a user-facing sample entry.

Individual reports now open from each My Plan card, or an explicit equipment selector. Downloads, copy, printing and saved AI summaries are scoped by equipment ID. Results include a temporary Rotate 90° diagram preview and a single contextual AI explanation card; rotation does not change saved checks or 3D/AR models.

Global navigation uses Home, Equipment, AR and My Plan with no secondary tabs. AR opens `/import` directly for independent GLB upload; no catalogue choice is required. Catalogue custom creation uses a compact + Add button beside the Equipment title, matching My Plan. Import remains accessible through the AR main-navigation item. Old Equipment `?tool=visualise` and `?tool=check` links resolve to import and fit checking. Measurement checks, comparison and contextual product actions remain available. GLBs retain existing temporary page-memory storage; saving equipment does not persist a model file. Physical AR launch still needs a supported device.

Result diagrams and saved equipment cards provide supplier access when the catalogue has a valid product URL. Supplier links open in a separate tab; products without a URL retain the single full-width rotation action.

Equipment Details uses a confirmed-removal Star toggle backed by the existing saved-plan key. Saving an unchecked item retains catalogue measurements without generating a fit; My Plan partitions saved items into Fits, Does not fit and Not checked using current check signatures. Detail pages hide duplicate model-dimension UI while the viewer retains all internal calibration/scaling data; standalone imports keep their existing geometry measurements.

Comparison opens in the source product’s category and keeps drafts scoped to that product. Results retain Edit comparison and a single bottom “Explain this comparison with AI” entry with explicit consent; obsolete preferred-option, custom-creation and My Plan page actions are removed. Existing saved preferences are not changed.

For the current demo, the two-product comparison results omit the optional AI
explanation entry point. The underlying `PlanningAI` implementation remains
available; room analysis and space-check insights are unchanged.
