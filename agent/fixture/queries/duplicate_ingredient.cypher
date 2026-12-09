// Purpose: Find duplicate active ingredients across cabinet brands and sum mg vs max_daily_mg.
// Params: $brands (list of brand keys)
// Example: {brands: ["dolo650", "sinarest", "pan40"]}
MATCH (b1:Brand)-[c1:CONTAINS]->(i:Ingredient)<-[c2:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key
RETURN
  'duplicate_ingredient' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  b2.name AS brand2,
  b2.key AS brand2_key,
  i.name AS ingredient,
  c1.mg AS mg1,
  c2.mg AS mg2,
  (coalesce(c1.mg, 0) + coalesce(c2.mg, 0)) AS total_mg,
  i.max_daily_mg AS max_daily_mg,
  coalesce(i.source, b1.source) AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i.name},
    {rel: 'CONTAINS_REV'},
    {label: 'Brand', name: b2.name}
  ] AS path
ORDER BY i.name, b1.name, b2.name
