/**
 * Fallback Cypher queries matching `queries/*.cypher`.
 * Automatically overridden at build/dev time whenever queries/*.cypher exists.
 */
export const FALLBACK_QUERIES: Record<string, string> = {
  duplicate_ingredient: `// Purpose: Find two cabinet brands that contain the same active Ingredient (accidental doubling).
// Params: $brands (list of brand keys)
// Example: { "brands": ["dolo650", "sinarest"] }
MATCH (b1:Brand)-[c1:CONTAINS]->(ing:Ingredient)<-[c2:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key
  AND NOT coalesce(ing.supplement, false)
RETURN
  b1.name AS brand1,
  b1.key AS brand1_key,
  c1.mg AS mg1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  c2.mg AS mg2,
  ing.name AS ingredient,
  ing.key AS ingredient_key,
  ing.max_daily_mg AS max_daily_mg,
  coalesce(ing.source, b1.source, 'FDA OTC Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: ing.name},
    {rel: 'CONTAINS'},
    {label: 'Brand', name: b2.name}
  ] AS path`,

  same_class: `// Purpose: Find two cabinet brands containing different ingredients in the same DrugClass.
// Params: $brands (list of brand keys)
// Example: { "brands": ["ecosprin75", "brufen400"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[:IN_CLASS]->(dc:DrugClass)<-[:IN_CLASS]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  i2.name AS ingredient2,
  dc.name AS drug_class,
  coalesce(i1.source, 'FDA Drug Class Guidance') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'IN_CLASS'},
    {label: 'DrugClass', name: dc.name},
    {rel: 'IN_CLASS'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS'},
    {label: 'Brand', name: b2.name}
  ] AS path`,

  enzyme_clash: `// Purpose: Find CYP enzyme clashes where a cabinet drug or food inhibits/induces the enzyme metabolizing another cabinet drug.
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: { "brands": ["atorva10"], "foods": ["grapefruitjuice"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(mod)
WHERE b1.key IN $brands
  AND (
    (mod:Food AND mod.key IN $foods AND NOT (mod.key = 'stjohnswort' AND EXISTS {
      MATCH (bsj:Brand)-[:CONTAINS]->(:Ingredient {key: 'stjohnswort'})
      WHERE bsj.key IN $brands
    }))
    OR (mod:Ingredient AND EXISTS {
      MATCH (b2:Brand)-[:CONTAINS]->(mod)
      WHERE b2.key IN $brands AND b2.key <> b1.key AND mod.key <> i1.key
    })
  )
OPTIONAL MATCH (b2:Brand)-[:CONTAINS]->(mod)
WHERE mod:Ingredient AND b2.key IN $brands AND b2.key <> b1.key
RETURN
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS substrate,
  m.role AS role,
  e.name AS enzyme,
  type(r) AS action,
  r.strength AS strength,
  CASE WHEN mod:Food THEN mod.name ELSE coalesce(b2.name, mod.name) END AS modifier_brand,
  CASE WHEN mod:Food THEN mod.key ELSE coalesce(b2.key, mod.key) END AS modifier_key,
  mod.name AS modifier_name,
  CASE WHEN mod:Food THEN 'Food' ELSE 'Ingredient' END AS modifier_type,
  coalesce(r.source, m.source, 'FDA Table of Substrates, Inhibitors and Inducers') AS source,
  CASE
    WHEN mod:Food THEN [
      {label: 'Brand', name: b1.name},
      {rel: 'CONTAINS'},
      {label: 'Ingredient', name: i1.name},
      {rel: 'METABOLIZED_BY'},
      {label: 'Enzyme', name: e.name},
      {rel: type(r)},
      {label: 'Food', name: mod.name}
    ]
    ELSE [
      {label: 'Brand', name: b1.name},
      {rel: 'CONTAINS'},
      {label: 'Ingredient', name: i1.name},
      {rel: 'METABOLIZED_BY'},
      {label: 'Enzyme', name: e.name},
      {rel: type(r)},
      {label: 'Ingredient', name: mod.name},
      {rel: 'CONTAINS'},
      {label: 'Brand', name: coalesce(b2.name, mod.name)}
    ]
  END AS path`,

  direct_interaction: `// Purpose: Find well-documented direct ingredient-to-ingredient interactions between two cabinet brands.
// Params: $brands (list of brand keys)
// Example: { "brands": ["ecosprin75", "brufen400"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[r:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  i2.name AS ingredient2,
  r.severity AS severity,
  r.effect AS effect,
  coalesce(r.source, 'FDA Drug Label') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'INTERACTS_WITH'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS'},
    {label: 'Brand', name: b2.name}
  ] AS path`,

  safer_swap: `// Purpose: Suggest alternative brands sharing a Condition with a flagged brand that have NO clash path to the rest of the cabinet.
// Params: $flagged_brand (brand key), $brands (list of brand keys), $foods (list of food keys)
// Example: { "flagged_brand": "brufen400", "brands": ["ecosprin75", "brufen400"], "foods": [] }
MATCH (flagged:Brand {key: $flagged_brand})-[:CONTAINS]->(fi:Ingredient)-[:IN_CLASS]->(fc:DrugClass)-[:USED_FOR]->(cond:Condition)<-[:USED_FOR]-(sc:DrugClass)<-[:IN_CLASS]-(si:Ingredient)<-[:CONTAINS]-(alt:Brand)
WHERE alt.key <> $flagged_brand
  AND NOT alt.key IN $brands
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(ai:Ingredient)<-[:CONTAINS]-(other:Brand)
    WHERE other.key IN $brands AND other.key <> $flagged_brand
  }
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(ai:Ingredient)-[:INTERACTS_WITH]-(oi:Ingredient)<-[:CONTAINS]-(other:Brand)
    WHERE other.key IN $brands AND other.key <> $flagged_brand
  }
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(ai:Ingredient)-[:IN_CLASS]->(dc:DrugClass)<-[:IN_CLASS]-(oi:Ingredient)<-[:CONTAINS]-(other:Brand)
    WHERE other.key IN $brands AND other.key <> $flagged_brand AND ai.key <> oi.key
  }
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(ai:Ingredient)-[:METABOLIZED_BY]->(e:Enzyme)<-[:INHIBITS|INDUCES]-(mod)
    WHERE (mod:Food AND mod.key IN $foods)
       OR (mod:Ingredient AND EXISTS {
            MATCH (other:Brand)-[:CONTAINS]->(mod)
            WHERE other.key IN $brands AND other.key <> $flagged_brand
          })
  }
RETURN DISTINCT
  flagged.name AS flagged_brand,
  flagged.key AS flagged_brand_key,
  alt.name AS swap_brand,
  alt.key AS swap_brand_key,
  si.name AS ingredient,
  sc.name AS drug_class,
  cond.name AS condition
LIMIT 4`,

  find_brand: `// Purpose: Fuzzy brand lookup using Relate vector SEARCH on the brand_vec trigram index.
// Params: $vec (64-dim float list), $limit (int)
// Example: { "vec": [...], "limit": 8 }
MATCH (b:Brand)
SEARCH b IN (VECTOR INDEX brand_vec FOR vector($vec, 64, FLOAT32) LIMIT 8) SCORE AS score
OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
RETURN
  b.key AS key,
  b.name AS name,
  b.manufacturer AS manufacturer,
  b.form AS form,
  b.source AS source,
  score,
  collect({name: i.name, mg: c.mg}) AS ingredients
ORDER BY score DESC`,

  household_cabinet: `// Purpose: Load all brands a household Person takes.
// Params: $person (person name)
// Example: { "person": "Grandpa" }
MATCH (p:Person {name: $person})-[t:TAKES]->(b:Brand)
RETURN
  p.name AS person,
  p.age AS age,
  b.key AS brand_key,
  b.name AS brand_name,
  t.dose AS dose,
  t.since AS since`,
};
