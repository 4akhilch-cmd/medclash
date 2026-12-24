// Purpose: Collect each supplement nutrient in the cabinet, from one product or many, against its adult Tolerable Upper Intake Level, returning one row per nutrient with every product's mg per unit and daily doses if known.
// Params: $brands (list of brand keys), $person (person name, or '' when Custom / no person)
// Example: { "brands": ["centrumadults", "naturesbountyhairskinnails", "naturemadevitamind31000iu"], "person": "" }
MATCH (b:Brand)-[c:CONTAINS]->(ing:Ingredient)
WHERE b.key IN $brands AND coalesce(ing.supplement, false) = true
OPTIONAL MATCH (p:Person)-[t:TAKES]->(b)
WHERE $person IS NOT NULL AND $person <> '' AND toLower(p.name) = toLower($person)
WITH ing, b, c.mg AS mg, max(t.doses_per_day) AS doses_per_day
WITH ing,
     count(DISTINCT b.key) AS product_count,
     collect({
       brand: b.name,
       brand_key: b.key,
       mg: mg,
       doses_per_day: doses_per_day
     }) AS products
WHERE product_count >= 1
RETURN
  ing.key AS ingredient_key,
  ing.name AS ingredient,
  ing.max_daily_mg AS max_daily_mg,
  coalesce(ing.display_unit, 'mg') AS display_unit,
  coalesce(ing.limit_note, '') AS limit_note,
  coalesce(ing.source, '') AS source,
  products
ORDER BY ing.name ASC
