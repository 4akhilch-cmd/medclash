// Purpose: 5th clash rule ("Blocked Escape Route") — detect cabinet medicines with >=2 hepatic CYP pathways where EVERY METABOLIZED_BY CYP enzyme is inhibited by other cabinet medicines or foods (using all() + EXISTS).
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: { "brands": ["nexito5", "omez20", "claribid500"], "foods": [] }
MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)
WHERE b.key IN $brands
WITH b, i, collect(DISTINCT e) AS enzymes, collect(DISTINCT m.source) AS m_sources
WHERE size(enzymes) >= 2
  AND all(enz IN enzymes WHERE
    EXISTS {
      MATCH (f:Food)-[:INHIBITS]->(enz)
      WHERE f.key IN $foods OR (f.key = 'grapefruitjuice' AND 'grapefruit' IN $foods)
    }
    OR EXISTS {
      MATCH (other:Brand)-[:CONTAINS]->(oi:Ingredient)-[:INHIBITS]->(enz)
      WHERE other.key IN $brands AND other.key <> b.key AND oi.key <> i.key
    }
  )
RETURN
  'blocked_escape' AS clash_type,
  b.name AS brand1,
  b.key AS brand1_key,
  i.name AS substrate,
  [enz IN enzymes | enz.name] AS enzymes,
  size(enzymes) AS enzyme_count,
  'major' AS severity,
  CASE WHEN coalesce(i.prodrug, false) THEN 'activation_blocked' ELSE 'clearance_blocked' END AS direction,
  'FDA CYP Table (Regulatory)' AS evidence_level,
  CASE
    WHEN coalesce(i.prodrug, false)
      THEN 'Every liver enzyme activating ' + i.name + ' in ' + b.name + ' (' + toString(size(enzymes)) + ' pathways) is blocked by other medicines or foods in this cabinet; ' + i.name + ' may not be turned into its active form, so it may not work.'
    ELSE 'Every liver enzyme clearing ' + i.name + ' in ' + b.name + ' (' + toString(size(enzymes)) + ' pathways) is blocked by other medicines or foods in this cabinet, leaving no unblocked CYP escape route, so it may build up in the body.'
  END AS explain,
  coalesce(i.prodrug_source, m_sources[0], i.source, 'FDA Table of Substrates, Inhibitors and Inducers') AS source,
  [
    {label: 'Brand', name: b.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i.name},
    {rel: 'METABOLIZED_BY'},
    {label: 'Enzyme', name: enzymes[0].name}
  ] AS path
ORDER BY enzyme_count DESC, b.name ASC
