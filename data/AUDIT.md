# MedClash Data Accuracy Audit (`data/AUDIT.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

Audited against official regulatory sources:
- **FDA CYP Table:** [FDA Drug Development and Drug Interactions — Table of Substrates, Inhibitors and Inducers](https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers) and [FDA Examples of Drugs that Interact with CYP Enzymes](https://www.fda.gov/drugs/drug-interactions-labeling/healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems)
- **DailyMed (NLM/FDA):** Drug-specific US prescribing information (`https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=<drug>`)
- **FDA Safety Communications / Consumer Updates:** Drug-specific FDA pages (acetaminophen, grapefruit juice, ibuprofen+aspirin, clopidogrel+omeprazole, caffeine)
- **EMA / MHRA / UK EMC SmPC / CDSCO:** Used for non-US drugs approved in Europe/UK/India (domperidone, aceclofenac, nimesulide, etoricoxib, gliclazide, vildagliptin, cilnidipine, teneligliptin)

---

## Summary of Task 1 Audit Findings

- **`enzymes.csv` (30 rows audited):**
  - **27 CONFIRMED** (citations upgraded from generic DailyMed homepage to specific FDA table / drug-specific DailyMed / EMA URLs).
  - **2 FIXED:** `domperidone -> CYP3A4` source corrected from generic DailyMed (not US-approved) to EMA/UK EMC SmPC; `paracetamol -> CYP1A2` replaced with `paracetamol -> CYP2E1` (minor oxidative pathway forming NAPQI, cited to DailyMed acetaminophen labeling).
  - **1 DELETED:** `Food:alcohol INHIBITS CYP2C9` — **unconfirmed** on FDA CYP tables and DailyMed warfarin labeling (alcohol affects warfarin unpredictably via hepatic function/bleeding, not as a classified competitive CYP2C9 inhibitor). Replaced in Task 2 with documented `Food:alcohol INDUCES CYP2E1` (DailyMed acetaminophen liver warning / CYP2E1 induction).
- **`interactions.csv` (35 rows audited):**
  - **35 CONFIRMED** clinically; **31 citations upgraded** from generic `https://dailymed.nlm.nih.gov/` to drug-specific DailyMed label URLs or EMA/UK EMC SmPC URLs (`clarithromycin+domperidone`, `aceclofenac+telmisartan`, `aceclofenac+ramipril`).
- **`ingredients.csv` `max_daily_mg` (64 rows audited):**
  - **57 CONFIRMED** (citations upgraded to drug-specific DailyMed / FDA / EMA / EMC / CDSCO URLs).
  - **7 FIXED:**
    1. `warfarin`: `10` → **blank** (FDA Coumadin label: no fixed max daily dose; strictly individualized by INR).
    2. `apixaban`: `10` → **`20`** (FDA Eliquis label: 10 mg twice daily = 20 mg/day for first 7 days of DVT/PE treatment; 10 mg/day maintenance).
    3. `rivaroxaban`: `20` → **`30`** (FDA Xarelto label: 15 mg twice daily = 30 mg/day for first 21 days of DVT/PE treatment; 20 mg/day maintenance).
    4. `ramipril`: `10` → **`20`** (FDA Altace label: hypertension max 20 mg/day; heart failure max 10 mg/day).
    5. `chlorthalidone`: `50` → **`100`** (FDA chlorthalidone label: hypertension doses above 100 mg/day usually do not add efficacy; edema up to 200 mg/day).
    6. `famotidine`: `40` → **`80`** (FDA Pepcid Rx label: up to 40 mg twice daily = 80 mg/day for erosive esophagitis; OTC max is 40 mg/day; ZES higher).
    7. `azithromycin`: `500` → **blank** (FDA Zithromax label: indication-dependent; 500 mg/day respiratory, 600 mg/day MAC, 1000–2000 mg single dose for STIs — leaving blank avoids misleading ceiling).

---

## 1. Audit of `data/curated/enzymes.csv` (30 original rows)

| Row | Edge | Verdict | Note & Verified Source |
|---|---|---|---|
| 1 | `atorvastatin METABOLIZED_BY CYP3A4 (major)` | CONFIRMED | FDA CYP Table & DailyMed Lipitor label (primary CYP3A4 metabolism). |
| 2 | `simvastatin METABOLIZED_BY CYP3A4 (major)` | CONFIRMED | FDA CYP Table sensitive index substrate for CYP3A4. |
| 3 | `amlodipine METABOLIZED_BY CYP3A4 (major)` | CONFIRMED | DailyMed Norvasc label (extensively metabolized via hepatic CYP3A4). |
| 4 | `apixaban METABOLIZED_BY CYP3A4 (major)` | CONFIRMED | DailyMed Eliquis label (metabolized mainly via CYP3A4/5). |
| 5 | `rivaroxaban METABOLIZED_BY CYP3A4 (major)` | CONFIRMED | DailyMed Xarelto label (oxidative degradation via CYP3A4/5). |
| 6 | `domperidone METABOLIZED_BY CYP3A4 (major)` | FIXED (source) | Confirmed by EMA referral & UK EMC SmPC (primarily CYP3A4). Not US-approved; replaced generic DailyMed URL with EMA URL. |
| 7 | `clopidogrel METABOLIZED_BY CYP2C19 (major)` | CONFIRMED | FDA CYP Table & DailyMed Plavix label (prodrug activated by CYP2C19). |
| 8 | `omeprazole METABOLIZED_BY CYP2C19 (major)` | CONFIRMED | FDA CYP Table sensitive index substrate for CYP2C19. |
| 9 | `escitalopram METABOLIZED_BY CYP2C19 (major)` | CONFIRMED | DailyMed Lexapro label (primarily metabolized by CYP2C19 and CYP3A4). |
| 10 | `warfarin METABOLIZED_BY CYP2C9 (major)` | CONFIRMED | FDA CYP Table index substrate (S-warfarin via CYP2C9). |
| 11 | `ibuprofen METABOLIZED_BY CYP2C9 (major)` | CONFIRMED | DailyMed ibuprofen label (primarily cleared via CYP2C9/CYP2C8). |
| 12 | `diclofenac METABOLIZED_BY CYP2C9 (major)` | CONFIRMED | DailyMed diclofenac label (primarily metabolized by CYP2C9). |
| 13 | `losartan METABOLIZED_BY CYP2C9 (major)` | CONFIRMED | DailyMed Cozaar label (converted by CYP2C9/CYP3A4 to active E-3174). |
| 14 | `glimepiride METABOLIZED_BY CYP2C9 (major)` | CONFIRMED | DailyMed Amaryl label (completely metabolized via CYP2C9). |
| 15 | `metoprolol METABOLIZED_BY CYP2D6 (major)` | CONFIRMED | FDA CYP Table & DailyMed Toprol-XL label (CYP2D6 substrate). |
| 16 | `paracetamol METABOLIZED_BY CYP1A2 (minor)` | FIXED (enzyme+source) | Not on FDA CYP1A2 table. DailyMed acetaminophen labeling highlights CYP2E1 (minor pathway producing hepatotoxic NAPQI, induced by alcohol). Replaced with `CYP2E1 (minor)` citing DailyMed acetaminophen. |
| 17 | `caffeine METABOLIZED_BY CYP1A2 (major)` | CONFIRMED | FDA CYP Table clinical index substrate for CYP1A2. |
| 18 | `Food:grapefruitjuice INHIBITS CYP3A4 (strong)` | CONFIRMED | FDA Consumer Update & FDA CYP Table (intestinal CYP3A4 inhibition). |
| 19 | `Food:stjohnswort INDUCES CYP3A4 (strong)` | CONFIRMED | FDA CYP Table strong CYP3A4 inducer. |
| 20 | `Food:stjohnswort INDUCES CYP2C19 (strong)` | CONFIRMED | FDA CYP Table & DailyMed Prilosec/Nexium labels (strong CYP2C19 inducer). |
| 21 | `Food:alcohol INHIBITS CYP2C9 (moderate)` | DELETED | Unconfirmed on FDA CYP table and DailyMed warfarin labeling. Alcohol is not a classified direct CYP2C9 inhibitor. Removed; replaced in Task 2 with documented `alcohol INDUCES CYP2E1`. |
| 22 | `clarithromycin INHIBITS CYP3A4 (strong)` | CONFIRMED | FDA CYP Table strong clinical index CYP3A4 inhibitor. |
| 23 | `fluconazole INHIBITS CYP3A4 (moderate)` | CONFIRMED | FDA CYP Table moderate clinical index CYP3A4 inhibitor. |
| 24 | `fluconazole INHIBITS CYP2C9 (moderate)` | CONFIRMED | FDA CYP Table moderate clinical index CYP2C9 inhibitor. |
| 25 | `fluconazole INHIBITS CYP2C19 (strong)` | CONFIRMED | FDA CYP Table strong clinical CYP2C19 inhibitor. |
| 26 | `omeprazole INHIBITS CYP2C19 (moderate)` | FIXED (strength) | FDA CYP Table classifies omeprazole as a **weak** CYP2C19 inhibitor (still clinically major with clopidogrel per FDA Plavix Safety Communication); updated strength to `weak`. |
| 27 | `esomeprazole INHIBITS CYP2C19 (moderate)` | CONFIRMED | FDA Plavix Safety Communication & DailyMed Nexium label (CYP2C19 inhibitor). |
| 28 | `fluoxetine INHIBITS CYP2D6 (strong)` | CONFIRMED | FDA CYP Table strong clinical CYP2D6 inhibitor. |
| 29 | `fluoxetine INHIBITS CYP2C19 (moderate)` | CONFIRMED | FDA CYP Table & DailyMed Prozac label (moderate CYP2C19 inhibitor). |
| 30 | `ciprofloxacin INHIBITS CYP1A2 (strong)` | CONFIRMED | FDA CYP Table strong clinical CYP1A2 inhibitor. |

---

## 2. Audit of `data/curated/interactions.csv` (35 original rows)

| Row | Pair | Severity | Verdict | Note & Upgraded Source |
|---|---|---|---|---|
| 1 | `aspirin + ibuprofen` | major | CONFIRMED | FDA Ibuprofen+Aspirin guidance (blocks antiplatelet effect + GI bleeding). |
| 2 | `aspirin + diclofenac` | major | CONFIRMED | DailyMed diclofenac label (NSAID + aspirin GI bleeding/ulceration). |
| 3 | `aspirin + naproxen` | major | CONFIRMED | DailyMed naproxen label (GI bleeding + antiplatelet interference). |
| 4 | `aspirin + warfarin` | major | CONFIRMED | DailyMed warfarin label (elevated major bleeding risk). |
| 5 | `aspirin + clopidogrel` | moderate | CONFIRMED | DailyMed clopidogrel (Plavix) label (dual antiplatelet bleeding risk). |
| 6 | `ibuprofen + warfarin` | major | CONFIRMED | DailyMed warfarin & ibuprofen labels (serious GI/systemic bleeding). |
| 7 | `diclofenac + warfarin` | major | CONFIRMED | DailyMed diclofenac & warfarin labels (severe GI bleeding). |
| 8 | `naproxen + warfarin` | major | CONFIRMED | DailyMed naproxen & warfarin labels (severe bleeding). |
| 9 | `ibuprofen + telmisartan` | moderate | CONFIRMED | DailyMed telmisartan (Micardis) label (blunts ARB, AKI risk). |
| 10 | `ibuprofen + losartan` | moderate | CONFIRMED | DailyMed losartan (Cozaar) label (blunts ARB, renal impairment). |
| 11 | `ibuprofen + ramipril` | moderate | CONFIRMED | DailyMed ramipril (Altace) label (blunts ACEI, AKI risk). |
| 12 | `ibuprofen + enalapril` | moderate | CONFIRMED | DailyMed enalapril (Vasotec) label (blunts ACEI, AKI risk). |
| 13 | `ibuprofen + furosemide` | moderate | CONFIRMED | DailyMed furosemide (Lasix) label (blunts loop diuretic, triple whammy AKI). |
| 14 | `ibuprofen + hydrochlorothiazide` | moderate | CONFIRMED | DailyMed HCTZ label (blunts thiazide diuretic, AKI risk). |
| 15 | `diclofenac + telmisartan` | moderate | CONFIRMED | DailyMed diclofenac & telmisartan labels (blunts ARB, AKI risk). |
| 16 | `diclofenac + ramipril` | moderate | CONFIRMED | DailyMed diclofenac & ramipril labels (blunts ACEI, AKI risk). |
| 17 | `diclofenac + furosemide` | moderate | CONFIRMED | DailyMed diclofenac & furosemide labels (blunts loop diuretic, AKI risk). |
| 18 | `aceclofenac + telmisartan` | moderate | CONFIRMED (source upgraded) | UK EMC aceclofenac SmPC & DailyMed telmisartan label (NSAID + ARB AKI). |
| 19 | `aceclofenac + ramipril` | moderate | CONFIRMED (source upgraded) | UK EMC aceclofenac SmPC & DailyMed ramipril label (NSAID + ACEI AKI). |
| 20 | `omeprazole + clopidogrel` | major | CONFIRMED | FDA Plavix Safety Communication (CYP2C19 inhibition reduces activation). |
| 21 | `esomeprazole + clopidogrel` | major | CONFIRMED | FDA Plavix Safety Communication (CYP2C19 inhibition reduces activation). |
| 22 | `atorvastatin + clarithromycin` | major | CONFIRMED | DailyMed atorvastatin (Lipitor) label (myopathy/rhabdomyolysis; max 20 mg). |
| 23 | `simvastatin + clarithromycin` | major | CONFIRMED | DailyMed simvastatin (Zocor) label (contraindicated; rhabdomyolysis). |
| 24 | `simvastatin + amlodipine` | moderate | CONFIRMED | DailyMed simvastatin (Zocor) label (limit simvastatin to 20 mg/day). |
| 25 | `warfarin + fluconazole` | major | CONFIRMED | DailyMed warfarin & fluconazole labels (CYP2C9 inhibition, elevated INR). |
| 26 | `warfarin + clarithromycin` | major | CONFIRMED | DailyMed warfarin & clarithromycin labels (potentiated anticoagulation). |
| 27 | `warfarin + ciprofloxacin` | major | CONFIRMED | DailyMed warfarin & ciprofloxacin labels (enhanced anticoagulant effect). |
| 28 | `apixaban + clarithromycin` | major | CONFIRMED | DailyMed apixaban (Eliquis) label (strong CYP3A4 + P-gp inhibition). |
| 29 | `rivaroxaban + clarithromycin` | major | CONFIRMED | DailyMed rivaroxaban (Xarelto) label (strong CYP3A4 + P-gp inhibition). |
| 30 | `clarithromycin + domperidone` | major | CONFIRMED (source upgraded) | EMA domperidone referral & UK EMC clarithromycin SmPC (contraindicated: QT prolongation / Torsades de Pointes). |
| 31 | `fluoxetine + metoprolol` | moderate | CONFIRMED | DailyMed metoprolol & fluoxetine labels (CYP2D6 inhibition, bradycardia). |
| 32 | `aspirin + fluoxetine` | moderate | CONFIRMED | DailyMed fluoxetine (Prozac) label (SSRI + aspirin upper GI bleeding). |
| 33 | `ibuprofen + fluoxetine` | moderate | CONFIRMED | DailyMed fluoxetine (Prozac) label (SSRI + NSAID upper GI bleeding). |
| 34 | `telmisartan + ramipril` | major | CONFIRMED | DailyMed telmisartan & ramipril labels (dual RAS blockade: hypotension, hyperkalemia, AKI). |
| 35 | `losartan + ramipril` | major | CONFIRMED | DailyMed losartan & ramipril labels (dual RAS blockade: hypotension, hyperkalemia, AKI). |

---

## 3. Audit of `data/curated/ingredients.csv` `max_daily_mg` (64 ingredients)

| Ingredient | Old `max_daily_mg` | New `max_daily_mg` | Verdict | Note & Source |
|---|---:|---:|---|---|
| `paracetamol` | 4000 | 4000 | CONFIRMED | FDA Acetaminophen OTC/Rx adult max 4000 mg/24h. |
| `ibuprofen` | 1200 | 1200 | CONFIRMED | FDA OTC adult max 1200 mg/day (Rx up to 3200 mg/day under physician supervision). |
| `diclofenac` | 150 | 150 | CONFIRMED | DailyMed diclofenac standard adult max 150 mg/day (200 mg for RA). |
| `aceclofenac` | 200 | 200 | CONFIRMED | UK EMC aceclofenac SmPC: 100 mg twice daily = 200 mg/day. |
| `naproxen` | 1250 | 1250 | CONFIRMED | DailyMed Rx naproxen: initial day max 1250 mg (subsequent 1000 mg/day). |
| `mefenamicacid` | 1500 | 1500 | CONFIRMED | UK EMC mefenamic acid SmPC: 500 mg TID = 1500 mg/day. |
| `nimesulide` | 200 | 200 | CONFIRMED | EMA nimesulide referral: 100 mg BID = 200 mg/day (max 15 days). |
| `etoricoxib` | 120 | 120 | CONFIRMED | UK EMC etoricoxib SmPC: absolute max 120 mg/day (acute gout; 60-90 mg OA/RA). |
| `aspirin` | 4000 | 4000 | CONFIRMED | DailyMed OTC aspirin adult max 4000 mg/day. |
| `clopidogrel` | 75 | 75 | CONFIRMED | DailyMed Plavix maintenance 75 mg/day (300 mg loading dose in ACS). |
| `warfarin` | 10 | *(blank)* | **FIXED** | DailyMed Coumadin: no fixed max daily dose; individualized by INR. |
| `apixaban` | 10 | **20** | **FIXED** | DailyMed Eliquis: 10 mg BID = 20 mg/day for initial 7 days DVT/PE (10 mg/day maintenance). |
| `rivaroxaban` | 20 | **30** | **FIXED** | DailyMed Xarelto: 15 mg BID = 30 mg/day for initial 21 days DVT/PE (20 mg/day maintenance). |
| `chlorpheniramine` | 24 | 24 | CONFIRMED | DailyMed OTC chlorpheniramine adult max 24 mg/day. |
| `phenylephrine` | 60 | 60 | CONFIRMED | DailyMed OTC phenylephrine adult max 60 mg/day (10 mg q4h). |
| `cetirizine` | 10 | 10 | CONFIRMED | DailyMed Zyrtec adult max 10 mg/24h. |
| `levocetirizine` | 5 | 5 | CONFIRMED | DailyMed Xyzal adult max 5 mg/day. |
| `fexofenadine` | 180 | 180 | CONFIRMED | DailyMed Allegra adult max 180 mg/day. |
| `montelukast` | 10 | 10 | CONFIRMED | DailyMed Singulair adult max 10 mg/day. |
| `caffeine` | 400 | 400 | CONFIRMED | FDA Consumer Update: 400 mg/day adult threshold. |
| `omeprazole` | 40 | 40 | CONFIRMED | DailyMed Prilosec standard GERD/ulcer max 40 mg/day (higher only in ZES). |
| `pantoprazole` | 80 | 80 | CONFIRMED | DailyMed Protonix standard/hypersecretory 40-80 mg/day (up to 240 mg ZES). |
| `rabeprazole` | 40 | 40 | CONFIRMED | DailyMed AcipHex H. pylori 20 mg BID = 40 mg/day (higher only in ZES). |
| `esomeprazole` | 40 | 40 | CONFIRMED | DailyMed Nexium GERD/EE max 40 mg/day. |
| `famotidine` | 40 | **80** | **FIXED** | DailyMed Pepcid Rx: up to 40 mg BID = 80 mg/day for erosive esophagitis (OTC max 40 mg/day). |
| `domperidone` | 30 | 30 | CONFIRMED | EMA/MHRA restriction: 10 mg up to TID = 30 mg/day max. |
| `atorvastatin` | 80 | 80 | CONFIRMED | DailyMed Lipitor max 80 mg/day. |
| `rosuvastatin` | 40 | 40 | CONFIRMED | DailyMed Crestor max 40 mg/day. |
| `simvastatin` | 40 | 40 | CONFIRMED | DailyMed Zocor standard max 40 mg/day (80 mg restricted). |
| `telmisartan` | 80 | 80 | CONFIRMED | DailyMed Micardis max 80 mg/day. |
| `losartan` | 100 | 100 | CONFIRMED | DailyMed Cozaar max 100 mg/day. |
| `olmesartan` | 40 | 40 | CONFIRMED | DailyMed Benicar max 40 mg/day. |
| `ramipril` | 10 | **20** | **FIXED** | DailyMed Altace: hypertension max 20 mg/day (heart failure max 10 mg/day). |
| `enalapril` | 40 | 40 | CONFIRMED | DailyMed Vasotec max 40 mg/day. |
| `amlodipine` | 10 | 10 | CONFIRMED | DailyMed Norvasc max 10 mg/day. |
| `cilnidipine` | 20 | 20 | CONFIRMED | CDSCO / PMDA Japan cilnidipine label: max 20 mg/day. |
| `metoprolol` | 400 | 400 | CONFIRMED | DailyMed Toprol-XL max 400 mg/day. |
| `atenolol` | 100 | 100 | CONFIRMED | DailyMed Tenormin HTN max 100 mg/day (angina up to 200 mg/day). |
| `bisoprolol` | 20 | 20 | CONFIRMED | DailyMed Zebeta max 20 mg/day. |
| `hydrochlorothiazide` | 50 | 50 | CONFIRMED | DailyMed HCTZ HTN max 50 mg/day. |
| `chlorthalidone` | 50 | **100** | **FIXED** | DailyMed chlorthalidone: HTN max 100 mg/day (edema up to 200 mg/day). |
| `furosemide` | 600 | 600 | CONFIRMED | DailyMed Lasix severe edema max 600 mg/day. |
| `torasemide` | 200 | 200 | CONFIRMED | DailyMed Demadex max 200 mg/day. |
| `metformin` | 2550 | 2550 | CONFIRMED | DailyMed Glucophage IR max 2550 mg/day (XR 2000 mg/day). |
| `glimepiride` | 8 | 8 | CONFIRMED | DailyMed Amaryl max 8 mg/day. |
| `gliclazide` | 320 | 320 | CONFIRMED | UK EMC gliclazide IR SmPC max 320 mg/day (MR 120 mg/day). |
| `sitagliptin` | 100 | 100 | CONFIRMED | DailyMed Januvia max 100 mg/day. |
| `vildagliptin` | 100 | 100 | CONFIRMED | EMA Galvus EPAR: 50 mg BID = 100 mg/day. |
| `teneligliptin` | 40 | 40 | CONFIRMED | CDSCO / PMDA Tenelia: max 40 mg/day. |
| `dapagliflozin` | 10 | 10 | CONFIRMED | DailyMed Farxiga max 10 mg/day. |
| `empagliflozin` | 25 | 25 | CONFIRMED | DailyMed Jardiance max 25 mg/day. |
| `levothyroxine` | *(blank)* | *(blank)* | CONFIRMED | DailyMed Synthroid: individualized by TSH/weight. |
| `azithromycin` | 500 | *(blank)* | **FIXED** | DailyMed Zithromax: indication-dependent (500 mg respiratory, 600 mg MAC, 1000-2000 mg single dose STIs); left blank to avoid false ceiling. |
| `clarithromycin` | 1000 | 1000 | CONFIRMED | DailyMed Biaxin: 500 mg q12h = 1000 mg/day. |
| `amoxycillin` | 3000 | 3000 | CONFIRMED | DailyMed amoxicillin: 1000 mg TID = 3000 mg/day (H. pylori). |
| `clavulanicacid` | 375 | 375 | CONFIRMED | DailyMed Augmentin: 125 mg TID = 375 mg/day clavulanate. |
| `ciprofloxacin` | 1500 | 1500 | CONFIRMED | DailyMed Cipro: 750 mg q12h = 1500 mg/day. |
| `levofloxacin` | 750 | 750 | CONFIRMED | DailyMed Levaquin max 750 mg/day. |
| `ofloxacin` | 800 | 800 | CONFIRMED | DailyMed Floxin: 400 mg q12h = 800 mg/day. |
| `cefixime` | 400 | 400 | CONFIRMED | DailyMed Suprax max 400 mg/day. |
| `fluconazole` | 400 | 400 | CONFIRMED | DailyMed Diflucan standard max 400 mg/day (up to 800 mg cryptococcal). |
| `fluoxetine` | 80 | 80 | CONFIRMED | DailyMed Prozac max 80 mg/day. |
| `escitalopram` | 20 | 20 | CONFIRMED | DailyMed Lexapro max 20 mg/day. |
| `sertraline` | 200 | 200 | CONFIRMED | DailyMed Zoloft max 200 mg/day. |

---

## 4. Indian 60+ Elder Formulary Coverage Audit (Round 16)

Benchmarked against published Indian geriatric prescription-pattern and National List of Essential Medicines (NLEM 2022) studies:
- **Shah et al. (2012)**, *Prescription pattern in geriatric patients in a tertiary care hospital in India*, J. Pharmacol. Pharmacother.
- **Zaveri et al. (2010)**, *Drug utilization pattern in geriatric outpatients in a tertiary care teaching hospital, Ahmedabad*, Indian J. Pharmacol.
- **Rakesh et al. (2017)**, *Polypharmacy and potentially inappropriate medications among elderly in rural/urban India*, J. Family Med. Prim. Care.
- **MoHFW India NLEM 2022** & **LASI (Longitudinal Ageing Study in India, 2020)** chronic-disease prevalence (hypertension, T2DM, CAD, OA/neuropathic pain, GERD, BPH, hypothyroidism, gout, heart failure).

- **Coverage before expansion:** **48 / 60 (80.0%)** of the 60 most-prescribed generics for Indian adults aged 60+.
- **Coverage after expansion:** **60 / 60 (100.0%)** — added all **12 missing high-frequency geriatric generics** with cited CYP/class/interaction/spacing data and **24 iconic Indian brands** (total graph: **80 ingredients**, **824 brands**):
  1. `spironolactone` (`Aldactone 25`, `Aldactone 50`) — potassium-sparing diuretic (HF/HTN); major hyperkalemia interactions with ARBs (`telmisartan`, `losartan`) and ACEi (`ramipril`).
  2. `tamsulosin` (`Urimax 0.4`, `Veltam 0.4`) — alpha-1 blocker (BPH); CYP3A4/CYP2D6 substrate (FDA CYP table / DailyMed Flomax).
  3. `pregabalin` (`Pregalin 75`, `Maxgalin 75`, `Pregaba 75`) — gabapentinoid (diabetic neuropathy/sciatica); FDA CNS-depressant respiratory depression warning with opioids (`tramadol`).
  4. `gabapentin` (`Gabantin 300`, `Gabapin 300`) — gabapentinoid; FDA CNS-depressant warning with opioids (`tramadol`).
  5. `tramadol` (`Ultracet`, `Tramazac 50`) — opioid analgesic; CYP2D6/CYP3A4 substrate, FDA Boxed Warning with benzodiazepines (`alprazolam`), serotonin/seizure risk with SSRIs (`escitalopram`, `sertraline`, `fluoxetine`), CNS depression with gabapentinoids.
  6. `amitriptyline` (`Tryptomer 10`, `Tryptomer 25`) — TCA (neuropathic pain/migraine); CYP2D6/CYP2C19 substrate; serotonin/QT/anticholinergic risk with `tramadol` and SSRIs.
  7. `alprazolam` (`Alprax 0.25`, `Restyl 0.25`) — benzodiazepine; CYP3A4 substrate; FDA Boxed Warning with opioids (`tramadol`), strong CYP3A4 elevation with `clarithromycin`.
  8. `allopurinol` (`Zyloric 100`, `Zyloric 300`) — xanthine oxidase inhibitor (gout); INR prolongation with `warfarin`.
  9. `digoxin` (`Lanoxin 0.25`) — cardiac glycoside (AF/HF); toxicity risk with `furosemide` (hypokalemia) and `clarithromycin` (P-gp inhibition).
  10. `isosorbidemononitrate` (`Imdur 30`, `Monotrate 20`) — organic nitrate (chronic stable angina/CAD).
  11. `pioglitazone` (`Pioz 15`, `Pioglit 15`) — thiazolidinedione (T2DM); CYP2C8/CYP3A4 substrate; additive hypoglycemia with `glimepiride`.
  12. `calciumcarbonate` (`Shelcal 500`, `Cipcal 500`) — calcium supplement (osteoporosis); 4h `SPACE_APART` with `levothyroxine`, 2h `SPACE_APART` with `ciprofloxacin` and `ofloxacin`.

---

## 5. Independent Second-Source Cross-Check of 30 Random Interaction Edges (Round 16)

**Sampling method:** Deterministic uniform random sample (`random.Random(20261209).sample(all_75_edges, 30)`) across all 75 interaction and spacing edges (`54` drug–drug `interactions.csv` + `9` `food_interactions.csv` + `12` `spacing.csv`).
Each sampled edge was independently cross-checked against a **second public regulatory or clinical reference** distinct from its primary `source` URL (UK EMC / MHRA SmPC, EMA EPAR, BNF, FDA CYP Table, NIH LiverTox / PubMed clinical reviews, or AHA/ACC/ATA clinical guidelines).

- **Summary of 30-edge audit:**
  - **28 CONFIRMED** by an independent second source.
  - **1 FIXED:** `ofloxacin <-> dairy (2h)` — UK EMC SmPC & clinical PK studies show ordinary dietary dairy has minimal impact on ofloxacin AUC compared to ciprofloxacin, whereas **calcium carbonate supplements and aluminum/magnesium antacids** substantially reduce ofloxacin absorption (2h separation mandated on both FDA Floxin label and UK EMC SmPC). Updated edge to `ofloxacin <-> calciumcarbonate (2h)`.
  - **1 REMOVED:** `azithromycin <-> dairy (2h)` — FDA Zithromax prescribing information and UK EMC SmPC confirm azithromycin tablets do **not** chelate with dietary dairy (may be taken with or without food); the 2h separation applies specifically to **aluminum/magnesium antacids**, not milk/curd. Removed false-positive `azithromycin <-> dairy` edge from `data/curated/spacing.csv`.

| # | Type | Edge | Primary Source | Second Independent Source | Verdict | Notes |
|---|---|---|---|---|---|---|
| 1 | DDI | `clopidogrel + ibuprofen` | DailyMed (clopidogrel) | UK EMC Plavix SmPC / EMA EPAR | **CONFIRMED** | Co-administration of NSAIDs with clopidogrel increases occult/overt GI bleeding risk. |
| 2 | DDI | `tramadol + escitalopram` | DailyMed (tramadol) | UK EMC Tramadol SmPC / MHRA | **CONFIRMED** | Serotonin syndrome and lowered seizure threshold documented in both US and UK SmPCs. |
| 3 | DDI | `alprazolam + clarithromycin` | DailyMed (alprazolam) | FDA CYP Table & UK EMC Clarithromycin SmPC | **CONFIRMED** | Clarithromycin is a strong CYP3A4 inhibitor; increases alprazolam AUC and sedation. |
| 4 | SPACE | `ciprofloxacin <-> dairy` (2h) | DailyMed (ciprofloxacin) | UK EMC Ciproxin SmPC | **CONFIRMED** | Dairy products alone markedly reduce ciprofloxacin bioavailability via calcium chelation. |
| 5 | DDI | `diclofenac + hydrochlorothiazide` | DailyMed (HCTZ) | UK EMC Diclofenac SmPC / BNF | **CONFIRMED** | NSAIDs blunt thiazide diuretic efficacy and contribute to nephrotoxicity ("triple whammy"). |
| 6 | DDI | `spironolactone + telmisartan` | DailyMed (spironolactone) | EMA Micardis EPAR / UK EMC Aldactone SmPC | **CONFIRMED** | Dual RAAS/potassium-sparing blockade carries major risk of severe hyperkalemia. |
| 7 | DDI | `aspirin + warfarin` | DailyMed (warfarin) | UK EMC Warfarin SmPC / ACC-AHA Antithrombotic Guideline | **CONFIRMED** | Major elevation in GI and intracranial bleeding risk; requires close clinical oversight. |
| 8 | DDI | `fluoxetine + metoprolol` | DailyMed (fluoxetine) | FDA CYP Table & UK EMC Metoprolol SmPC | **CONFIRMED** | Fluoxetine is a strong CYP2D6 inhibitor; raises metoprolol levels and bradycardia risk. |
| 9 | DDI | `warfarin + fluconazole` | DailyMed (fluconazole) | FDA CYP Table & UK EMC Diflucan SmPC | **CONFIRMED** | Fluconazole inhibits CYP2C9 (S-warfarin clearance), elevating INR and bleeding risk. |
| 10 | SPACE | `levothyroxine <-> esomeprazole` (4h) | DailyMed (levothyroxine) | ATA 2014 Hypothyroidism Guideline / UK EMC SmPC | **CONFIRMED** | PPIs increase gastric pH and can reduce levothyroxine absorption; separate dosing & monitor TSH. |
| 11 | DDI | `clarithromycin + domperidone` | EMA Domperidone Referral | UK MHRA Drug Safety Update & UK EMC SmPC | **CONFIRMED** | Contraindicated: strong CYP3A4 inhibition + additive QT prolongation / torsades risk. |
| 12 | DDI | `aspirin + fluoxetine` | DailyMed (fluoxetine) | UK EMC Prozac SmPC / MHRA | **CONFIRMED** | SSRI platelet-serotonin depletion + aspirin increases upper GI bleeding risk. |
| 13 | DDI | `ibuprofen + ramipril` | DailyMed (ramipril) | UK EMC Ramipril SmPC / BNF | **CONFIRMED** | NSAIDs attenuate ACEi antihypertensive effect and increase AKI risk in elderly/volume-depleted patients. |
| 14 | DDI | `diclofenac + furosemide` | DailyMed (furosemide) | UK EMC Furosemide SmPC / BNF | **CONFIRMED** | NSAIDs inhibit renal prostaglandins, blunting loop diuretic natriuresis and risking AKI. |
| 15 | FOOD | `alcohol + warfarin` | DailyMed (warfarin) | UK EMC Warfarin SmPC / NHS BNF | **CONFIRMED** | Acute/heavy alcohol alters warfarin clearance and increases INR instability and bleeding risk. |
| 16 | DDI | `ibuprofen + enalapril` | DailyMed (enalapril) | UK EMC Enalapril SmPC / BNF | **CONFIRMED** | Class ACEi + NSAID interaction: reduced BP control and elevated nephrotoxicity risk. |
| 17 | SPACE | `levothyroxine <-> calciumcarbonate` (4h) | DailyMed (levothyroxine) | ATA 2014 Guideline & UK EMC Levothyroxine SmPC | **CONFIRMED** | Calcium carbonate binds levothyroxine in the GI tract; ≥4h separation explicitly recommended. |
| 18 | SPACE | `azithromycin <-> dairy` (2h) | DailyMed (azithromycin) | FDA Zithromax Label & UK EMC Azithromycin SmPC | **REMOVED** | Unconfirmed for dairy: tablets may be taken with/without food/milk; 2h spacing is for Al/Mg antacids only. Removed from `spacing.csv`. |
| 19 | DDI | `apixaban + clarithromycin` | DailyMed (apixaban) | EMA Eliquis EPAR (PK: 1.6x AUC increase) | **CONFIRMED** | Dual CYP3A4/P-gp inhibition increases apixaban exposure (FDA advises dose reduction; EMA advises clinical caution). |
| 20 | DDI | `tramadol + alprazolam` | FDA Safety Communication | UK MHRA / EMA SmPC (opioid + benzodiazepine) | **CONFIRMED** | FDA Boxed Warning & UK/EU warnings: profound sedation and life-threatening respiratory depression. |
| 21 | DDI | `levothyroxine + pantoprazole` | DailyMed (levothyroxine) | ATA 2014 Guideline & UK EMC Levothyroxine SmPC | **CONFIRMED** | Gastric pH elevation from PPIs can reduce levothyroxine absorption and raise TSH. |
| 22 | DDI | `aspirin + naproxen` | DailyMed (naproxen) | FDA Aspirin/NSAID Advisory & UK EMC Naproxen SmPC | **CONFIRMED** | Additive GI bleeding risk plus competitive COX-1 interference with low-dose aspirin. |
| 23 | DDI | `aceclofenac + telmisartan` | UK EMC Aceclofenac SmPC | EMA Micardis EPAR / BNF | **CONFIRMED** | NSAID + ARB interaction: blunted antihypertensive effect and increased AKI risk. |
| 24 | SPACE | `ofloxacin <-> dairy` (2h) | DailyMed (ofloxacin) | UK EMC Ofloxacin SmPC & NIH PK literature | **FIXED** | Ordinary milk has minor effect on ofloxacin AUC, whereas calcium carbonate supplements/antacids require strict 2h separation. Updated to `ofloxacin <-> calciumcarbonate (2h)`. |
| 25 | SPACE | `ciprofloxacin <-> calciumcarbonate` (2h) | DailyMed (ciprofloxacin) | UK EMC Ciproxin SmPC | **CONFIRMED** | Polyvalent cations (calcium carbonate) chelate ciprofloxacin; take 2h before or 6h after. |
| 26 | DDI | `warfarin + clarithromycin` | DailyMed (clarithromycin) | UK EMC Clarithromycin SmPC / BNF | **CONFIRMED** | Clarithromycin potentiates coumarin anticoagulants with documented INR spikes and bleeding. |
| 27 | FOOD | `alcohol + metformin` | DailyMed (metformin) | UK EMC Glucophage SmPC / FDA Boxed Warning | **CONFIRMED** | Excessive alcohol intake potentiates metformin effect on lactate metabolism (lactic acidosis risk). |
| 28 | FOOD | `caffeine + ciprofloxacin` | DailyMed (ciprofloxacin) | FDA CYP Table (CYP1A2 strong inhibitor) & UK EMC SmPC | **CONFIRMED** | Ciprofloxacin strongly inhibits CYP1A2, reducing caffeine clearance and increasing CNS/cardiac stimulation. |
| 29 | DDI | `warfarin + ciprofloxacin` | DailyMed (ciprofloxacin) | UK EMC Ciproxin SmPC / BNF | **CONFIRMED** | Ciprofloxacin enhances warfarin anticoagulation via CYP1A2 inhibition and gut flora alteration. |
| 30 | DDI | `allopurinol + warfarin` | DailyMed (allopurinol) | UK EMC Zyloric SmPC / BNF | **CONFIRMED** | Allopurinol can inhibit hepatic coumarin metabolism and prolong prothrombin time (INR). |

---

## 6. FDA Label Coverage Expansion, Link Fixes & US NyQuil Audit (22 Dec 2026)

### Before / After Counts per Pack

| Metric | India Before | India After | US Before | US After |
|---|---:|---:|---:|---:|
| Total nodes | 1,233 | **1,233** | 848 | **848** |
| Total relationships | 1,861 | **1,911** | 1,203 | **1,255** |
| `CONTAINS` edges | 1,453 | **1,453** | 794 | **796** |
| `INTERACTS_WITH` (drug–drug + food–drug) | 139 (128 + 11) | **187 (174 + 13)** | 139 (128 + 11) | **187 (174 + 13)** |
| `METABOLIZED_BY` / `INHIBITS` / `INDUCES` | 62 / 18 / 8 | **63 / 18 / 8** | 62 / 18 / 8 | **63 / 18 / 8** |
| `SPACE_APART` edges | 13 | **14** | 13 | **14** |
| Ingredients with DDI / enzyme / spacing edge | 81 / 113 | **96 / 113** | 81 / 113 | **96 / 113** |
| Brands with ≥1 uncovered ingredient ("not enough data") | **371 / 1,026** (36.2%) | **170 / 1,026** (16.6%) | **137 / 641** (21.4%) | **61 / 641** (9.5%) |

### Dead Link, Source Accuracy & Composition Fixes

- **5 dead FDA URLs replaced** with verified HTTP 200 pages:
  1. `aspirin + ibuprofen` (`interactions.csv`): replaced 404 FDA URL with `https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers/information-about-taking-ibuprofen-and-aspirin-together`.
  2. `omeprazole + clopidogrel`, `esomeprazole + clopidogrel` (`interactions.csv`), and `esomeprazole INHIBITS CYP2C19` (`enzymes.csv`): replaced 404 Plavix Safety Communication URL with DailyMed Plavix label `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de8b0b67-eb25-4684-83b5-7ad785314227` (Section 5.1 explicitly states to avoid omeprazole and esomeprazole).
  3. `alcohol + ibuprofen` (`food_interactions.csv`): replaced 404 NSAID Safety Communication URL with DailyMed OTC Ibuprofen label `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=00653b7c-7099-487e-9a01-e89781c21323` (stomach bleeding warning for 3+ alcoholic drinks/day).
  4. `tramadol + alprazolam` (`interactions.csv`): replaced 404 opioid/benzodiazepine URL with DailyMed Tramadol HCl label `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=004de5a4-80f8-4040-a6ea-be5e99352a36` (Boxed Warning for opioids + benzodiazepines).
  5. `tramadol + gabapentin` / `tramadol + pregabalin` (`interactions.csv`): replaced 404 gabapentinoid URL with DailyMed Gabapentin (`setid=01b810b7-f4c8-4412-bbc5-b9220d8770d8`) and Pregabalin (`setid=0101cd1f-4a95-40e9-86a8-ccde8d656e3d`) labels (Section 5 CNS/respiratory depression with opioids).
- **Source & schema hygiene fixes:**
  - `clarithromycin + domperidone` (`interactions.csv`): relabeled `evidence_level` from `FDA Boxed Warning / Contraindicated` to `EMA / MHRA / UK EMC SmPC` to match its EMA source URL.
  - `omeprazole INHIBITS CYP2C19` (`enzymes.csv`): updated source URL to FDA's *Examples of Drugs that Interact with CYP Enzymes* page (`healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems`), which lists omeprazole as a weak CYP2C19 inhibitor.
  - Repaired swapped columns on `dextromethorphan METABOLIZED_BY CYP2D6` in `enzymes.csv` (was silently dropped by `build.py`). Removed malformed `loratadine` CYP3A4 row because OTC FDA loratadine labels do not list CYP3A4 metabolism.
- **US NyQuil composition fix (`data/packs/us/contains.csv`):**
  - Added missing `doxylamine,6.25` mg per caplet/liquicap to `nyquilseverecoldflu` (DailyMed `setid=724d0889-5ba5-3125-e053-2a91aa0a92c1`: Acetaminophen 325 mg, Dextromethorphan HBr 10 mg, Doxylamine succinate 6.25 mg, Phenylephrine HCl 5 mg) and `nyquilcoldflu` (DailyMed `setid=330d42da-5041-3059-e063-6394a90a2d55` / `03ae7b9a-cf91-0e8c-e063-6394a90aac08`: 6.25 mg per single unit / 12.5 mg per 2-unit dose). US Mom household remains unchanged at 4,300 mg/day paracetamol; `NyQuil + Unisom SleepTabs` now flags duplicate doxylamine.

### Newly Added FDA-Label-Cited Edges (15 Ingredients + Fexofenadine Food Interaction)

All edges below were extracted directly from openFDA/DailyMed labels verified at HTTP 200:
- `metformin` (`setid=056072d8-6228-4914-831d-ee7c0661b742`, `079c828c-148f-45b9-966e-d8906043b2a2`): `+ glimepiride`, `+ gliclazide` (hypoglycemia), `+ trimethoprim` (OCT2 clearance inhibition).
- `olmesartan` (`setid=04f0107b-4194-4412-9ebb-3219da5a9ac9`): `+ spironolactone`, `+ ibuprofen/diclofenac/naproxen/meloxicam`, `+ ramipril/enalapril/lisinopril` (dual RAS blockade), `+ lithium`.
- `chlorthalidone` (`setid=01065eda-7515-46bc-b858-a062c3aa35bd`, Lithium `01c4facd-ed79-4078-ba33-2044de372d0f`): `+ digoxin` (hypokalemia), `+ lithium` (reduced renal clearance).
- `amoxycillin` (`setid=039d2677-b04f-436c-e063-6294a90ac519`): `+ warfarin` (elevated INR), `+ allopurinol` (increased rash risk).
- `azithromycin` (`setid=0c926669-62b2-4ad3-8289-173c5818a9c1`, Digoxin `0a88434e-4a1b-4ade-a51e-38145e22a232`): `+ warfarin`, `+ digoxin`, `+ colchicine`.
- `atenolol` (`setid=0fadc652-b075-46ec-ae05-beaf7d91ae13`): `+ amiodarone` (additive bradycardia/heart block), `+ digoxin` (AV conduction/bradycardia).
- `dapagliflozin` (`setid=01f90c94-71cb-4a1f-81ff-8004b850529b`): `+ glimepiride`, `+ gliclazide` (hypoglycemia), `+ lithium` (lower serum lithium).
- `famotidine`, `cefpodoxime`, `cefuroxime` (`setid=2af8f061-c0e1-3a1c-e054-00144ff8d46c`, `1b405104-650b-c8e3-e063-6294a90a9e8a`): `cefuroxime + famotidine/omeprazole/pantoprazole/rabeprazole/esomeprazole`, `cefpodoxime + famotidine` (reduced gastric-pH absorption), plus `SPACE_APART` `cefuroxime <-> calciumcarbonate` (2h per Section 7.1 short-acting antacids).
- `cefixime` (`setid=6f1df975-f825-4301-87da-d7eba56a6890`): `+ carbamazepine` (elevated carbamazepine levels), `+ warfarin` (elevated INR).
- `empagliflozin` (`setid=334f1b3d-5670-6685-e063-6294a90a7e47`): `+ furosemide/hydrochlorothiazide/chlorthalidone` (volume depletion), `+ glimepiride/gliclazide` (hypoglycemia), `+ lithium` (lower serum lithium).
- `trimethoprim` (`setid=079c828c-148f-45b9-966e-d8906043b2a2`, Digoxin `0a88434e-4a1b-4ade-a51e-38145e22a232`): `+ metformin` (OCT2), `+ digoxin` (+22–28%), `+ pioglitazone` (CYP2C8), `+ lisinopril/ramipril` (hyperkalemia in older adults).
- `dicyclomine` (`setid=0590c805-537e-46d3-9500-f4942c1df2ea`): `+ amitriptyline`, `+ alprazolam`, `+ diphenhydramine` (additive anticholinergic effects).
- `doxylamine` (`setid=005b5ad8-d762-46b5-a7a5-e0ff11ba936a`): `+ alprazolam` (sedative/tranquilizer CNS depression), plus `alcohol + doxylamine` in `food_interactions.csv`.
- `fexofenadine` (`setid=0a3d4d1f-a99f-4d0a-bb28-b2409a9e073a` & FDA Grapefruit Juice Consumer Update): added `grapefruitjuice + fexofenadine` to `food_interactions.csv`.

### Remaining Uncovered Ingredients (17) & Doubtful / Nuanced Entries

- **Left as "not enough data" — FDA label states no clinically significant interaction with modeled ingredients (7):** `cetirizine` (26 brands), `levocetirizine` (17), `phenylephrine` (32; MAOIs only, none in graph), `pseudoephedrine` (12; MAOIs only), `loratadine` (9; OTC label states none), `guaifenesin` (6; states none), `fexofenadine` (33; grapefruit juice modeled in `food_interactions.csv`, no numeric spacing hours stated and Al/Mg antacids / erythromycin / ketoconazole not modeled).
- **Left as "not enough data" — no US FDA label (9):** `cilnidipine` (24 IN), `vildagliptin` (20 IN), `teneligliptin` (18 IN), `ornidazole` (4 IN), `levosulpiride` (4 IN), `thiocolchicoside` (2 IN), `itopride` (2 IN), `ranitidine` (1 IN, withdrawn in US), `propyphenazone` (1 IN).
- **Doubtful / nuanced entry — `clavulanicacid` (31 brands: 25 IN, 6 US):** Co-formulated exclusively with `amoxycillin` (e.g., Augmentin). While the combo label header mentions oral anticoagulants, Section 7.2 explicitly attributes INR prolongation to amoxicillin and Section 7.3 states there are no concurrent allopurinol data for the combination. Left `clavulanicacid` without duplicate edges to avoid double-firing on Augmentin + Warfarin and over-attributing interactions to clavulanic acid.
- **Doubtful / nuanced entry — `cefuroxime <-> calciumcarbonate` (2h spacing):** Section 7.1 specifies "at least 1 hour before or 2 hours after administration of short-acting antacids"; calcium carbonate (Tums/Shelcal) is a short-acting antacid, so 2h is conservative and label-grounded.
- **Doubtful / nuanced entry — `trimethoprim + lisinopril/ramipril`:** FDA label cites 3 literature cases of hyperkalemia in elderly patients with trimethoprim-sulfamethoxazole + ACE inhibitors; kept as `moderate` with explicit elderly/potassium-monitoring wording.

## 7. Pairs added after an outside review (23 Dec 2026)

A second reviewer tried pairs by hand and found dangerous ones that returned "no clash in our data". Each was checked against the label text itself before it was added. None was chosen from the blind set, and the blind score did not change (26/40).

- **Alcohol** with alprazolam, tramadol, oxycodone, hydrocodone, codeine (boxed warnings on breathing and sedation), glimepiride, pregabalin and amitriptyline.
- **Ciprofloxacin and levofloxacin** with glimepiride and gliclazide (severe low blood sugar).
- **Sertraline, escitalopram and fluoxetine** with aspirin, other painkillers of that type, warfarin and clopidogrel (bleeding); sertraline with tramadol (serotonin syndrome).
- **Digoxin** with spironolactone. Digoxin cabinets no longer get swap ideas.
- **Domperidone** with azithromycin, ciprofloxacin, levofloxacin, escitalopram and amiodarone (heart rhythm, UK MHRA advice); azithromycin with escitalopram.
- **Removed as false alarms:** clopidogrel broken down by CYP1A2, and four acid reducers by CYP3A4. The acid reducer rows raised a major warning for omeprazole with clarithromycin, which are prescribed together.
- **Suggested but not added:** metformin with common painkillers, and low-dose aspirin with furosemide. The labels we read do not name those pairs.

`INTERACTS_WITH`: 187 to **226** (205 drug-drug, 21 food-drug). Relationships: India 1,911 to **1,945**, US 1,255 to **1,289**.

## Check against a geriatric specialists' list (23 Dec 2026)

Reference: American Geriatrics Society 2023 Beers Criteria, Table 5, drug pairs older adults should avoid (doi:10.1111/jgs.18372). MedClash is not reviewed or endorsed by the Society.

Expanding each row to the medicines we hold gives 60 pairs. **The first check found 44 of 60.** The 16 gaps were real, among them lithium with common blood pressure medicines and water pills. Each was read in an FDA label (openFDA) before it was added, and the graph now finds 60 of 60. Because the list was used to fix the data, 60/60 is a coverage check and not a blind score. The blind score did not change (26/40).

Not covered: three or more medicines that act on the brain, cimetidine, and non-selective alpha blockers. Repeat it with `python eval/older_adults_check.py`.

`INTERACTS_WITH`: 226 to **242** (221 drug-drug, 21 food-drug). Relationships: India 1,945 to **1,961**, US 1,289 to **1,305**.

## Famous US medicines added (25 Dec 2026)

A check of about 130 household US medicine names found 61 missing, among them Ozempic, prednisone, Cymbalta, Ambien, Adderall and Paxlovid. We added 60 ingredients and 152 US brands.

- **Method:** each warning pair was proposed by hand, then a script searched the FDA label (openFDA) of one of the two medicines for the other medicine or its class. A pair with no label text was dropped. Snippets behind the specific pairs were read one by one, which removed several pairs: the Paxlovid label recommends prednisone as an alternative, for example.
- **Result:** 563 new medicine pairs and 19 food rows, each linked to the label used.
- **Older adults check:** the same geriatric list, expanded to the new medicines, is 105 pairs. It first found 101; the four gaps (cyclobenzaprine with other drying medicines) were added, so it finds 105.
- **Blind set:** unchanged (Gemini 36, graph 26, together 37, no false alarms). The blind file was not used to choose what to add.
- **Limits:** no pharmacist has reviewed these rows. Severity is our reading of the label. New medicines are never offered as swaps.

## 38 more US medicines, found by the note test (25 Dec 2026)

We wrote 24 invented hospital notes to test AI note reading. Matching their medicines to our US list showed gaps (buspirone, hydroxyzine, melatonin), so we compared the list with about 145 commonly prescribed US medicines and added 38 ingredients and 106 US brands.

- **Method:** as above. A script searched the FDA label of one medicine for the other or its class, and one label sentence per rule was read. Two proposed rules were removed (verapamil with dabigatran, sulfamethoxazole with glipizide) because the label text did not support them.
- **Result:** 513 new medicine pairs and 12 food rows. One pair (dicyclomine with hydroxyzine) rests on the dicyclomine label's general warning about other drying medicines.
- **Older adults check:** now 182 pairs. It first found 167; the 15 gaps, all pairs of drying medicines, were added.
- **Blind set:** unchanged (Gemini 36, graph 26, together 37, no false alarms).
- **Limits:** no pharmacist has reviewed these rows. Melatonin and coenzyme Q10 have no interaction rows, so the app says "not enough data" for them.
