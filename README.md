# MedClash

Mom takes **Tylenol** for pain and **NyQuil** for a cold. Different boxes, same drug inside: at our sample doses that is **4,300 mg of acetaminophen a day**, over the 4,000 mg adult limit, and neither box warns her about the other.

MedClash checks a family's whole medicine shelf, finds clashes like that one, and shows the proof.

**[▶ Try it live: medclash.vercel.app](https://medclash.vercel.app)** (no install, no account) · **[Demo video](https://youtu.be/afncut5KQ5E)** · **[3-minute judge path](JUDGES.md)**

## Why not just ask an AI?

We tested that, on the AI inside the app. Asked about one small case at a time, it got **59 of 60** right. Then we gave it 10 full shelves holding 39 known clashes, three times over:

| On 10 full shelves (39 known clashes) | Clashes found | Shelves with every clash found |
|---|---:|---:|
| The app's AI alone (3 runs; 18 answers from `gemini-3.5-flash-lite`, 12 from `gemini-3.1-flash-lite` when the first was busy) | 27-30 | 2-5 of 10 |
| MedClash graph alone | 30 | 3 of 10 |
| **AI + graph together** | **36-37** | **7-8 of 10** |

One the AI left out in all three runs is **Zocor 40 with Norvasc 5**: the [FDA label](https://www.accessdata.fda.gov/drugsatfda_docs/label/2012/019766s085lbl.pdf) caps simvastatin at 20 mg for anyone taking amlodipine, because together they can damage muscle. This shelf has 40 mg. The graph found it.

```bash
python eval/cabinet_check.py     # scores all three from the saved runs; no key, no network
```

**Limits:** the graph's 9 misses are all shelves holding a medicine it does not have, and the app says which one it could not check. The AI is a small Gemini model; a larger one may do better. Cases were written by an AI assistant from official labels without seeing our data ([`eval/blind_v3.jsonl`](eval/blind_v3.jsonl), [`eval/blind_v3_cabinets.jsonl`](eval/blind_v3_cabinets.jsonl), answers in [`eval/`](eval/)). On 60 single cases, the graph alone is **40 of 60** and raises **0 false alarms on 18 clean pairs**. Earlier runs on a smaller blind set are in [`eval/LLM-BASELINE.md`](eval/LLM-BASELINE.md). **The data has not been reviewed by a licensed pharmacist.**

![MedClash: the Tylenol + NyQuil double dose, the AI second opinion, the proof on the map, a food clash, a three-medicine kidney warning and the day plan](docs/img/hero.gif)

> **Information only, not medical advice. Check with your doctor or pharmacist.**

## Why it matters

Tylenol Extra Strength and NyQuil Severe Cold & Flu both contain acetaminophen. The warning is in the small print, and few people compare the small print of two boxes. The [FDA says](https://www.fda.gov/drugs/safe-use-over-counter-pain-relievers-and-fever-reducers/acetaminophen) not to use more than one acetaminophen product at a time. The CDC counts [more than 1.5 million US emergency visits a year](https://www.cdc.gov/medication-safety/data-research/facts-stats/index.html) for adverse drug events, and nearly 500,000 hospital stays. For acetaminophen alone, CDC researchers estimated [78,414 emergency visits a year](https://pubmed.ncbi.nlm.nih.gov/21565648/) (2006-07) outside drug abuse; most were self-harm, and about 17%, roughly 13,000 a year, were medicine-taking mistakes. In India one ingredient hides behind many brands (**77 of the 1,056** Indian brands in our data contain paracetamol): at our sample family's doses, **Dolo 650** + **Sinarest** add up to **4,100 mg/day** against the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information).

<sub>On the 4,000 mg ceiling: it is the FDA maximum on OTC labels for healthy adults. Some manufacturers label 3,000-3,250 mg/day, and lower limits apply with liver disease or regular alcohol use. MedClash flags the 4,000 mg ceiling and still shows the daily total, so a stricter limit can be checked by eye.</sub>

## Proof & benchmarks

- **Full shelves (`eval/blind_v3_cabinets.jsonl`, 10 shelves, 39 known clashes, 3 runs):** the app's AI **27-30**, graph alone **30**, together **36-37**; `python eval/cabinet_check.py`.
- **Single cases (`eval/blind_v3.jsonl`, 60 cases written without reading our data):** the app's AI **59/60**, graph alone **40/60**, **0 false alarms on 18 clean pairs**. Every graph miss is a medicine it does not hold, and it says so instead of guessing.
- **Medicines it knows:** about 2,000 checked by hand, plus **6,584 US products** from the openFDA NDC directory and **121,606 Indian products** from a public list, added only when every active ingredient is already in the graph (`python data/extended_index.py`).
- **Earlier blind set (`eval/heldout_v2.jsonl`, 40 cases, written without reading our data):** Gemini alone **36/40**, MedClash graph alone **26/40** (up from 20, 23, 24 as general coverage grew), AI + graph **37/40**, **0/6** false alarms on clean controls. All 14 remaining graph misses include a brand not yet in our graph.
- **Reproduce the blind-set result from the saved Gemini answers (no API key, no network, runs from a clean clone after setup):**

```bash
python eval/blind_check.py
```

- **The live app's own AI, same 40 blind cases:** 39 of 40 (one run, 25 Dec 2026). Its one mistake is a false alarm that the graph does not confirm. Details: [`eval/LLM-BASELINE.md`](eval/LLM-BASELINE.md).
- **Geriatric specialists' list (`python eval/older_adults_check.py`):** the American Geriatrics Society 2023 Beers Criteria name medicine pairs older adults should avoid. Expanded to the medicines we hold, that is 182 pairs. The first check found 44 of 60; every missing pair was then added from FDA label text, and after the medicine list grew the graph finds **182 of 182**. A coverage check, not a blind score, and not reviewed or endorsed by the Society ([details](data/AUDIT.md)).
- **Own 40-case ablation set (`eval/RESULTS.md`) & fuzzy names:** MedClash graph **40/40** (development set used while building rules) vs flat drug-pair table **9/40**; Gemini alone **27 strict / 35 lenient**. Typo, spoken, Hindi and Telugu names: **14/15**.
- **Vitamins and supplements add up too.** A shared vitamin is normal, so it raises no red card. MedClash adds the same nutrient across every product and compares it with the adult upper limit, for example 6,000 IU of vitamin D against 4,000 IU ([`queries/nutrient_total.cypher`](queries/nutrient_total.cypher), [sources](data/curated/SUPPLEMENT-SOURCES.md)).
- **Meals people name, and any other dish.** Type "creamed spinach" and the graph walks from the meal to the food to the medicine: Creamed spinach has leafy greens, which clash with warfarin in Jantoven 5. The graph knows 251 dishes and drinks. For any other dish, press one button: Gemini picks which of our food groups it has, you confirm, and the graph does the check ([`web/api/_lib/dish.ts`](web/api/_lib/dish.ts)). AI cannot add a warning of its own. A meal without one is shown as "no food warning in our data", never as harmless.
- **A hospital note becomes a checked cabinet.** Paste a discharge note or a family message. Gemini copies each medicine, strength, daily count and whether it was stopped; code then drops any name or quote that is not in the note; the names are matched on your device, you confirm, and the graph checks them ([`web/api/_lib/note.ts`](web/api/_lib/note.ts)). On 24 invented notes it had never seen (typos, stopped medicines, two with hidden instructions to the AI), it copied all 51 medicines and all 51 daily counts, and kept all 24 stopped medicines out. That scores the copying. Matching those 51 names to our US list then gave 36 straight matches, 7 that asked the person to choose, and 8 not found; we have added missing medicines since. An AI assistant wrote the notes, so real hospital papers will be harder. Notes, answers and scores: [`eval/notes/`](eval/notes/).
- **AI photo reading & private on-device strip scanner:**
  - **AI photo reading:** copies medicine names from one photo of several packs or a written list using Google Gemini, then matches each name on your device against the medicine graph; uncertain names are never pre-selected and nothing is added until you press Add. Photos sent for AI reading go to Google Gemini and are not stored by MedClash.
  - **Private on-device strip scanner (real photos first; tuned on these sets, not held-out — full table in [`docs/OCR.md`](docs/OCR.md)):**
    - **38 openly licensed real photos** (`data/strips/open/`, mostly European/US generic packs outside the Indian brand catalogue, 11 unreadable bare pills/non-Latin/warning-only): two-reading app engine gets **0** wrong auto-verifications, **0** exact Indian-catalogue Verified, **21/38 (55.3%)** *Please confirm* with the right medicine or ingredient in the 3 choices, **2/38 (5.3%)** *Please confirm* without it, **15/38 (39.5%)** *Can't read* (median 3.7 s). Legacy single-reading matcher: **23/38 (60.5%)**.
    - **96 synthetic strips** (rendered test strips, not real packs): **37** Verified right, **0** Verified wrong, **55** Please confirm, **4** Can't read (median 1.4 s). **8 in-app synthetic samples**: **6** Verified right, **2** glare samples held in Please confirm, **0** wrong.
- **What it cannot check, it says.** Every pair of medicines is marked *clash*, *no clash in our data*, or *not enough data: ask a pharmacist*.

## Try it in 10 seconds

**Live app (zero install; medicine checks run on your device via Relate WASM, with private on-device or optional AI photo reading):** **[medclash.vercel.app](https://medclash.vercel.app)**

**One click to a clash:** [US Mom: Tylenol + NyQuil, 4,300 mg/day](https://medclash.vercel.app/#country=us&person=Mom) · [India Mom: Dolo 650 + Sinarest, 4,100 mg/day](https://medclash.vercel.app/#country=in&person=Mom)

```bash
git clone https://github.com/4akhilch-cmd/medclash.git && cd medclash
python -m venv .venv && .venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -e .
python -m medclash --country us household Mom          # US pack
python -m medclash household Mom                       # India pack
cd web && npm install && npm run dev                   # browser app
```

## How it works

![Checking runs on your device; photos stay on your device with the private reader; choosing AI photo reading or AI second opinion sends that photo or list to Google Gemini without MedClash storing it](docs/img/architecture.png)

```mermaid
flowchart LR
    B["Brand<br/>Dolo 650, Tylenol"] -->|CONTAINS mg| I[Ingredient]
    I -->|IN_CLASS| C[DrugClass]
    I -->|METABOLIZED_BY| E[Enzyme]
    I -->|INTERACTS_WITH| I
    F["Food<br/>grapefruit, dairy"] -->|INHIBITS| E
    I -->|SPACE_APART| F
    P["Person<br/>Mom, Grandpa"] -->|TAKES| B
```

Every graph warning is a path through this graph. Curated interaction, enzyme and spacing edges link to their regulatory source (FDA/DailyMed, NIH, or EMA/UK EMC/CDSCO for non-US drugs); AI-only findings are labelled *AI only, not verified in our data*. Two country packs (India: 1,680 nodes, 3,512 relationships; US: 1,456 nodes, 3,140 relationships) share one ingredient/enzyme/interaction layer, and the browser app, CLI and caregiver agent share the named queries in `queries/`. The agent never writes free-form Cypher and never calls any medicine "safe": with no path, it says "no clash found in our data".

## The graph engine

**One file, no server.** Each country's whole graph (medicine knowledge plus household memory) is one embedded [Relate](https://neo4j.com/relate/) `.rl` file in this repo: [`data/medclash.rl`](data/medclash.rl) (India) and [`data/medclash-us.rl`](data/medclash-us.rl) (US), built by [`data/build.py`](data/build.py). One file needs no server, so the same graph serves the browser app (WebAssembly, on your device), the command-line tool and the caregiver agent, all through the 17 named queries in [`queries/`](queries/). The agent never writes free-form Cypher, and with no path it says "no clash found in our data", never "safe".

Feature by feature, with the command to see each one run: [`docs/RELATE.md`](docs/RELATE.md).

## What was built for SLAY HACKS

119 commits, 22-25 December 2026. The graph engine and the Indian medicine data came from an earlier hackathon (first commit 9 December); everything below is new work in this window, and `git log --since=2026-12-22` shows it.

- **US first.** A US country pack, 6,584 US products read from openFDA labels, US foods, US examples and a US doctor sheet.
- **Food and supplements.** 251 meals and drinks in the graph, daily totals for vitamins, minerals and herbs against the adult upper limit, and AI reading of any other dish.
- **The AI second opinion, reconciled.** Google Gemini reviews the same shelf; every finding is labelled confirmed, AI only, or graph only, with the graph path shown ([`web/src/secondOpinionReconcile.ts`](web/src/secondOpinionReconcile.ts)).
- **The full-shelf test.** 10 shelves, 39 known clashes, three runs, scored by [`eval/cabinet_check.py`](eval/cabinet_check.py); the result is the front page of the app.
- **Reading instead of typing.** A pasted hospital note, a photo of the strip read on your device, a pasted list, and voice search.
- **Rules added:** three brain medicines together, three kidney medicines together, prodrugs that may fail to work rather than build up, and the geriatric avoid list checked pair by pair.
- **The look.** A new first screen that opens on a real case, the day plan, the doctor page, and all of it in English, Hindi and Telugu.

## Docs

- [`JUDGES.md`](JUDGES.md): a 3-minute judge path
- [`docs/GUIDE.md`](docs/GUIDE.md): CLI, agent, MCP/HTTP/Bolt serving, household memory, screenshots, sample output
- [`docs/RELATE.md`](docs/RELATE.md): Relate feature-by-feature proof
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): system diagram, full graph model and counts, design decisions
- [`docs/OCR.md`](docs/OCR.md): read-twice strip scanner evaluation (real photos first, then synthetic)
- [`docs/DEVPOST.md`](docs/DEVPOST.md): the submission story
- [`docs/NEO4J.md`](docs/NEO4J.md): optional Neo4j Bolt bridge · [`docs/NEO4J-LIVE.md`](docs/NEO4J-LIVE.md): live Neo4j 5 parity check
- [`eval/LLM-BASELINE.md`](eval/LLM-BASELINE.md), [`eval/HELDOUT-V2.md`](eval/HELDOUT-V2.md), [`eval/RESULTS.md`](eval/RESULTS.md): benchmarks · [`data/release/`](data/release/): reusable India graph dataset
- Sources and licences: [`data/raw/LICENSES.md`](data/raw/LICENSES.md), [`data/raw/SOURCES.md`](data/raw/SOURCES.md), [`data/AUDIT.md`](data/AUDIT.md)

## Disclosure

MedClash uses open data. Checking runs on your device, and no account or key is needed. Photos stay on your device with the private reader; if you choose **AI photo reading**, that photo goes to Google Gemini, and MedClash does not store it. If you choose **AI reads the note**, the note's text goes to Google Gemini after labelled names, birth dates, phone numbers and emails are taken out; other private details can remain, so remove them first. MedClash does not store it. **AI dish reading** sends only the dish name. Two other features can send data only when you use them: the **AI second opinion** sends only the medicine and food names (no names, ages, doses or photos) to Google Gemini through our server function, and **voice search** uses your browser's speech service. In the command-line tool, the optional `--gemini` phrasing mode sends only the already-computed evidence payload (never free-form Cypher) to the Gemini API when you supply your own key. The `relate-db==1.6.0` package is pinned in `requirements.txt` and `pyproject.toml`.

## Clinical scope, limitations, and biggest remaining gaps

- **What it checks:** duplicate ingredients (with daily totals at household doses), two medicines from the same drug class, enzyme (CYP) paths, direct interactions, food interactions and dose spacing. It is not a diagnosis tool and does not judge whether a medicine is right for a person.
- **Coverage (biggest remaining gap):** 1,056 Indian and 936 US brands mapped to 237 ingredients, with 1,392 interaction edges (1,324 between medicines or supplements, 68 with food) and 25 spacing edges. All 14 blind-set graph misses involve brands not yet in our graph, and 46 of 237 ingredients (mostly vitamins, allergy and cold medicines) remain uncovered ("not enough data"). A name that matches no brand, or matches several products, is reported as **not checked**, never as "no clash".
- **No pharmacist review yet:** sources are FDA drug labels (DailyMed), FDA safety communications, NIH pages, and EMA/UK EMC/CDSCO for non-US drugs (see [`data/AUDIT.md`](data/AUDIT.md)), but the dataset has not yet been reviewed by a licensed pharmacist.
- **Adult label doses only:** no children's dosing, no kidney or liver dose adjustment, no pregnancy or breastfeeding guidance, no allergies.
- **High-risk cabinets get no swap suggestions:** with a blood thinner, an ACE inhibitor or ARB plus a diuretic, lithium, methotrexate or digoxin, MedClash says "Ask a pharmacist before changing anything in this cabinet" ([`queries/high_risk_cabinet.cypher`](queries/high_risk_cabinet.cypher)).
- **Real-world strip OCR:** on 38 real Wikimedia photos, curved/angled boxes and non-Latin packaging still produce 15/38 *Can't read* and 2/38 wrong suggestions in *Please confirm* (0 wrong auto-verifications; [`docs/OCR.md`](docs/OCR.md)).
- **Demo households** (Mom, Dad, Grandpa) are synthetic, not real patients.
- **Found an error?** Please [open an issue](https://github.com/4akhilch-cmd/medclash/issues) with the medicine names and the source you checked.

## Disclaimer

**Information only, not medical advice. Check with your doctor or pharmacist.** MedClash never labels any combination "safe": when no interaction path exists in the curated dataset, it reports *"no clash found in our data"*.

---

AI coding assistants: **Google Antigravity** and **Claude Code**. App technologies: **Google Gemini** (optional AI second opinion, optional AI photo reading, and CLI `--gemini` phrasing) and **Relate by Neo4j** (embedded graph database). The graph engine began at the Relate by Neo4j hackathon (first commit 9 Dec 2026); what was added for SLAY HACKS is listed above. Licensed under the [MIT License](LICENSE).
