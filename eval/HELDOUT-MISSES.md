# Held-Out Misses (eval/heldout.jsonl)

Honest score from `python eval/benchmark.py`: **MedClash on Relate 17/30 (56.7%) before data fixes**, flat pairwise table 8/30 (26.7%). The main 40-case suite is 40/40; those cases were used while building the rules, so the held-out number is the fair estimate of coverage on unseen cases.

The 17 passes include all food, spacing, duplicate-ingredient and same-class cases. All 13 misses share one cause: the database does not hold the brand (or its generic and interaction edge) that the case names. The query rules are not what fails. Where both ingredients exist (heldout-18), the rule fires as soon as the brand resolves.

**After data fixes: 30/30.** The data fixes listed at the bottom of this file were applied (10 ingredients, brands, cited INTERACTS_WITH and enzyme edges), and no query or agent rule changed. These 30 cases are now regression cases, not unseen; see `eval/heldout_v2.jsonl` for a fresh blind set.

Classification: data gap = the graph lacks a brand, ingredient or edge; rule gap = the data is present but a query or agent rule does not use it; out of scope = outside what MedClash claims to cover.

| ID | Case | Class | Reasoning |
|---|---|---|---|
| heldout-01 | Warf 5 + Cordarone 200 | data gap | `Cordarone` brand and the Amiodarone ingredient (with its INHIBITS CYP2C9/3A4 edges) are absent. |
| heldout-02 | Viagra 50 + Imdur 30 | data gap | `Viagra` and the Sildenafil ingredient are absent, so no PDE5-inhibitor/nitrate INTERACTS_WITH edge exists. |
| heldout-03 | Folitrax 7.5 + Brufen 400 | data gap | `Folitrax` and Methotrexate are absent. |
| heldout-04 | Licab 400 + Voveran 50 | data gap | `Licab` and Lithium are absent. |
| heldout-05 | R-Cin 450 + Atorva 20 | data gap | `R-Cin` and Rifampicin (CYP3A4 inducer) are absent. |
| heldout-06 | Tegretol 200 + Amlong 5 | data gap | `Tegretol` and Carbamazepine (CYP3A4 inducer) are absent. `Amlong` exists under a different strength name. |
| heldout-07 | Claribid 500 + Zycolchin 0.5 | data gap | `Zycolchin` and Colchicine are absent; Clarithromycin is present. |
| heldout-08 | Eptoin 100 + Forcan 150 | data gap | `Eptoin` and Phenytoin are absent; Fluconazole is present. |
| heldout-18 | Claribid 500 + Domstal | data gap | The Domperidone-Clarithromycin INTERACTS_WITH edge exists, but the `Domstal` brand is missing, so the pair never resolves. |
| heldout-23 | Zyloric 100 + Azoran 50 | data gap | `Azoran` and Azathioprine are absent. |
| heldout-24 | Amaryl 2 + Forcan 150 | data gap | `Amaryl` brand is absent (Glimepiride exists but no brand points to it); there is also no Fluconazole-to-CYP2C9-substrate path for Glimepiride. |
| heldout-25 | Eliquis 2.5 + Claribid 500 | data gap | Only `Eliquis 5mg` exists; the Apixaban-Clarithromycin edge exists, so adding the 2.5 mg brand fixes it. |
| heldout-26 | Metolar XR 50 + Fludac 20 | data gap | Only `Metolar 25` and `Metolar 50` exist (no XR); the Metoprolol-Fluoxetine edge exists. |

Rule gaps: none found. Out of scope: none; every case is a documented, label-sourced interaction that fits the graph model.

## Data fixes requested from the data owner

Add brands (each with CONTAINS, strength and a `source`):
- Cordarone 200 (Amiodarone), Viagra 50 (Sildenafil), Folitrax 7.5 (Methotrexate), Licab 400 (Lithium), R-Cin 450 (Rifampicin), Tegretol 200 (Carbamazepine), Zycolchin 0.5 (Colchicine), Eptoin 100 (Phenytoin), Domstal (Domperidone), Azoran 50 (Azathioprine), Amaryl 2 (Glimepiride), Eliquis 2.5 (Apixaban), Metolar XR 50 (Metoprolol).

Add ingredients and edges:
- Warfarin-Amiodarone, Sildenafil-Isosorbide Mononitrate (contraindicated), Methotrexate-Ibuprofen, Lithium-Diclofenac, Clarithromycin-Colchicine, Phenytoin-Fluconazole, Allopurinol-Azathioprine (all INTERACTS_WITH, with severity, effect and source).
- Rifampicin INDUCES CYP3A4 (Atorvastatin substrate) and Carbamazepine INDUCES CYP3A4 (Amlodipine substrate); Fluconazole INHIBITS CYP2C9 with Glimepiride as a CYP2C9 substrate.
- Alias Amlong 5 to the existing Amlong brand.
