# MedClash — Final 90-Second Demo Script

**Target length:** 90 seconds (1:30)  
**Narration word count:** ~201 words (≤ 220 words, ~2.2 words/sec for calm delivery)  
**Pre-flight checklist:**
- Open the MedClash browser app (**[medclash.vercel.app](https://medclash.vercel.app)** or `cd web && npm run dev`) at 1920×1080 on **Grandpa**'s household preset.
- Have a clean terminal open at the repository root with `.venv` activated (font size 16pt+).
- Keep `agent/mcp_smoke.py` ready (`relate` CLI installed).

---

| Time | Beat & On-Screen Action | Spoken Narration |
|---|---|---|
| **0:00 – 0:08** | **1. Hook.** Title card + quick flash of `Dolo 650`, `Crocin Cold & Flu`, `Sinarest` converging on `Paracetamol` in the browser. | *"Dolo 650, Crocin Cold & Flu, Sinarest: three Indian brands, one paracetamol. Families accidentally double doses every day. MedClash shows hidden clashes as Relate graph paths."* |
| **0:08 – 0:16** | **2. Grandpa household clashes.** Switch to **Grandpa** (`Ecosprin 75`, `Telma 40`, `Lasix 40`, `Voveran 50`, `Glycomet 500`). Four clash cards appear in red/amber. | *"Open Grandpa's five-medicine cabinet. Relate runs directly in WebAssembly with zero backend, flagging four clashes — including the NSAID, ARB, and diuretic triple whammy."* |
| **0:16 – 0:25** | **3. Path + Show Cypher.** Zoom into the Cytoscape path diagram (`Ecosprin 75 -[CONTAINS]-> Aspirin -[IN_CLASS]-> NSAID <-[IN_CLASS]- Diclofenac <-[CONTAINS]- Voveran 50`) and click **Show Cypher** + hover the FDA/DailyMed citation link. | *"Every warning is a multi-hop path with an FDA or DailyMed citation. Click Show Cypher to inspect the exact query Relate ran."* |
| **0:25 – 0:34** | **4. Refusal, then a swap (count drops).** Scroll Grandpa's results: instead of swaps, the amber card says *Ask a pharmacist before changing anything in this cabinet* (ARB + diuretic, `high_risk_cabinet.cypher`). Switch to **Dad** (`Clopilet 75`, `Omez 20`, `Atorva 10`), click **Apply swap** on `Omez 20` -> `Facid 20` (famotidine). Watch the clash counter drop. | *"Grandpa takes a blood-pressure pill and a water pill, so MedClash suggests no swaps: ask a pharmacist. Dad's stomach pill blocks the enzyme that activates his heart pill. NOT EXISTS finds famotidine with no clash in our data, and the count drops live."* |
| **0:34 – 0:44** | **5. Strip photo scan.** Click **Scan strip / box**, run a strip photo (or sample strip), show offline Tesseract OCR matching via Relate's vector index, and confirm adding the chip. | *"Or scan a medicine strip. Offline Tesseract OCR feeds Relate's trigram vector index to match Indian brands automatically."* |
| **0:44 – 0:51** | **6. Hindi.** Click **हिन्दी** in the language switcher; UI controls, clash cards, and disclaimer switch cleanly to Hindi while keeping brand names readable. | *"Toggle Hindi — or Telugu — so parents can read every explanation and disclaimer in their own language."* |
| **0:51 – 1:03** | **7. Assistant "Can Grandpa take Brufen?".** Switch to terminal and run `python agent/ask.py "Can Grandpa take Brufen for knee pain?"`. Highlight the quoted graph paths and FDA sources. | *"The same `.rl` file powers our offline caregiver assistant. Ask 'Can Grandpa take Brufen?' It runs named queries only, quotes exact paths, and never guesses."* |
| **1:03 – 1:13** | **8. MCP agent in a terminal.** Run `python agent/mcp_smoke.py` showing `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe`, `read_cypher` + `get_schema`, and millisecond query execution. | *"With Relate's built-in MCP server, any terminal or AI client queries `medclash.rl` over stdio in milliseconds."* |
| **1:13 – 1:22** | **9. Doctor sheet.** Return to browser, click **Doctor visit sheet**, show the one-page printable layout with text paths + **Copy as text (WhatsApp)**. | *"Click Doctor visit sheet for a printable one-page summary, or copy it straight to WhatsApp."* |
| **1:22 – 1:30** | **10. End card.** Disclaimer banner (`Information only, not medical advice. Check with your doctor or pharmacist.`) + **MedClash · Built with Relate by Neo4j & Google Antigravity**. | *"Information only, not medical advice. One Relate file, one query set, three front-ends. That's MedClash."* |
