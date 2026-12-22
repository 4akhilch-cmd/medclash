// Purpose: Suggest alternative brands sharing a Condition with a flagged brand that have NO clash path to the rest of the cabinet (verified via NOT EXISTS). Uses split MATCH clauses so same-class swaps (e.g. Atorva 10 -> Rosuvas 10) work, separates low-dose antiplatelet aspirin from fever/pain swaps, and returns at most 2 popular brands per distinct ingredient.
// Params: $flagged_brand (brand key), $brands (list of cabinet brand keys), $foods (list of food keys)
// Example: { "flagged_brand": "atorva10", "brands": ["atorva10"], "foods": ["grapefruitjuice"] }
// Cabinet context is computed ONCE (not per candidate): ingredients in the rest of the cabinet, the
// ingredients that interact with them, the classes those interactors belong to, the cabinet's own classes,
// and the enzymes the cabinet (or the chosen foods) inhibit or induce. Each candidate is then checked by
// list membership, which gives the same answers as per-candidate NOT EXISTS path searches, much faster.
OPTIONAL MATCH (other:Brand)-[:CONTAINS]->(oi:Ingredient)
WHERE other.key IN $brands AND other.key <> $flagged_brand
WITH collect(DISTINCT oi.key) AS cab_ings
OPTIONAL MATCH (x:Ingredient)-[:INTERACTS_WITH]-(ci:Ingredient)
WHERE ci.key IN cab_ings
WITH cab_ings, collect(DISTINCT x.key) AS interactors
OPTIONAL MATCH (peer:Ingredient)-[:IN_CLASS]->(bc:DrugClass)
WHERE peer.key IN interactors
WITH cab_ings, interactors, collect(DISTINCT bc.name) AS bad_classes
OPTIONAL MATCH (ci2:Ingredient)-[:IN_CLASS]->(cc:DrugClass)
WHERE ci2.key IN cab_ings
WITH cab_ings, interactors, bad_classes, collect(DISTINCT cc.name) AS cab_classes
OPTIONAL MATCH (ci3:Ingredient)-[:INHIBITS|INDUCES]->(ce:Enzyme)
WHERE ci3.key IN cab_ings
WITH cab_ings, interactors, bad_classes, cab_classes, collect(DISTINCT ce.name) AS cab_enz
OPTIONAL MATCH (fd:Food)-[:INHIBITS|INDUCES]->(fe:Enzyme)
WHERE fd.key IN $foods OR (fd.key = 'grapefruitjuice' AND 'grapefruit' IN $foods)
WITH cab_ings, interactors, bad_classes, cab_classes, cab_enz, collect(DISTINCT fe.name) AS food_enz
// Ingredients that must be kept hours apart from the cabinet or the chosen foods (e.g. any calcium antacid
// beside levothyroxine): moving to one of these would leave the same clash in place.
OPTIONAL MATCH (sp:Ingredient)-[:SPACE_APART]-(so)
WHERE (so:Ingredient AND so.key IN cab_ings) OR (so:Food AND so.key IN $foods)
WITH cab_ings, interactors, bad_classes, cab_classes, cab_enz, food_enz, collect(DISTINCT sp.key) AS spaced
MATCH (flagged:Brand {key: $flagged_brand})-[cf:CONTAINS]->(fi:Ingredient)-[:IN_CLASS]->(fc:DrugClass)-[:USED_FOR]->(cond:Condition)
WHERE NOT (fi.key = 'aspirin' AND coalesce(cf.mg, 0) <= 150 AND fc.name = 'NSAID')
MATCH (cond)<-[:USED_FOR]-(sc:DrugClass)<-[:IN_CLASS]-(si:Ingredient)<-[ca:CONTAINS]-(alt:Brand)
WHERE alt.key <> $flagged_brand
  AND NOT alt.key IN $brands
  AND NOT coalesce(si.excluded_from_swaps, false)
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(ex:Ingredient)
    WHERE coalesce(ex.excluded_from_swaps, false) = true
  }
  AND NOT (si.key = 'aspirin' AND coalesce(ca.mg, 0) <= 150 AND sc.name = 'NSAID')
  AND NOT (fc.name = 'Antiplatelet' AND sc.name <> 'Antiplatelet')
  // Never move someone ONTO an NSAID (FDA boxed warning: heart attack, stroke, GI bleeding) from a
  // medicine that is not one, e.g. no Dolo 650 (paracetamol) -> Brufen; Voveran -> Calpol is still allowed.
  // Checked on every ingredient of the alternative, so a combination (Advil Allergy Sinus) is covered too.
  AND NOT (
    EXISTS { MATCH (alt)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'NSAID'}) }
    AND NOT EXISTS { MATCH (flagged)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'NSAID'}) }
  )
  AND NOT (cond.name = 'Fever & Pain' AND EXISTS {
    MATCH (alt)-[cap:CONTAINS]->(api:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'Antiplatelet'})
    WHERE api.key <> 'aspirin' OR coalesce(cap.mg, 0) <= 150
  })
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(ai:Ingredient) WHERE ai.key IN cab_ings }
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(ai:Ingredient) WHERE ai.key IN interactors }
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(ai:Ingredient) WHERE ai.key IN spaced }
  // Montelukast has an FDA boxed warning (serious mood and behaviour changes) and is not a casual stand-in
  // for a cold or allergy medicine, so it is never suggested.
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(:Ingredient {key: 'montelukast'}) }
  // Only suggest what we can actually check: an ingredient with no interaction, enzyme or spacing data
  // would look clash-free just because we know nothing about it (same rule as the pair grid).
  AND NOT EXISTS {
    MATCH (alt)-[:CONTAINS]->(g:Ingredient)
    WHERE NOT EXISTS { MATCH (g)-[:INTERACTS_WITH]-(:Ingredient) }
      AND NOT EXISTS { MATCH (g)-[:METABOLIZED_BY|INHIBITS|INDUCES]->(:Enzyme) }
      AND NOT EXISTS { MATCH (g)-[:SPACE_APART]-() }
  }
  // Class-level inheritance: if any class-mate of the alternative interacts with something in the
  // cabinet (e.g. ibuprofen<->telmisartan), the whole class is skipped (so no Advil -> Aleve swap).
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(dc:DrugClass) WHERE dc.name IN bad_classes }
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(dc:DrugClass) WHERE dc.name IN cab_classes }
  AND NOT EXISTS { MATCH (alt)-[:CONTAINS]->(:Ingredient)-[:METABOLIZED_BY]->(e:Enzyme) WHERE e.name IN food_enz OR e.name IN cab_enz }
WITH flagged, cond, sc, si, alt, COUNT { (alt)-[:CONTAINS]->(:Ingredient) } AS n_ing
ORDER BY n_ing ASC, coalesce(alt.popular, 0) DESC, alt.name ASC
WITH flagged, si, sc, cond, collect(DISTINCT alt)[0..2] AS top_alts
UNWIND top_alts AS alt
RETURN DISTINCT
  flagged.name AS flagged_brand,
  flagged.key AS flagged_brand_key,
  alt.name AS swap_brand,
  alt.key AS swap_brand_key,
  alt.key AS swap_key,
  si.name AS ingredient,
  sc.name AS drug_class,
  cond.name AS condition,
  alt.source AS source,
  coalesce(alt.popular, 0) AS popular
ORDER BY popular DESC, alt.name ASC
LIMIT 5
