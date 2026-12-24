# Supplement Limits and Drug Interaction Sources

> Information only, not medical advice. Check with your doctor or pharmacist.

Every adult Tolerable Upper Intake Level (UL) and every supplement–medicine interaction in MedClash is sourced from a page opened during curation. Note: `ods.od.nih.gov` returned HTTP 403 to automated HTTP requests in this environment, so adult ULs were verified directly from the official US/Canada National Academies (Institute of Medicine) Dietary Reference Intakes tables published by Health Canada, and herb/omega-3 and medication interaction quotes were verified directly from NIH NCCIH, NIH MedlinePlus, and FDA DailyMed SPL drug labels.

---

## 1. Adult Tolerable Upper Intake Levels (ULs)

### Vitamins
Source page (opened): `https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-vitamins.html`

- **Vitamin A (`vitamina`) — 3 mg/day (3,000 mcg RAE preformed retinol)**
  - Quote: "19–30 y ... Vitamin A ... UL 3,000 μg/day (RAE) ... UL as preformed vitamin A only. Beta-carotene supplements are advised only to serve as a provitamin A source for individuals at risk of vitamin A deficiency."
- **Vitamin B1 / Thiamin (`vitaminb1`) — No UL published (empty `max_daily_mg`)**
  - Quote: "Due to lack of suitable data, ULs could not be established for thiamin and riboflavin."
- **Vitamin B2 / Riboflavin (`vitaminb2`) — No UL published (empty `max_daily_mg`)**
  - Quote: "Due to lack of suitable data, ULs could not be established for thiamin and riboflavin."
- **Vitamin B3 / Niacin (`vitaminb3`) — 35 mg/day**
  - Quote: "19–30 y ... Niacin ... UL 35 ... The UL for niacin applies only to synthetic forms obtained from supplements, fortified foods, or a combination of the two."
- **Vitamin B6 (`vitaminb6`) — 100 mg/day**
  - Quote: "19–30 y ... Vitamin B6 mg/day ... UL 100"
- **Folic Acid (`folicacid`) — 1 mg/day (1,000 mcg folic acid)**
  - Quote: "19–30 y ... Folate ... UL 1,000 ... The UL for folate applies only to synthetic forms obtained from supplements, fortified foods, or a combination of the two. The UL values are expressed as micrograms of folic acid, not micrograms of DFEs."
- **Vitamin B12 (`vitaminb12`) — No UL published (empty `max_daily_mg`)**
  - Quote: "Due to lack of suitable data, ULs could not be established for vitamin B12, pantothenic acid or biotin."
- **Vitamin C (`vitaminc`) — 2,000 mg/day**
  - Quote: "19–30 y ... Vitamin C mg/day ... UL 2,000"
- **Vitamin D3 (`vitamind3`) — 0.1 mg/day (100 mcg / 4,000 IU)**
  - Quote: "19–30 y ... Vitamin D ... UL 100 μg/day ... UL 4,000 IU/day ... The DRI values for vitamin D published in 2011 supersede the previous values published in 1997."
- **Vitamin E (`vitamine`) — 1,000 mg/day**
  - Quote: "19–30 y ... Vitamin E ... UL 1,000 mg/day ... The UL for vitamin E applies only to synthetic vitamin E (all isomeric forms) obtained from supplements, fortified foods, or a combination of the two."
- **Vitamin K (`vitamink`) — No UL published (empty `max_daily_mg`)**
  - Quote: "Due to lack of suitable data, a UL could not be established for vitamin K."
- **Biotin (`biotin`) — No UL published (empty `max_daily_mg`)**
  - Quote: "Due to lack of suitable data, ULs could not be established for vitamin B12, pantothenic acid or biotin."

### Minerals / Elements
Source page (opened): `https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-elements.html`

- **Iron (`iron`) — 45 mg/day**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Iron mg/day ... UL 45"
- **Zinc (`zinc`) — 40 mg/day**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Zinc mg/day ... UL 40"
- **Magnesium (`magnesium`) — 350 mg/day (supplements/pharmacological only)**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Magnesium mg/day ... UL 350 ... The UL for magnesium represents intake from a pharmacological agent only and does not include intake from food and water."
- **Selenium (`selenium`) — 0.4 mg/day (400 mcg)**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Selenium μg/day ... UL 400"
- **Copper (`copper`) — 10 mg/day (10,000 mcg)**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Copper μg/day ... UL 10,000"
- **Iodine (`iodine`) — 1.1 mg/day (1,100 mcg)**
  - Quote: "19-30 y / 31-50 y / 51-70 y ... Iodine μg/day ... UL 1,100"

