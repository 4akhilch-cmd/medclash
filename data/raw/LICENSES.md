# Data Licenses & Attribution (`data/raw/LICENSES.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

This document records the license and redistribution status of every dataset and regulatory source used in `data/raw/` and `data/curated/` before public release.

| Source / File | License / Legal Status | Redistribution in Repo | What We Keep & Attribution |
|---|---|---|---|
| **A-Z Medicines Dataset of India** (`junioralive/Indian-Medicine-Dataset`)<br>`data/raw/indian_medicine_subset.csv` | **MIT License** (`https://github.com/junioralive/Indian-Medicine-Dataset`) | Allowed under MIT License with attribution | 215-row factual subset (brand name, manufacturer, generic salt composition & mg). Upstream compiled from public pharmacy listings; only factual brand→ingredient pairs are ingested into `data/curated/brands.csv` and `contains.csv`. |
| **U.S. FDA CYP Enzyme Tables, Safety Communications & Consumer Updates** (`fda.gov`) | **Public Domain** — U.S. Federal Government Work (17 U.S.C. § 105) | Unrestricted | Specific FDA URLs cited on every applicable row in `data/curated/enzymes.csv`, `interactions.csv`, and `ingredients.csv`. |
| **DailyMed / NIH / NLM FDA Drug Labels** (`dailymed.nlm.nih.gov`) | **Public Domain / Open Government Data** (U.S. NLM / FDA SPL labeling) | Unrestricted | Drug-specific DailyMed search/label URLs cited per ingredient, CYP pathway, and interaction. No raw XML/prose dumps copied. |
| **EMA Referrals & EPARs** (`ema.europa.eu`) | **Reuse authorized with acknowledgement** (European Medicines Agency copyright notice) | Allowed with source attribution | Factual dosing ceilings & contraindications for non-US drugs (`domperidone`, `nimesulide`, `vildagliptin`) with direct EMA URLs. |
| **UK EMC SmPCs** (`medicines.org.uk`) & **CDSCO India** (`cdsco.gov.in`) | **Factual regulatory metadata only** (no copyrighted SmPC prose reproduced) | Factual numbers & citations only | Curated ourselves: adult `max_daily_mg` and primary CYP enzyme names for non-US drugs (`aceclofenac`, `etoricoxib`, `mefenamic acid`, `gliclazide`, `ranitidine`, `cilnidipine`, `teneligliptin`) with source URLs. |
| **Tata 1mg / PharmEasy public listings** (`1mg.com`, `pharmeasy.in`) | **Factual brand→ingredient compositions only** (no scraped prose, images, or prices) | Curated factual tuples only | Hand-verified brand→generic salt + mg strengths for famous Indian household/combo brands (e.g., `Dolo 650`, `Combiflam`, `Sinarest`, `Vicks Action 500 Advanced`, `Telma-H`, `Ecosprin-AV 75`) with attribution URLs. |
| **Open Food Facts** | **Not used** | N/A | MedClash uses FDA/DailyMed-cited food/lifestyle modifiers (`grapefruitjuice`, `alcohol`, `stjohnswort`, `tobaccosmoke`) only. |

## Summary
- **Zero proprietary or non-redistributable datasets** are stored in `data/raw/` or `data/curated/`.
- All copied raw rows (`data/raw/indian_medicine_subset.csv`) come from the MIT-licensed `junioralive/Indian-Medicine-Dataset` repository.
- All clinical facts (CYP pathways, direct interactions, `max_daily_mg`) are independently curated and traced to specific public regulatory URLs (FDA, DailyMed, EMA, UK EMC, CDSCO), audited row-by-row in `data/AUDIT.md`.
