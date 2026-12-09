# MedClash India Graph — Schema (`data/release/SCHEMA.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

## Graph Schema Diagram

```mermaid
flowchart LR
    Person["Person (3)<br/>name"]
    Brand["Brand (838)<br/>key, name, manufacturer, form, vec[64]"]
    Ingredient["Ingredient (92)<br/>key, name, max_daily_mg, source"]
    Enzyme["Enzyme (6)<br/>name, role"]
    Food["Food (7)<br/>key, name, examples"]
    DrugClass["DrugClass (47)<br/>name"]
    Condition["Condition (20)<br/>name"]

    Person -->|"TAKES (11)<br/>dose, since, doses_per_day"| Brand
    Brand -->|"CONTAINS (1,077)<br/>mg"| Ingredient
    Ingredient -->|"IN_CLASS (89)"| DrugClass
    DrugClass -->|"USED_FOR (39)"| Condition
    Ingredient -->|"METABOLIZED_BY (57)<br/>role, evidence_level, source"| Enzyme
    Food -->|"METABOLIZED_BY<br/>role, evidence_level, source"| Enzyme
    Ingredient -->|"INHIBITS / INDUCES (25)<br/>strength, evidence_level, source"| Enzyme
    Food -->|"INHIBITS / INDUCES<br/>strength, evidence_level, source"| Enzyme
    Ingredient -->|"INTERACTS_WITH (75)<br/>severity, effect, evidence_level, source"| Ingredient
    Food -->|"INTERACTS_WITH<br/>severity, effect, evidence_level, source"| Ingredient
    Ingredient -->|"SPACE_APART (11)<br/>hours, severity, reason, evidence_level, source"| Ingredient
    Ingredient -->|"SPACE_APART<br/>hours, severity, reason, evidence_level, source"| Food
```

## Node Labels & Constraints

| Label | Count | Required (`NOT NULL`) | Unique Constraint | Additional Properties |
|---|---:|---|---|---|
| `Brand` | 838 | `key`, `name` | `Brand.key` | `manufacturer`, `form`, `popularity`, `source`, `vec` (64-dim FLOAT32 trigram vector) |
| `Ingredient` | 92 | `key`, `name` | `Ingredient.key` | `max_daily_mg` (int, optional), `source` |
| `Enzyme` | 6 | `name` | `Enzyme.name` | `role` (`CYP3A4`, `CYP2C19`, `CYP2C9`, `CYP2D6`, `CYP1A2`, `CYP2E1`) |
| `Food` | 7 | `key`, `name` | — | `examples`, `source` |
| `DrugClass` | 47 | `name` | — | — |
| `Condition` | 20 | `name` | — | — |
| `Person` | 3 | `name` | `Person.name` | `age_group` (demo household: Grandpa, Mom, Dad) |

## Relationship Types & Required Properties

| Type | Count | Endpoints | Required (`NOT NULL`) | Additional Properties |
|---|---:|---|---|---|
| `CONTAINS` | 1,077 | `Brand -> Ingredient` | — | `mg` (float/int) |
| `METABOLIZED_BY` | 57 | `Ingredient|Food -> Enzyme` | `evidence_level`, `source` | `role` (`major`/`minor`) |
| `INHIBITS` | 17 | `Ingredient|Food -> Enzyme` | `strength`, `evidence_level`, `source` | — |
| `INDUCES` | 8 | `Ingredient|Food -> Enzyme` | `strength`, `evidence_level`, `source` | — |
| `IN_CLASS` | 89 | `Ingredient -> DrugClass` | — | — |
| `USED_FOR` | 39 | `DrugClass -> Condition` | — | — |
| `INTERACTS_WITH` | 75 | `Ingredient|Food -> Ingredient` | `severity`, `evidence_level`, `source` | `effect` |
| `SPACE_APART` | 11 | `Ingredient -> Ingredient|Food` | `hours`, `severity`, `evidence_level`, `source` | `reason` |
| `TAKES` | 11 | `Person -> Brand` | — | `dose`, `since`, `doses_per_day` |

## Indexes & Declarative Graph Type (Relate 1.6.0)

- **Fulltext index:** `brand_ft` on `Brand(name, manufacturer)`
- **Vector index:** `brand_vec` on `Brand(vec)` (64-dimensional cosine similarity for typo-tolerant brand lookup)
- **Declarative Graph Type:** `medclash_schema` applied via `CREATE GRAPH TYPE` + `ALTER CURRENT GRAPH TYPE SET` and verifiable via `SHOW CURRENT GRAPH TYPE`.
