# MedClash Data Sources & Provenance

All data in `data/curated/` is derived from free, public, citable sources with zero proprietary or paid APIs.

## 1. Indian Medicine Brands & Compositions (`brands.csv`, `contains.csv`)
- **Primary dataset:** A-Z Medicines Dataset of India (public GitHub mirror: `https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/indian_medicine_data.csv`, originally compiled from Tata 1mg public pharmacy listings).
- **Extracted subset:** `data/raw/indian_medicine_subset.csv` contains the raw rows selected from the A-Z dataset, normalized to canonical generic ingredient keys and mg strengths.
- **Core household & OTC brands:** Verified against public Tata 1mg / CDSCO pharmacy listings (`https://www.1mg.com/`).

## 2. CYP450 Enzymes — Substrates, Inhibitors, and Inducers (`enzymes.csv`)
- **Primary source:** U.S. FDA — *Drug Development and Drug Interactions: Table of Substrates, Inhibitors and Inducers*
  `https://www.fda.gov/drugs/drug-interactions-labeling/healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems`
- **Grapefruit juice:** U.S. FDA Consumer Update — *Grapefruit Juice and Some Drugs Don't Mix*
  `https://www.fda.gov/consumers/consumer-updates/grapefruit-juice-and-some-drugs-dont-mix`

## 3. Direct Drug-Drug Interactions & Maximum Daily Doses (`interactions.csv`, `ingredients.csv`)
- **DailyMed (NIH / NLM FDA Drug Labels):** `https://dailymed.nlm.nih.gov/`
- **FDA Acetaminophen (Paracetamol) Information:** `https://www.fda.gov/drugs/information-drug-class/acetaminophen-information`
- **FDA Ibuprofen + Aspirin Safety Information:** `https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers/information-healthcare-professionals-concomitant-use-ibuprofen-and-aspirin`
- **FDA Clopidogrel + Omeprazole Drug Safety Communication:** `https://www.fda.gov/drugs/drug-safety-and-availability/fda-drug-safety-communication-reduced-effectiveness-plavix-clopidogrel-patients-who-are-poor`
- **FDA NSAID Drug Safety Communication:** `https://www.fda.gov/drugs/drug-safety-and-availability/fda-drug-safety-communication-nsaid`

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.
