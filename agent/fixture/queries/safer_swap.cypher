// Purpose: Suggest swap brands sharing DrugClass or Condition with $flagged_brand and having NO clash with $other_brands / $foods.
// Params: $flagged_brand (brand key), $other_brands (list of brand keys), $foods (list of food keys)
// Example: {flagged_brand: "brufen400", other_brands: ["ecosprin75", "telma40"], foods: []}
MATCH (target:Brand {key: $flagged_brand})-[:CONTAINS]->(ti:Ingredient)-[:IN_CLASS]->(tdc:DrugClass)-[:USED_FOR]->(cond:Condition)
MATCH (cand:Brand)-[:CONTAINS]->(ci:Ingredient)-[:IN_CLASS]->(cdc:DrugClass)-[:USED_FOR]->(cond)
WHERE cand.key <> target.key
  AND NOT cand.key IN $other_brands
  AND NOT EXISTS {
    MATCH (cand)-[:CONTAINS]->(ci2:Ingredient)<-[:CONTAINS]-(ob:Brand)
    WHERE ob.key IN $other_brands
  }
  AND NOT EXISTS {
    MATCH (cand)-[:CONTAINS]->(ci2:Ingredient)-[:IN_CLASS]->(dc2:DrugClass)<-[:IN_CLASS]-(oi:Ingredient)<-[:CONTAINS]-(ob:Brand)
    WHERE ob.key IN $other_brands AND ci2.key <> oi.key
  }
  AND NOT EXISTS {
    MATCH (cand)-[:CONTAINS]->(ci2:Ingredient)-[:INTERACTS_WITH]-(oi:Ingredient)<-[:CONTAINS]-(ob:Brand)
    WHERE ob.key IN $other_brands
  }
  AND NOT EXISTS {
    MATCH (cand)-[:CONTAINS]->(ci2:Ingredient)-[:METABOLIZED_BY]->(e:Enzyme)<-[:INHIBITS|INDUCES]-(f:Food)
    WHERE f.key IN $foods
  }
  AND NOT EXISTS {
    MATCH (cand)-[:CONTAINS]->(ci2:Ingredient)-[:METABOLIZED_BY]->(e:Enzyme)<-[:INHIBITS|INDUCES]-(oi:Ingredient)<-[:CONTAINS]-(ob:Brand)
    WHERE ob.key IN $other_brands AND ci2.key <> oi.key
  }
RETURN DISTINCT
  cand.name AS swap_brand,
  cand.key AS swap_key,
  ci.name AS ingredient,
  cdc.name AS drug_class,
  cond.name AS condition,
  cand.source AS source
ORDER BY cand.name
LIMIT 5
