# MedClash — 90-Second Founder Voiceover Script (`docs/VOICEOVER.md`)

**Delivery guide:** Natural Indian-English, calm conversational pace (~195 words total, ~2.1 words/sec). Read aloud directly over the 1920×1080 video produced by `demo/record-demo.mjs`.  
**Disclaimer reminder:** Never call any combination "safe" — always say *"no clash found in our data"* and end with the mandatory disclaimer.

---

## Script (Synced to `demo/record-demo.mjs`)

### `0:00 – 0:05` · Opening Hook *(matches Scene 1 setup)*
> "Last month, I looked at my grandparent's medicine box. Three different strips — Dolo 650, Crocin Cold & Flu, and Sinarest. Different names, same paracetamol."

### `0:05 – 0:15` · Scene 1: Snap Two Strips (`demo/record-demo.mjs:173–196`)
> "That's why I built MedClash. You just scan the strips right in your browser — offline OCR plus Relate's vector search matches 1,026 Indian brands with zero backend."

### `0:15 – 0:24` · Scene 2: Hidden Clash Exposed + Hindi Toggle (`demo/record-demo.mjs:198–208`)
> "Instantly, a red Relate graph path snaps open: both strips converge on paracetamol, easily crossing the 4,000-milligram daily limit. And one tap switches the whole explanation to Hindi or Telugu for family elders."

### `0:24 – 0:37` · Scene 3: Dad + Grapefruit (`CYP3A4`) + Show Cypher (`demo/record-demo.mjs:210–230`)
> "Now switch to Dad's cabinet and toggle grapefruit juice. Relate traces a 3-hop CYP3A4 enzyme path in milliseconds. You can open 'Under the hood' to see real engine timings, or click 'Show Cypher' to inspect the exact query."

### `0:37 – 0:50` · Scene 4: Apply Swap via `NOT EXISTS` (`demo/record-demo.mjs:231–242`)
> "Warnings alone aren't enough. MedClash runs a Cypher `NOT EXISTS` query to find alternatives with no clash found in our data — like swapping Atorva 10 to Rosuvas 10. Click 'Apply swap', and watch the clash count drop live."

### `0:50 – 1:08` · Scene 5: Caregiver Assistant + OPFS Memory (`demo/record-demo.mjs:244–256`)
> "You can also ask our caregiver assistant, 'Mom started Crocin Cold & Flu.' It writes a persistent `TAKES` edge into Relate's browser OPFS storage in a transaction, re-checks her cabinet, and quotes every graph path and FDA source — never from memory."

### `1:08 – 1:19` · Scene 6: Doctor Visit Sheet + WhatsApp (`demo/record-demo.mjs:258–269`)
> "Before a clinic visit, one click generates a printable Doctor Visit Sheet — or copies a clean summary straight to WhatsApp."

### `1:19 – 1:30` · Scene 7: Graph Explorer + Relate-to-Neo4j Bridge + Disclaimer (`demo/record-demo.mjs:271–279`)
> "Everything runs offline from one single-file `.rl` graph — browser WASM, CLI, and MCP — and when a clinic wants a shared dashboard, one script pushes the exact same graph to Neo4j over Bolt. Built with Google Antigravity and Relate by Neo4j. Information only, not medical advice — always check with your doctor or pharmacist."
