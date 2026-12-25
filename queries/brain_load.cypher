// Purpose: Find a cabinet with three or more different medicines that act on the brain. Each pair may have only a mild warning or none, but in older people three together raise the chance of falls and fractures (AGS 2023 Beers Criteria, Table 5). A pair-by-pair check cannot show a count.
// Params: $brands (list of cabinet brand keys)
// Example: { "brands": ["ultracet", "alprax0.25", "pregaba75"] }
// Counts different ingredients, so two boxes of one medicine count once. One row per medicine that counts; no rows below three.
WITH $brands AS cab,
  ['Anticonvulsant', 'Gabapentinoid', 'SSRI', 'Tricyclic Antidepressant', 'Benzodiazepine', 'Opioid Analgesic', 'Muscle Relaxant', 'SNRI', 'Tetracyclic Antidepressant', 'NDRI Antidepressant', 'Serotonin Modulator', 'Antipsychotic', 'Sleep Medicine'] AS kinds
MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(c:DrugClass)
WHERE b.key IN cab AND c.name IN kinds
WITH cab, kinds, count(DISTINCT i.key) AS different
WHERE different >= 3
MATCH (m:Brand)-[:CONTAINS]->(mi:Ingredient)-[:IN_CLASS]->(mc:DrugClass)
WHERE m.key IN cab AND mc.name IN kinds
RETURN DISTINCT m.name AS brand, m.key AS brand_key, mi.name AS ingredient, mc.name AS kind
ORDER BY brand, ingredient
