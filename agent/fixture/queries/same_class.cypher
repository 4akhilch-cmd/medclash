// Purpose: Find two different ingredients in the same DrugClass across cabinet brands.
// Params: $brands (list of brand keys)
// Example: {brands: ["ecosprin75", "brufen400"]}
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[:IN_CLASS]->(dc:DrugClass)<-[:IN_CLASS]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key AND i1.key <> i2.key
RETURN
  'same_class' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS ingredient1,
  dc.name AS drug_class,
  i2.name AS ingredient2,
  b2.name AS brand2,
  b2.key AS brand2_key,
  coalesce(i1.source, i2.source, 'FDA Drug Class Listing') AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'IN_CLASS'},
    {label: 'DrugClass', name: dc.name},
    {rel: 'IN_CLASS_REV'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS_REV'},
    {label: 'Brand', name: b2.name}
  ] AS path
ORDER BY dc.name, b1.name, b2.name
