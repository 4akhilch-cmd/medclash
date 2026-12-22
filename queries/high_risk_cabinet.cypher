// Purpose: Flag a cabinet where MedClash must NOT suggest swaps (swap refusal). A cabinet is high risk when it holds any ingredient in the Anticoagulant class (warfarin, apixaban, rivaroxaban, ...), an ACE inhibitor or ARB together with a diuretic, lithium, methotrexate, or digoxin. Each rule is an EXISTS check over the cabinet; the caller replaces the swap list with "Ask a pharmacist before changing anything in this cabinet".
// Params: $brands (list of cabinet brand keys)
// Example: { "brands": ["telma40", "lasix40"] }
// Always returns exactly one row. `triggers` lists the cabinet ingredients that made the cabinet high risk.
WITH $brands AS cab
WITH cab,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'Anticoagulant'})
    WHERE b.key IN cab
  } AS anticoagulant,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(c:DrugClass)
    WHERE b.key IN cab AND c.name IN ['ACE Inhibitor', 'ARB']
  } AS raas,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(c:DrugClass)
    WHERE b.key IN cab AND c.name ENDS WITH 'Diuretic'
  } AS diuretic,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient {key: 'lithium'})
    WHERE b.key IN cab
  } AS lithium,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient {key: 'methotrexate'})
    WHERE b.key IN cab
  } AS methotrexate,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient {key: 'digoxin'})
    WHERE b.key IN cab
  } AS digoxin
WITH cab, anticoagulant, raas AND diuretic AS raas_diuretic, lithium, methotrexate, digoxin
OPTIONAL MATCH (tb:Brand)-[:CONTAINS]->(ti:Ingredient)
WHERE tb.key IN cab
  AND (
    ti.key IN ['lithium', 'methotrexate', 'digoxin']
    OR EXISTS { MATCH (ti)-[:IN_CLASS]->(:DrugClass {name: 'Anticoagulant'}) }
    OR (raas_diuretic AND EXISTS {
      MATCH (ti)-[:IN_CLASS]->(tc:DrugClass)
      WHERE tc.name IN ['ACE Inhibitor', 'ARB'] OR tc.name ENDS WITH 'Diuretic'
    })
  )
WITH anticoagulant, raas_diuretic, lithium, methotrexate, digoxin, collect(DISTINCT ti.name) AS triggers
RETURN
  (anticoagulant OR raas_diuretic OR lithium OR methotrexate OR digoxin) AS high_risk,
  anticoagulant,
  raas_diuretic,
  lithium,
  methotrexate,
  digoxin,
  triggers
