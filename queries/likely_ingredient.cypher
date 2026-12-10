// Purpose: For a typed or scanned medicine name that matched no Brand, find a known Ingredient whose name appears inside it (e.g. "Paracetamol 500 generic" -> Paracetamol). Used only to label an unknown medicine; the medicine itself is still reported as NOT checked.
// Params: $text (the raw medicine name)
// Example: { "text": "Metformin SR 1000" }
// Ingredient names shorter than 4 letters are ignored so tiny names cannot match by accident; the longest name wins.
MATCH (i:Ingredient)
WHERE size(i.name) >= 4 AND toLower($text) CONTAINS toLower(i.name)
RETURN i.name AS ingredient, i.key AS ingredient_key
ORDER BY size(i.name) DESC, i.name ASC
LIMIT 1