### Omega-3 and Herbs (No National Academies UL published; empty `max_daily_mg`)
- **Omega-3 EPA+DHA (`omega3`)** — `https://www.nccih.nih.gov/health/omega3-supplements-what-you-need-to-know`
  - Quote: "A 2019 review of the VITAL, ASCEND, and REDUCE-IT trials concluded that the findings of each study showed that for the general population, consuming 1 gram per day of omega-3 fatty acids provides some benefits to cardiovascular health." (No IOM UL published.)
- **Ashwagandha (`ashwagandha`)** — `https://www.nccih.nih.gov/health/ashwagandha`
  - Quote: "Ashwagandha is not recommended for people who are about to have surgery, or for those who have autoimmune or thyroid disorders." (No IOM UL published.)
- **Curcumin (`curcumin`)** — `https://www.nccih.nih.gov/health/turmeric`
  - Quote: "If you take any type of medicine, talk with your health care provider before using any herbal product; some herbs and medicines interact in harmful ways." (No IOM UL published.)
- **Ginkgo Biloba (`ginkgo`)** — `https://www.nccih.nih.gov/health/ginkgo`
  - Quote: "Ginkgo may increase the risk of bleeding in people who are taking anticoagulant drugs, such as warfarin." (No IOM UL published.)
- **St John's Wort (`stjohnswort`)** — `https://www.nccih.nih.gov/health/st-johns-wort-and-depression-in-depth`
  - Quote: "St. John's wort limits the effectiveness of many prescription medicines." (No IOM UL published.)

---

## 2. Supplement–Medicine Spacing Rules (`data/curated/spacing.csv`)

- **Levothyroxine + Iron (4 hours)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1e11ad30-1041-4520-10b0-8f9d30d30fcc` (Synthroid FDA label)
  - Quote: "Inform patients that agents such as iron and calcium supplements and antacids can decrease the absorption of levothyroxine. Instruct patients not to take SYNTHROID tablets within 4 hours of these agents."
- **Levothyroxine + Magnesium (4 hours)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1e11ad30-1041-4520-10b0-8f9d30d30fcc` (Synthroid FDA label)
  - Quote: "Antacids (e.g., aluminum & magnesium hydroxides, simethicone) ... may cause hypochlorhydria, affect intragastric pH, and reduce levothyroxine absorption." and "Administer SYNTHROID at least 4 hours before or after drugs known to interfere with SYNTHROID absorption."
- **Ciprofloxacin + Iron, Zinc, Magnesium (2 hours before or 6 hours after; stored as `hours=2` matching existing ciprofloxacin spacing rows)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=348e810c-e572-f3d2-e063-6394a90a0855` (Ciprofloxacin tablet FDA label)
  - Quote: "Ciprofloxacin should be taken at least two hours before or six hours after Multivalent cation-containing products administration" (defined as "magnesium/aluminum antacids ... or products containing calcium, iron, or zinc and dairy products").
- **Levofloxacin + Iron, Zinc, Magnesium (2 hours)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=70c87464-1806-480a-8ebd-3f02987ff436` (Levofloxacin FDA label)
  - Quote: "Antacids containing magnesium, or aluminum, as well as sucralfate, metal cations such as iron, and multivitamin preparations with zinc or didanosine should be taken at least two hours before or two hours after oral levofloxacin administration."
- **Doxycycline + Iron, Magnesium (2 hours)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=49f82130-6f8a-412c-b625-e75906e74675` (Doxycycline hyclate FDA label)
  - Quote: "Absorption of tetracyclines is impaired by antacids containing aluminum, calcium, or magnesium, and iron containing preparations, and by bismuth subsalicylate."
- **Gabapentin + Magnesium (2 hours)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=97935fd9-1d4a-43b6-a5d9-de994591187b` (Neurontin FDA label)
  - Quote: "The mean bioavailability of gabapentin was reduced by about 20% with concomitant use of an antacid (Maalox) containing magnesium and aluminum hydroxides. It is recommended that gabapentin be taken at least 2 hours following Maalox administration."

---

## 3. Direct Supplement–Medicine Interactions (`data/curated/interactions.csv`)

