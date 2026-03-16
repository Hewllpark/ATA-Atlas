# ATA Atlas

**Aircraft systems, mapped. Not memorized.**

ATA documentation was designed to be read chapter by chapter. ATA Atlas was designed because nobody actually does that.

This is an interactive reference tool that maps aircraft systems onto real airframe diagrams and pairs them with the MRO data that matters — what breaks, how much it costs to fix, and which directives are keeping your fleet grounded. Built for people entering the aviation MRO world who need to build systems literacy fast, without drowning in 3,000-page manuals.

**Live → [ata-atlas.netlify.app](https://ata-atlas.netlify.app)**

---

## Why This Exists

If you're new to MRO — whether you're in sales, BD, asset management, or just trying to understand what a "pack valve" is and why it matters — the learning curve is brutal. ATA chapters are dense, scattered across PDFs, and structured for engineers who already know the system.

ATA Atlas flips the approach: start with the airplane, tap a system, get the context. Where is it? What shop handles it? How often does it trigger ADs? What are the key LRUs? All in one view, for both Airbus and Boeing narrowbodies.

### Glosary
- MRO (Maintenance, Repair & Overhaul) : the industry that keeps aircraft flying
- ATA chapters : how that work is organized — a standardized numbering system where every aircraft system gets its own chapter
- AD (Airworthiness Directive) :a mandatory fix order issued by regulators like the FAA or EASA when a safety issue is found in one of those systems
- LRU (Line Replaceable Unit) : a component designed to be swapped out on the flight line without tearing the airplane apart.

## What You See

Click any ATA chapter and get:

- **Where it lives** — zone overlays on side and top views showing component locations on the airframe
- **What it does** — plain-language system description with primary maintenance drivers
- **What it costs** — relative cost tier (`$` to `$$$$`) across MRO systems
- **How it's maintained** — shop type, maintenance basis (On-Condition / Hard Time / Condition Monitored)
- **What's mandatory** — AD count, frequency chart (2020–2025), and sample directives
- **What's replaceable** — key components tagged as LRU (line-swappable) or not

For systems that don't have a neat physical location — avionics, software, electrical — the tool renders schematic block diagrams instead of zone overlays.

## Coverage

| Aircraft | Views | Chapters |
|----------|-------|----------|
| Airbus A320neo | Side, Top | 22 ATA chapters (21–56) |
| Boeing 737-800 | Side, Top | 22 ATA chapters (21–56) |

The 22 chapters were selected to cover the systems that drive the most shop visits, the most AD activity, and the most cost in narrowbody MRO — from ATA 21 Air Conditioning to ATA 56 Windows. Chapters like ATA 32 (Landing Gear) and ATA 71–80 (Powerplant) are not yet included.

---

## Data: Where It Comes From

### Airworthiness Directives

AD data is sourced from the two authorities that matter:
- **FAA** — [rgl.faa.gov](https://rgl.faa.gov)
- **EASA** — [ad.easa.europa.eu](https://ad.easa.europa.eu)

ADs were filtered by aircraft type (A320 family / 737NG family), grouped by ATA chapter, and counted by year to generate the frequency charts. The sample ADs shown per chapter are representative picks — they illustrate the *type* of directive each system typically receives, not a complete index.

### System & Component Data

- **ATA chapter structure** follows iSpec 2200 / S1000D — the industry standard numbering
- **System descriptions** are written from OEM AMM (Aircraft Maintenance Manual) chapter structures, adapted into plain language
- **LRU and component names** use standard aviation nomenclature per aircraft type
- **Shop types and maintenance basis** follow MSG-3 logic as applied to narrowbody fleets
- **Cost tiers** are relative estimates based on publicly available MRO industry data — not dollar figures, but a ranking of which systems eat more budget than others

### Zone Overlays

Component positions were manually mapped onto aircraft view images using coordinate placement tools. They show general location, not precision coordinates.

### How Chapters Were Selected

Not all 100+ ATA chapters are equally useful for building MRO literacy. The 22 included here were chosen across four categories:

- **High-cost, high-frequency airframe systems** (21, 24, 27, 28, 29, 36) — these drive most shop visits
- **Avionics & software** (22, 23, 31, 34, 45, 46) — where maintenance means software loads and bench work, not wrenches
- **Safety-critical systems** (26, 30, 35, 49) — disproportionate AD activity relative to their maintenance cost
- **Structural & cabin** (25, 33, 38, 44, 52, 56) — rounding out the operational picture

The split between zone-overlay chapters (16) and schematic chapters (6) reflects reality: some systems live in specific places on the airframe, others are better understood as logical architectures.

---

## Caveats

This is a learning tool, not a maintenance source.

- AD samples are illustrative, not exhaustive
- Cost tiers are approximations — actual costs vary by operator, region, fleet age, and contract
- Zone positions are approximate — don't use them to find components on an actual aircraft
- Data should be cross-validated against authoritative sources before any operational use

---

## Tech Stack

No framework. No build step. No backend.

| | |
|---|---|
| **Frontend** | Vanilla HTML / CSS / JavaScript |
| **Rendering** | SVG overlays on PNG aircraft diagrams |
| **Fonts** | Share Tech Mono, Barlow |
| **Data** | Static JSON (`a320.json`, `b737.json`, `zones.json`, `schematics.json`) |
| **Hosting** | Netlify (auto-deploy from GitHub) |

## Project Structure

```
├── index.html
├── css/style.css
├── js/
│   ├── app.js              # Core logic (data, rendering, zoom/pan, panels)
│   └── aircraft_views.js   # Per-aircraft image config (viewBox, scale, offsets)
├── data/
│   ├── a320.json            # A320neo — 22 ATA chapters
│   ├── b737.json            # B737-800 — 22 ATA chapters
│   ├── zones.json           # Zone overlay coordinates (side + top)
│   ├── schematics.json      # Block diagram layouts (software chapters)
│   └── meta.json            # Metadata
└── img/
    ├── a320_side.png
    ├── a320_top.png
    ├── b737_side.png
    └── b737_top.png
```

## License

Proprietary — viewing and personal learning only. No copying, modification, or redistribution. See [LICENSE](LICENSE).
