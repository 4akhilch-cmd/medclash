// Purpose: Find two cabinet brands containing the same active Ingredient (accidental doubling), compute combined mg per dose and mg/day when that person's doses are known, compare with max_daily_mg, and return severity + plain-English explanation.
// Params: $brands (list of brand keys), $person (person name, or '' when Custom / no person)
// Example: { "brands": ["dolo650", "sinarest", "pan40"], "person": "Mom" }
MATCH (b1:Brand)-[c1:CONTAINS]->(ing:Ingredient)<-[c2:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key
  AND NOT coalesce(ing.supplement, false)
OPTIONAL MATCH (p1:Person)-[t1:TAKES]->(b1)
WHERE $person IS NOT NULL AND $person <> '' AND toLower(p1.name) = toLower($person)
OPTIONAL MATCH (p2:Person)-[t2:TAKES]->(b2)
WHERE $person IS NOT NULL AND $person <> '' AND toLower(p2.name) = toLower($person)
WITH b1, c1, b2, c2, ing,
     max(t1.doses_per_day) AS dpd1,
     max(t2.doses_per_day) AS dpd2
RETURN
  'duplicate_ingredient' AS clash_type,
  b1.name AS brand1,
  b1.key AS brand1_key,
  c1.mg AS mg1,
  b2.name AS brand2,
  b2.key AS brand2_key,
  c2.mg AS mg2,
  (coalesce(c1.mg, 0) + coalesce(c2.mg, 0)) AS total_mg,
  dpd1 AS doses_per_day1,
  dpd2 AS doses_per_day2,
  CASE
    WHEN dpd1 IS NOT NULL AND dpd2 IS NOT NULL
      THEN (coalesce(c1.mg, 0) * dpd1 + coalesce(c2.mg, 0) * dpd2)
    ELSE null
  END AS total_daily_mg,
  ing.name AS ingredient,
  ing.key AS ingredient_key,
  ing.max_daily_mg AS max_daily_mg,
  CASE
    WHEN dpd1 IS NOT NULL AND dpd2 IS NOT NULL
         AND ing.max_daily_mg IS NOT NULL
         AND (coalesce(c1.mg, 0) * dpd1 + coalesce(c2.mg, 0) * dpd2) > ing.max_daily_mg
      THEN true
    ELSE false
  END AS exceeds_max_daily,
  CASE
    WHEN dpd1 IS NOT NULL AND dpd2 IS NOT NULL
         AND ing.max_daily_mg IS NOT NULL
         AND (coalesce(c1.mg, 0) * dpd1 + coalesce(c2.mg, 0) * dpd2) > ing.max_daily_mg
      THEN 'major'
    WHEN ing.max_daily_mg IS NOT NULL
         AND (coalesce(c1.mg, 0) + coalesce(c2.mg, 0)) > ing.max_daily_mg
      THEN 'major'
    ELSE 'moderate'
  END AS severity,
  CASE
    WHEN dpd1 IS NOT NULL AND dpd2 IS NOT NULL AND ing.max_daily_mg IS NOT NULL
      THEN 'Both ' + b1.name + ' and ' + b2.name + ' contain ' + ing.name + ', adding up to ' + toString(coalesce(c1.mg, 0) * dpd1 + coalesce(c2.mg, 0) * dpd2) + ' mg/day (adult limit: ' + toString(ing.max_daily_mg) + ' mg/day).'
    WHEN dpd1 IS NOT NULL AND dpd2 IS NOT NULL
      THEN 'Both ' + b1.name + ' and ' + b2.name + ' contain ' + ing.name + ', adding up to ' + toString(coalesce(c1.mg, 0) * dpd1 + coalesce(c2.mg, 0) * dpd2) + ' mg/day.'
    WHEN ing.max_daily_mg IS NOT NULL
      THEN 'Both ' + b1.name + ' and ' + b2.name + ' contain ' + ing.name + ' (' + toString(coalesce(c1.mg, 0) + coalesce(c2.mg, 0)) + ' mg combined per dose). Daily total is unknown because no dose was entered; adult limit: ' + toString(ing.max_daily_mg) + ' mg/day.'
    ELSE 'Both ' + b1.name + ' and ' + b2.name + ' contain ' + ing.name + '. Daily total is unknown because no dose was entered.'
  END AS explain,
  coalesce(ing.source, b1.source, 'FDA OTC Label') AS source,
  'FDA Drug Label (DailyMed)' AS evidence_level,
  [
    {label: 'Brand', name: b1.name},
    {rel: 'CONTAINS'},
    {label: 'Ingredient', name: ing.name},
    {rel: 'CONTAINS', dir: 'in'},
    {label: 'Brand', name: b2.name}
  ] AS path
ORDER BY ing.name, b1.name, b2.name