- **Vitamin K + Warfarin (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19a69a72-ac5d-45d5-a94d-a5aaecbe4730` (Jantoven / Warfarin FDA label)
  - Quote: "decreased INR response: increased vitamin K intake or hereditary warfarin resistance."
- **Vitamin E + Warfarin (moderate)**
  - URL: `https://medlineplus.gov/vitamine.html` (NIH MedlinePlus)
  - Quote: "Vitamin E supplements may be harmful for people who take blood thinners and other medicines. Check with your health care provider before taking the supplements."
- **Ginkgo Biloba + Warfarin (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19a69a72-ac5d-45d5-a94d-a5aaecbe4730` (Jantoven / Warfarin FDA label; also confirmed by `https://www.nccih.nih.gov/health/ginkgo`)
  - Quote: "Some botanicals may cause bleeding events when taken alone (e.g., garlic and Ginkgo biloba) and may have anticoagulant, antiplatelet, and/or fibrinolytic properties. These effects would be expected to be additive to the anticoagulant effects of JANTOVEN."
- **Omega-3 (EPA+DHA) + Warfarin (moderate)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=21cfa4ce-0b05-47ed-b268-339eb1b83b75` (Lovaza / Omega-3-acid ethyl esters FDA label)
  - Quote: "Omega-3-acids may prolong bleeding time. Patients taking LOVAZA and an anticoagulant or other drug affecting coagulation (e.g., anti-platelet agents) should be monitored periodically."
- **St John's Wort + Warfarin (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19a69a72-ac5d-45d5-a94d-a5aaecbe4730` (Jantoven / Warfarin FDA label; also confirmed by `https://www.nccih.nih.gov/health/st-johns-wort-and-depression-in-depth`)
  - Quote: "Some botanicals and foods can interact with JANTOVEN through CYP450 interactions (e.g., echinacea, grapefruit juice, ginkgo, goldenseal, St. John's wort)."
- **St John's Wort + Apixaban (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7be1f4c1-bb2f-4ded-ae9a-515d2a22f93e` (Eliquis FDA label)
  - Quote: "Avoid concomitant use of ELIQUIS with combined P-gp and strong CYP3A4 inducers (e.g., rifampin, carbamazepine, phenytoin, St. John's wort) because such drugs will decrease exposure to apixaban."
- **St John's Wort + Rivaroxaban (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d0e105f6-28f3-45ee-83bd-7d458835242b` (Xarelto FDA label)
  - Quote: "Avoid concomitant use of XARELTO with drugs that are combined P-gp and strong CYP3A inducers (e.g., carbamazepine, phenytoin, rifampin, St. John's wort)."
- **St John's Wort + Fluoxetine (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c88f33ed-6dfb-4c5e-bc01-d8e36dd97299` (Prozac FDA label)
  - Quote: "The concomitant use of serotonergic drugs (including ... St. John's Wort) with PROZAC increases the risk of serotonin syndrome."
- **St John's Wort + Sertraline (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fda754f6-d0f3-4dce-a17a-927d64f912f7` (Zoloft FDA label)
  - Quote: "Caution patients about the risk of serotonin syndrome, particularly with the concomitant use of ZOLOFT with other serotonergic drugs including ... St. John's Wort."
- **St John's Wort + Escitalopram (major)**
  - URL: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=13bb8267-1cab-43e5-acae-55a4d957630a` (Lexapro FDA label)
  - Quote: "Concomitant use of Lexapro and other serotonergic drugs (including ... St. John's Wort) increases the risk of serotonin syndrome."

---

## Added on 23 December 2026

- **Boron (`boron`) — 20 mg/day.** Adult upper intake level, National Academies Dietary Reference Intakes.
- **Creatine (`creatine`), shilajit (`shilajit`), ashwagandha (`ashwagandha`)**: no official upper level is published, so the app says "no official upper limit" and never a number.
- **Ashwagandha with medicines** (`interactions.csv`): NIH NCCIH, https://www.nccih.nih.gov/health/ashwagandha, says it may interact with some medicines, including those for diabetes, high blood pressure, immune suppression, sedation, seizures and thyroid hormone. Severity is `moderate` and the wording is "might interact".
- **Soy and high-fibre food with levothyroxine** (`food_interactions.csv`): Synthroid label, https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1e11ad30-1041-4520-10b0-8f9d30d30fcc: "Soybean flour, cottonseed meal, walnuts, and dietary fiber may bind and decrease the absorption". The label gives no hours, so none are shown.
- **Indian products**: pharmacy product pages are recorded per row in `data/raw/pharmeasy_in_supplements.json` and `brands.csv`. Where a page was unclear, the strength is empty and the app says "a strength is not confirmed".
- **Meals** (`meals.csv`): only the foods that define the dish are linked. Recipes differ, so this is a prompt to ask, not a measurement.
- **Low-sodium salt (potassium)** with spironolactone, telmisartan, losartan, enalapril, ramipril and lisinopril: FDA labels and NIH MedlinePlus say to avoid or ask before using potassium salt substitutes.
- **Potassium-rich food with spironolactone:** NIH MedlinePlus names bananas, prunes, raisins and orange juice. Coconut water, avocado and potato are our own additions to that food group.
- **Fruit juice with fexofenadine, bran with digoxin, alcohol with methotrexate, naproxen and meloxicam:** FDA labels, linked per row.
- **Milk and dairy with iron:** NHS (UK) page on ferrous sulfate. The page also names tea and coffee; we leave plain ones out because our caffeine group holds cola too, which would get a wrong warning. **Caffeine with theophylline:** NIH MedlinePlus.
- **Dishes read by AI** are never stored in the data. They only choose from the food groups above.
