// Purpose: Find two cabinet brands containing different ingredients in the same DrugClass (e.g. two NSAIDs) with severity and plain-English explanation.
// Params: $brands (list of brand keys)
// Example: { "brands": ["ecosprin75", "brufen400"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[:IN_CLASS]->(dc:DrugClass)<-[:IN_CLASS]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  'same_class' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  i2.name AS ingredient2,
  dc.name AS drug_class,
  CASE
    WHEN dc.name IN ['NSAID', 'Anticoagulant', 'Antiplatelet', 'Sulfonylurea', 'SSRI'] THEN 'major'
    ELSE 'moderate'
  END AS severity,
  b1.name + ' (' + i1.name + ') and ' + b2.name + ' (' + i2.name + ') are both ' + dc.name + ' medicines; taking them together can add up overlapping side effects, so check with a pharmacist that both are needed.' AS explain,
  coalesce(i1.source, 'FDA Drug Class Guidance') AS source,
  'FDA / Regulatory Class Guidance' AS evidence_level,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'IN_CLASS'},
    {label: 'DrugClass', name: dc.name},
    {rel: 'IN_CLASS', dir: 'in'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS', dir: 'in'},
    {label: 'Brand', name: b2.name}
  ] AS path
ORDER BY dc.name, b1.name, b2.name
