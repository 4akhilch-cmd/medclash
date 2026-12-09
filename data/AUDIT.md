# MedClash Data Accuracy Audit (`data/AUDIT.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

Audited by AG-E against official regulatory sources:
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
