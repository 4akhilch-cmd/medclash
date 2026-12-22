// Purpose: Find a cabinet that mixes a painkiller (NSAID), a blood pressure medicine (ACE inhibitor or ARB) and a water pill (any diuretic). Each pair can look moderate; the three together can injure the kidneys, so a pair-by-pair table misses the combination. One box can hold two of the three (for example an ARB + thiazide tablet).
// Params: $brands (list of cabinet brand keys)
// Example: { "brands": ["voveran50", "telma40", "lasix40"] }
// Low-dose aspirin is left out: the label warnings used here are about pain-relief doses. One row per medicine that plays a role; no rows unless all three roles are present.
WITH $brands AS cab
WITH cab,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'NSAID'})
    WHERE b.key IN cab AND i.key <> 'aspirin'
  } AS painkiller,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(c:DrugClass)
    WHERE b.key IN cab AND c.name IN ['ACE Inhibitor', 'ARB']
  } AS pressure,
  EXISTS {
    MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(c:DrugClass)
    WHERE b.key IN cab AND c.name ENDS WITH 'Diuretic'
  } AS diuretic
MATCH (m:Brand)-[:CONTAINS]->(mi:Ingredient)-[:IN_CLASS]->(mc:DrugClass)
WHERE painkiller AND pressure AND diuretic
  AND m.key IN cab
  AND mi.key <> 'aspirin'
  AND (mc.name IN ['NSAID', 'ACE Inhibitor', 'ARB'] OR mc.name ENDS WITH 'Diuretic')
RETURN DISTINCT
  CASE
    WHEN mc.name = 'NSAID' THEN 'painkiller'
    WHEN mc.name ENDS WITH 'Diuretic' THEN 'diuretic'
    ELSE 'pressure'
  END AS role,
  m.name AS brand,
  m.key AS brand_key,
  mi.name AS ingredient
