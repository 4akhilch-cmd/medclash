// Purpose: Find clinically cited dose-spacing requirements (SPACE_APART {hours, reason, source}) between cabinet medicines or between a medicine and an Indian diet item.
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: { "brands": ["thyronorm50", "omez20"], "foods": ["dairy", "caffeine"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[s:SPACE_APART]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  'spacing' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  b2.name AS other_name,
  b2.key AS other_key,
  'Brand' AS other_type,
  s.hours AS hours,
  'moderate' AS severity,
  coalesce(s.evidence_level, 'FDA Drug Label (DailyMed)') AS evidence_level,
  'Space ' + b1.name + ' (' + i1.name + ') and ' + b2.name + ' (' + i2.name + ') at least ' + toString(s.hours) + ' h apart: ' + s.reason AS explain,
  coalesce(s.source, 'FDA Drug Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'SPACE_APART'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS', dir: 'in'},
    {label: 'Brand', name: b2.name}
  ] AS path
UNION ALL
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[s:SPACE_APART]->(f:Food)
WHERE b1.key IN $brands AND f.key IN $foods
RETURN
  'spacing' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  f.name AS other_name,
  f.key AS other_key,
  'Food' AS other_type,
  s.hours AS hours,
  'moderate' AS severity,
  coalesce(s.evidence_level, 'FDA Drug Label (DailyMed)') AS evidence_level,
  'Space ' + b1.name + ' (' + i1.name + ') and ' + f.name + ' at least ' + toString(s.hours) + ' h apart: ' + s.reason AS explain,
  coalesce(s.source, 'FDA Drug Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'SPACE_APART'},
    {label: 'Food', name: f.name}
  ] AS path
