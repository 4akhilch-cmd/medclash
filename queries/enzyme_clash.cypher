// Purpose: Find CYP450 enzyme clashes where a cabinet drug or food inhibits or induces the enzyme metabolizing another cabinet drug, with severity and plain-English explanation.
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: { "brands": ["atorva10", "clopilet75", "omez20"], "foods": ["grapefruitjuice"] }
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(f:Food)
WHERE b1.key IN $brands
  AND (f.key IN $foods OR (f.key = 'grapefruitjuice' AND 'grapefruit' IN $foods))
  AND NOT (f.key = 'stjohnswort' AND EXISTS {
    MATCH (bsj:Brand)-[:CONTAINS]->(:Ingredient {key: 'stjohnswort'})
    WHERE bsj.key IN $brands
  })
RETURN
  'enzyme_clash' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS substrate,
  m.role AS role,
  e.name AS enzyme,
  type(r) AS action,
  r.strength AS strength,
  CASE
    WHEN r.strength = 'strong' THEN 'major'
    ELSE 'moderate'
  END AS severity,
  CASE
    WHEN type(r) = 'INHIBITS'
      THEN f.name + ' blocks the ' + e.name + ' liver enzyme that clears ' + i1.name + ' (' + b1.name + '), which can raise drug levels and side-effect risk.'
    ELSE f.name + ' speeds up the ' + e.name + ' liver enzyme that processes ' + i1.name + ' (' + b1.name + '), which can weaken the medicine or increase toxic byproducts.'
  END AS explain,
  f.name AS modifier_brand,
  f.key AS modifier_key,
  f.name AS modifier_name,
  'Food' AS modifier_type,
  f.name AS perpetrator,
  'Food' AS perpetrator_type,
  coalesce(r.evidence_level, m.evidence_level, 'FDA CYP Table (Regulatory)') AS evidence_level,
  coalesce(r.source, m.source, 'FDA Table of Substrates, Inhibitors and Inducers') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'METABOLIZED_BY'},
    {label: 'Enzyme', name: e.name},
    {rel: type(r), dir: 'in'},
    {label: 'Food', name: f.name}
  ] AS path
UNION ALL
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key <> b2.key AND i1.key <> i2.key
  // Clinical noise filter: a weak inhibitor/inducer acting on a minor pathway is not a clash.
  AND NOT (coalesce(m.role, '') = 'minor' AND coalesce(r.strength, '') = 'weak')
RETURN
  'enzyme_clash' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS substrate,
  m.role AS role,
  e.name AS enzyme,
  type(r) AS action,
  r.strength AS strength,
  CASE
    WHEN r.strength = 'strong' OR (i1.key = 'clopidogrel' AND e.name = 'CYP2C19') THEN 'major'
    ELSE 'moderate'
  END AS severity,
  CASE
    WHEN type(r) = 'INHIBITS'
      THEN b2.name + ' (' + i2.name + ') blocks the ' + e.name + ' enzyme that processes ' + i1.name + ' in ' + b1.name + ', altering how strongly ' + b1.name + ' works.'
    ELSE b2.name + ' (' + i2.name + ') speeds up the ' + e.name + ' enzyme that processes ' + i1.name + ' in ' + b1.name + ', which can lower its blood levels.'
  END AS explain,
  b2.name AS modifier_brand,
  b2.key AS modifier_key,
  i2.name AS modifier_name,
  'Ingredient' AS modifier_type,
  b2.name + ' (' + i2.name + ')' AS perpetrator,
  'Brand' AS perpetrator_type,
  coalesce(r.evidence_level, m.evidence_level, 'FDA CYP Table (Regulatory)') AS evidence_level,
  coalesce(r.source, m.source, 'FDA Table of Substrates, Inhibitors and Inducers') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'METABOLIZED_BY'},
    {label: 'Enzyme', name: e.name},
    {rel: type(r), dir: 'in'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS', dir: 'in'},
    {label: 'Brand', name: b2.name}
  ] AS path
