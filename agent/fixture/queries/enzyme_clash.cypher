// Purpose: Find CYP enzyme clashes between cabinet ingredients and other cabinet ingredients or foods.
// Params: $brands (list of brand keys), $foods (list of food keys)
// Example: {brands: ["atorva10"], foods: ["grapefruit"]}
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(f:Food)
WHERE b1.key IN $brands AND f.key IN $foods
RETURN
  'enzyme_clash' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS substrate,
  e.name AS enzyme,
  type(r) AS action,
  r.strength AS strength,
  f.name AS perpetrator,
  'Food' AS perpetrator_type,
  coalesce(r.source, m.source) AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'METABOLIZED_BY'},
    {label: 'Enzyme', name: e.name},
    {rel: type(r) + '_REV'},
    {label: 'Food', name: f.name}
  ] AS path
UNION ALL
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key <> b2.key AND i1.key <> i2.key
RETURN
  'enzyme_clash' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  i1.name AS substrate,
  e.name AS enzyme,
  type(r) AS action,
  r.strength AS strength,
  b2.name + ' (' + i2.name + ')' AS perpetrator,
  'Brand' AS perpetrator_type,
  coalesce(r.source, m.source) AS source,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: i1.name},
    {rel: 'METABOLIZED_BY'},
    {label: 'Enzyme', name: e.name},
    {rel: type(r) + '_REV'},
    {label: 'Ingredient', name: i2.name},
    {rel: 'CONTAINS_REV'},
    {label: 'Brand', name: b2.name}
  ] AS path
