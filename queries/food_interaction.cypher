// Purpose: Find direct Indian diet / food-to-ingredient interactions (Food -[:INTERACTS_WITH]-> Ingredient) such as leafy greens with warfarin, alcohol with paracetamol/metformin, dairy with quinolones, and chai/coffee with ciprofloxacin.
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: { "brands": ["warf5", "ciplox500"], "foods": ["leafygreens", "dairy", "caffeine"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)<-[r:INTERACTS_WITH]-(f:Food)
WHERE b1.key IN $brands AND f.key IN $foods
RETURN
  'food_interaction' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  f.name AS food_name,
  f.key AS food_key,
  r.severity AS severity,
  coalesce(r.evidence_level, 'FDA Drug Label (DailyMed)') AS evidence_level,
  r.effect AS effect,
  f.name + ' and ' + b1.name + ' (' + i1.name + '): ' + r.effect AS explain,
  coalesce(r.source, 'FDA Drug Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'INTERACTS_WITH', dir: 'in'},
    {label: 'Food', name: f.name}
  ] AS path
ORDER BY r.severity, b1.name, f.name
