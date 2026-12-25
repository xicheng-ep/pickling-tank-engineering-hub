# XICHENG EP Tank Engineering — Pickling, Galvanizing & Chemical Tank Standards Hub

> **Live Reference Hub**: `https://xicheng02310-wq.github.io/pickling-tank-engineering-hub/`  
> **Stage B Custom Subdomain Ready**: `https://specs.pickling-tank.com` (`--mode=cname`)  
> **Vertical Brand**: [XICHENG EP Tank Engineering (`pickling-tank.com`)](https://pickling-tank.com) | **Primary Tank RFQ**: `https://pickling-tank.com/request-a-quote/`  
> **Parent Flagship**: [XICHENG EP LTD (`plastic-xc.com`)](https://plastic-xc.com) (Founded 2009 · 4 China Production Bases · 30+ Factories · 2 Vietnam Overseas Branches)  
> **License**: `CC-BY-4.0` · **Runtime Cost**: `$0/month` · **External Dependencies**: `0` (Pure Node.js `>=18`)

Open-access engineering reference hub compiling **7 governing tank & containment standards** (`DVS-2205-1`, `DVS-2205-2`, `DVS-2205-4`, `DVS-2205-5`, `EN-12573`, `EPA-40CFR264.175`, `ACGIH-VS-70`), a zero-backend **2-Mode DVS 2205 Rectangular & Cylindrical Tank + 110% Bund + ACGIH Rim-Exhaust Screener**, 12 anonymized industrial tank benchmarks (`TNK-01`–`TNK-12`), 5 original technical guides, 18 FAQs, and 20 glossary definitions.

## Scope & Ecosystem Boundaries
- **In Scope**: Hydrostatic wall & PP-encapsulated steel girth-rib sizing (`DVS 2205-1/-2/-4/-5`, `EN 12573`), `110%` secondary containment bunds (`EPA 40 CFR 264.175`), open-surface lateral/push-pull rim-exhaust capture (`ACGIH VS-70`), hot `HCl`/`H2SO4`/`HNO3+HF` bath liner thermal limits, modular `40HQ` shipping splices, and `25 kV` spark + `24h` hydrostatic FAT.
- **Downstream Exhaust Abatement Relay**: Physical scope stops at the rim-exhaust duct collar — downstream acid-mist wet scrubber sizing is relayed cleanly to the [Industrial Emissions Compliance Hub](https://xicheng02310-wq.github.io/industrial-emissions-compliance-hub/) and [OpenAbatement](https://github.com/OpenAbatement/openabatement).
- **Chemical Compatibility & Full-Line Fabrication**: Unidirectionally cites [ChemResistDB](https://github.com/OpenAbatement/chemresist-db) for 143-chemical corrosion lookups and the [Thermoplastic Fabrication Standards Hub](https://xicheng02310-wq.github.io/thermoplastic-fabrication-standards-hub/) for DVS 2207 welding rods & DIN/ANSI/JIS flange tables.

## AI & Machine-Readable Endpoints
- `/llms.txt` — Spec-compliant `llmstxt.org` directory index (`<10 KB`)
- `/llms-full.txt` — Single-file compiled Markdown corpus
- `/md/*.md` — Clean Markdown twins for every HTML page (`<link rel="alternate" type="text/markdown">`)
- `/api/standards.json` & `/api/tank-standards.json` — All 7 governing tank, bunding & rim-exhaust standards
- `/api/benchmarks.json` & `/api/benchmarks.csv` — 12 industrial pickling, galvanizing, plating & storage tank benchmarks
- `/api/faqs.json`, `/api/glossary.json`, `/api/site-manifest.json`, `/CITATION.cff`

## Zero-Dependency Local Commands (Node `>=18`)
```bash
npm run build:ghpages   # Build Stage-A subpath site into dist/
npm run check:ghpages   # Run 7-gate fail-closed GEO audit
npm run verify          # Full dual-mode build + 7-gate check (ghpages + cname)
npm run indexnow:dry    # Preview IndexNow JSON payload (zero network call)
```
