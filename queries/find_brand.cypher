// Purpose: Fuzzy brand lookup using Relate vector SEARCH on the brand_vec 64-dim trigram index, returning brand details and ingredients.
// Params: $vec (64-dim L2-normalised float list), $limit (int, optional)
// Example: { "vec": [0.0, ...], "limit": 8 }
MATCH (b:Brand)
SEARCH b IN (VECTOR INDEX brand_vec FOR vector($vec, 64, FLOAT32) LIMIT 8) SCORE AS score
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
RETURN
  b.key AS key,
  b.name AS name,
  b.manufacturer AS manufacturer,
  b.form AS form,
  b.source AS source,
  coalesce(b.popular, 0) AS popular,
  score,
  collect({name: i.name, mg: c.mg}) AS ingredients
ORDER BY score DESC, popular DESC, b.name ASC
