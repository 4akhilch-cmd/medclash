// Purpose: Return everything a Person (or all people if $person is empty) TAKES in the household graph.
// Params: $person (string, e.g. "Grandpa", or "" for whole household)
// Example: {person: "Grandpa"}
MATCH (p:Person)-[t:TAKES]->(b:Brand)
WHERE $person = '' OR toLower(p.name) = toLower($person)
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
RETURN
  p.name AS person,
  p.age AS age,
  b.name AS brand,
  b.key AS brand_key,
  t.dose AS dose,
  t.since AS since,
  collect({ingredient: i.name, mg: c.mg}) AS ingredients
ORDER BY p.name, b.name
