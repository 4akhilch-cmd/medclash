// Purpose: Hybrid brand lookup inside Relate combining FULLTEXT INDEX brand_ft (exact/prefix/manufacturer match) and VECTOR INDEX brand_vec (trigram typo tolerance) via CALL UNION ALL.
// Params: $query (non-empty text query), $vec (64-dim L2-normalised float list), $limit (int, optional)
// Example: { "query": "crocine", "vec": [0.0, ...], "limit": 8 }
CALL {
  MATCH (b:Brand)
  SEARCH b IN (FULLTEXT INDEX brand_ft FOR $query LIMIT 8) SCORE AS s
  RETURN b, (s + 0.5) AS score
  UNION ALL
  MATCH (b:Brand)
  SEARCH b IN (VECTOR INDEX brand_vec FOR vector($vec, 64, FLOAT32) LIMIT 8) SCORE AS s
  RETURN b, s AS score
}
WITH b, max(score) AS score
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
LIMIT 8
