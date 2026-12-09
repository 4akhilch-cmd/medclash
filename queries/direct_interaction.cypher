// Purpose: Find well-documented direct ingredient-to-ingredient interactions between two cabinet brands with severity and plain-English explanation.
// Params: $brands (list of brand keys)
// Example: { "brands": ["ecosprin75", "brufen400"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[r:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  'direct_interaction' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  i2.name AS ingredient2,
  r.severity AS severity,
  coalesce(r.evidence_level, 'FDA Drug Label (DailyMed)') AS evidence_level,
  r.effect AS effect,
  b1.name + ' (' + i1.name + ') and ' + b2.name + ' (' + i2.name + ') interact directly: ' + r.effect AS explain,
  coalesce(r.source, 'FDA Drug Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'INTERACTS_WITH'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS', dir: 'in'},
    {label: 'Brand', name: b2.name}
  ] AS path
ORDER BY r.severity, b1.name, b2.name
