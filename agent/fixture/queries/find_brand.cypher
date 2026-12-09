// Purpose: Fuzzy brand lookup using Relate's 64-dim trigram vector index `brand_vec`.
// Params: $vec (64-element float list), $limit (int)
// Example: {vec: [...], limit: 3}
MATCH (b:Brand)
SEARCH b IN (VECTOR INDEX brand_vec FOR vector($vec, 64, FLOAT32) LIMIT $limit) SCORE AS score
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
RETURN
  b.name AS name,
  b.key AS key,
  b.manufacturer AS manufacturer,
  b.form AS form,
  score,
  collect({ingredient: i.name, mg: c.mg}) AS ingredients
ORDER BY score DESC
