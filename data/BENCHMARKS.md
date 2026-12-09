# MedClash Query & CLI Benchmarks (`data/BENCHMARKS.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

Measured on the full `data/medclash.rl` embedded Relate graph across **1-medicine**, **5-medicine**, and **10-medicine** cabinets (with foods `["grapefruitjuice", "dairy", "caffeine"]`).

## Machine & Graph Profile

| Property | Value |
|---|---|
| **OS** | Windows 11 (`10.0.26300`) |
| **CPU** | AMD Ryzen 7 7730U with Radeon Graphics (16 logical cores) |
| **RAM** | 15.4 GB |
| **Python** | `3.13.2` |
| **Relate** | `relate-db 1.6.0` |
| **Database file** | `data/medclash.rl` (`1,110,016` bytes / `1.06 MB`) |
| **Graph size** | `977` nodes (`824` Brands, `80` Ingredients, `6` Enzymes, `7` Foods, `38` DrugClasses, `19` Conditions, `3` Persons), `1,340` relationships |

### Test Cabinets

- **1-medicine:** `["thyronorm50"]` (`Thyronorm 50`)
- **5-medicine:** `["dolo650", "sinarest", "ecosprin75", "brufen400", "omez20"]` (`Dolo 650`, `Sinarest`, `Ecosprin 75`, `Brufen 400`, `Omez 20`)
- **10-medicine:** `["dolo650", "sinarest", "ecosprin75", "brufen400", "voveran50", "telma40", "lasix40", "atorva10", "clopilet75", "omez20"]`

---

## 1. All 12 Named Cypher Queries (Python `relate.connect(..., read_only=True)`, warm connection, median / p95 of 10 runs)

| Query (`queries/<name>.cypher`) | 1-med median (p95) | 5-med median (p95) | 10-med median (p95) | Rows (1 / 5 / 10) |
|---|---:|---:|---:|---:|
| `duplicate_ingredient` | `1.01 ms` (`1.24 ms`) | `2.39 ms` (`3.25 ms`) | `2.24 ms` (`2.57 ms`) | 0 / 1 / 1 |
| `same_class` | `1.66 ms` (`1.97 ms`) | `5.09 ms` (`8.62 ms`) | `4.25 ms` (`5.18 ms`) | 0 / 1 / 4 |
| `direct_interaction` | `2.56 ms` (`2.85 ms`) | `4.37 ms` (`5.65 ms`) | `5.72 ms` (`6.44 ms`) | 0 / 1 / 10 |
| `enzyme_clash` | `2.55 ms` (`3.03 ms`) | `4.09 ms` (`6.95 ms`) | `4.76 ms` (`5.55 ms`) | 0 / 1 / 5 |
| `blocked_escape` | `0.89 ms` (`1.15 ms`) | `2.13 ms` (`2.54 ms`) | `2.68 ms` (`4.77 ms`) | 0 / 0 / 0 |
| `food_interaction` | `0.68 ms` (`1.19 ms`) | `0.74 ms` (`1.02 ms`) | `0.83 ms` (`1.07 ms`) | 0 / 0 / 0 |
| `spacing` | `2.04 ms` (`2.45 ms`) | `2.10 ms` (`2.27 ms`) | `1.83 ms` (`2.07 ms`) | 2 / 0 / 0 |
| `timetable` | `36.51 ms` (`40.57 ms`) | `36.26 ms` (`41.29 ms`) | `37.22 ms` (`74.01 ms`) | 5 / 5 / 5 |
| `safer_swap` | `22.87 ms` (`25.08 ms`) | `71.60 ms` (`84.57 ms`) | `66.45 ms` (`68.51 ms`) | 2 / 3 / 3 |
| `find_brand` (vector) | `2.03 ms` (`3.92 ms`) | `1.30 ms` (`1.63 ms`) | `1.37 ms` (`1.91 ms`) | 8 / 8 / 8 |
| `find_brand_hybrid` (fulltext + vector) | `2.39 ms` (`2.79 ms`) | `1.86 ms` (`2.42 ms`) | `1.76 ms` (`2.22 ms`) | 8 / 8 / 8 |
| `household_cabinet` | `1.06 ms` (`1.27 ms`) | `0.87 ms` (`1.17 ms`) | `0.97 ms` (`1.26 ms`) | 5 / 5 / 5 |

**Takeaway:** All 10 primary clash, spacing, food, and hybrid search queries run in **0.68 ms – 5.72 ms** on a warm embedded Relate connection, even for a 10-medicine cabinet with 20 detected clashes. `timetable` runs in ~37 ms and full-graph `safer_swap` runs in ~23–72 ms.

---

## 2. End-to-End Python API (`MedClashClient` / `build_timetable`, median / p95 of 5 runs)

*(Includes per-call Relate file open/close, multi-query aggregation, and `safer_swap` lookup for flagged brands in `check_cabinet`.)*

| Python API Call | 1-med median (p95) | 5-med median (p95) | 10-med median (p95) |
|---|---:|---:|---:|
| `client.check_cabinet(brands, foods)` | `219.01 ms` (`231.66 ms`) | `898.28 ms` (`921.54 ms`) | `863.05 ms` (`930.01 ms`) |
| `client.spacing(brands, foods)` | `43.34 ms` (`46.99 ms`) | `46.30 ms` (`47.46 ms`) | `43.31 ms` (`46.48 ms`) |
| `client.food_interactions(brands, foods)` | `39.81 ms` (`41.07 ms`) | `43.64 ms` (`44.69 ms`) | `38.87 ms` (`43.60 ms`) |
| `build_timetable(client, brands=brands)` | `43.13 ms` (`47.88 ms`) | `45.91 ms` (`47.84 ms`) | `47.52 ms` (`54.57 ms`) |

---

## 3. CLI Cold-Start Timings (`python -m medclash ...`, median / max of 3 subprocess runs)

*(Includes full Python 3.13 process boot, `relate-db` native module import, brand resolution, Cypher execution, and formatted stdout rendering.)*

| CLI Command | 1-med median (max) | 5-med median (max) | 10-med median (max) |
|---|---:|---:|---:|
| `python -m medclash check <brands> --food grapefruitjuice` | `840.1 ms` (`926.9 ms`) | `1,800.3 ms` (`1,862.0 ms`) | `1,909.4 ms` (`1,909.8 ms`) |
| `python -m medclash spacing <brands> --food milk` | `546.6 ms` (`584.7 ms`) | `754.8 ms` (`855.7 ms`) | `935.2 ms` (`948.9 ms`) |
| `python -m medclash timetable --brands <brands>` | `541.4 ms` (`548.2 ms`) | `704.8 ms` (`780.8 ms`) | `921.9 ms` (`935.7 ms`) |

---

## Automated Performance Regression Test

`tests/test_benchmarks.py` enforces generous CI-friendly latency budgets on every run:
- Every individual named Cypher query on the 10-medicine cabinet: **< 500 ms** (warm connection).
- End-to-end `client.check_cabinet` (10 medicines + 3 foods): **< 5,000 ms**.
- End-to-end `build_timetable` (10 medicines): **< 1,500 ms**.
- Cold-start CLI `python -m medclash check` (5 medicines): **< 10,000 ms**.
