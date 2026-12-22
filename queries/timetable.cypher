// Purpose: Fetch a person's TAKES cabinet (or explicit $brands list) together with all drug-drug and drug-food SPACE_APART constraints and drug classes for graph-driven daily pill scheduling.
// Params: $person (person name, or '' when using $brands), $brands (list of brand keys, used when $person = '')
// Example: { "person": "Grandpa", "brands": [] }
MATCH (b:Brand)
WHERE ($person <> '' AND EXISTS {
  MATCH (p:Person)-[:TAKES]->(b)
  WHERE toLower(p.name) = toLower($person)
}) OR ($person = '' AND b.key IN $brands)
OPTIONAL MATCH (p:Person)-[t:TAKES]->(b)
WHERE $person <> '' AND toLower(p.name) = toLower($person)
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
OPTIONAL MATCH (i)-[:IN_CLASS]->(dc:DrugClass)
WITH b, t,
     collect(DISTINCT i.name) AS ingredients,
     collect(DISTINCT i.key) AS ingredient_keys,
     collect(DISTINCT CASE WHEN i IS NOT NULL THEN {key: i.key, name: i.name, mg: c.mg, max_daily_mg: i.max_daily_mg} END) AS ingredient_doses,
     collect(DISTINCT dc.name) AS drug_classes
OPTIONAL MATCH (b)-[:CONTAINS]->(i1:Ingredient)-[s1:SPACE_APART]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b2.key <> b.key AND i1.key <> i2.key AND (
  ($person <> '' AND EXISTS {
    MATCH (p2:Person)-[:TAKES]->(b2)
    WHERE toLower(p2.name) = toLower($person)
  }) OR ($person = '' AND b2.key IN $brands)
)
WITH b, t, ingredients, ingredient_keys, ingredient_doses, drug_classes,
     collect(DISTINCT CASE WHEN b2 IS NOT NULL THEN {
       other_type: 'Brand',
       other_key: b2.key,
       other_name: b2.name,
       ingredient: i1.name,
       other_ingredient: i2.name,
       hours: s1.hours,
       reason: s1.reason,
       source: coalesce(s1.source, 'FDA Drug Label')
     } END) AS drug_spacing
OPTIONAL MATCH (b)-[:CONTAINS]->(i3:Ingredient)-[s2:SPACE_APART]->(f:Food)
WITH b, t, ingredients, ingredient_keys, ingredient_doses, drug_classes, drug_spacing,
     collect(DISTINCT CASE WHEN f IS NOT NULL THEN {
       other_type: 'Food',
       other_key: f.key,
       other_name: f.name,
       ingredient: i3.name,
       hours: s2.hours,
       reason: s2.reason,
       source: coalesce(s2.source, 'FDA Drug Label')
     } END) AS food_spacing
RETURN
  b.key AS brand_key,
  b.name AS brand_name,
  coalesce(t.dose, '') AS dose,
  coalesce(t.doses_per_day, 1) AS doses_per_day,
  ingredients,
  ingredient_keys,
  [x IN ingredient_doses WHERE x IS NOT NULL] AS ingredient_doses,
  drug_classes,
  [x IN drug_spacing WHERE x IS NOT NULL] AS drug_spacing,
  [x IN food_spacing WHERE x IS NOT NULL] AS food_spacing
ORDER BY b.name ASC
