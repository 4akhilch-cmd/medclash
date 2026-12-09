// Purpose: Return all brands a household Person TAKES (or the entire household when $person is empty), including daily doses when known.
// Params: $person (string, e.g. "Grandpa", or "" for all household members)
// Example: { "person": "Grandpa" }
MATCH (p:Person)-[t:TAKES]->(b:Brand)
WHERE $person = '' OR toLower(p.name) = toLower($person)
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
RETURN
  p.name AS person,
  p.age AS age,
  b.key AS brand_key,
  b.name AS brand_name,
  b.name AS brand,
  t.dose AS dose,
  t.doses_per_day AS doses_per_day,
  t.since AS since,
  collect({ingredient: i.name, mg: c.mg}) AS ingredients
ORDER BY p.name, b.name
