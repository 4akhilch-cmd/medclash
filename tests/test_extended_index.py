"""Tests for the MedClash wider brand index build and shipped shards."""

from __future__ import annotations

import csv
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "data"))

import extended_index as ei
import extended_mapping as em
import extended_names as en

BRANDS_EXT_DIR = ROOT / "web" / "public" / "brands-ext"
CURATED_DIR = ROOT / "data" / "curated"
US_PACK_DIR = ROOT / "data" / "packs" / "us"


@pytest.fixture(scope="module")
def exact_map() -> dict[str, str]:
    _, mapping = em.load_curated_ingredients(CURATED_DIR / "ingredients.csv")
    return mapping


@pytest.fixture(scope="module")
def curated_keys_and_ings() -> tuple[set[str], set[str], set[str]]:
    ing_keys, _ = em.load_curated_ingredients(CURATED_DIR / "ingredients.csv")
    in_keys, _ = em.load_curated_brands(CURATED_DIR / "brands.csv", CURATED_DIR / "contains.csv")
    us_keys, _ = em.load_curated_brands(US_PACK_DIR / "brands.csv", US_PACK_DIR / "contains.csv")
    return ing_keys, in_keys, us_keys


def _load_country_shards(country: str) -> tuple[list[list[Any]], dict[str, list[Any]]]:
    rows: list[list[Any]] = []
    by_name: dict[str, list[Any]] = {}
    for sh in ["0", *(chr(c) for c in range(ord("a"), ord("z") + 1))]:
        data = json.loads((BRANDS_EXT_DIR / country / f"{sh}.json").read_text(encoding="utf-8"))
        for row in data["rows"]:
            rows.append(row)
            by_name[row[1].lower()] = row
    return rows, by_name


@pytest.fixture(scope="module")
def shipped_us() -> tuple[list[list[Any]], dict[str, list[Any]]]:
    return _load_country_shards("us")


@pytest.fixture(scope="module")
def shipped_in() -> tuple[list[list[Any]], dict[str, list[Any]]]:
    return _load_country_shards("in")


@pytest.mark.parametrize(
    ("raw", "expected_key", "expected_mineral_salt"),
    [
        ("ACETAMINOPHEN", "paracetamol", False),
        ("Paracetamol/Acetaminophen", "paracetamol", False),
        ("CALCIUM CARBONATE", "calciumcarbonate", False),
        ("POTASSIUM CHLORIDE", "potassiumchloride", False),
        ("METOPROLOL SUCCINATE", "metoprolol", False),
        ("METOPROLOL TARTRATE", "metoprolol", False),
        ("ALBUTEROL SULFATE", "albuterol", False),
        ("Salbutamol", "albuterol", False),
        ("AMOXICILLIN", "amoxycillin", False),
        ("CLAVULANATE POTASSIUM", "clavulanicacid", False),
        ("Potassium Clavulanate", "clavulanicacid", False),
        ("ATORVASTATIN CALCIUM TRIHYDRATE", "atorvastatin", False),
        ("PAROXETINE HYDROCHLORIDE HEMIHYDRATE", "paroxetine", False),
        ("RIFAMPIN", "rifampicin", False),
        ("TORSEMIDE", "torasemide", False),
        ("Thyroxine", "levothyroxine", False),
        ("DIVALPROEX SODIUM", "valproate", False),
        ("Sodium Valproate", "valproate", False),
        ("LITHIUM CARBONATE", "lithium", False),
        ("CHOLECALCIFEROL", "vitamind3", False),
        ("MAGNESIUM HYDROXIDE", "magnesium", True),
        ("FERROUS FUMARATE", "iron", True),
        ("ZINC OXIDE", "zinc", True),
    ],
)
def test_ingredient_mapping_exact_and_aliases(
    exact_map: dict[str, str], raw: str, expected_key: str, expected_mineral_salt: bool
) -> None:
    assert em.map_ingredient(raw, exact_map) == (expected_key, expected_mineral_salt)


@pytest.mark.parametrize(
    "raw",
    [
        "Paracetmol",
        "Ibuprofn",
        "DEXMETHYLPHENIDATE HYDROCHLORIDE",
        "ARMODAFINIL",
        "DESLORATADINE",
        "LEVALBUTEROL HYDROCHLORIDE",
        "ISOSORBIDE DINITRATE",
        "POTASSIUM CITRATE",
        "CALCIUM ACETATE",
        "S-Amlodipine",
        "NICOTINE",
        "",
    ],
)
def test_ingredient_mapping_never_fuzzy_or_wrong_salt(exact_map: dict[str, str], raw: str) -> None:
    assert em.map_ingredient(raw, exact_map) == (None, False)


def test_deshout_store_codes_and_strength_preservation() -> None:
    assert en.deshout_name("TYLENOL EXTRA STRENGTH") == "Tylenol Extra Strength"
    assert en.deshout_name("ASPIRIN DELAYED RELEASE 81MG") == "Aspirin Delayed Release 81mg"
    assert en.strip_store_codes("Atenolol 29300-411") == "Atenolol"
    assert en.strip_store_codes("Kirkland Ultra Strength Antacid 171AB") == "Kirkland Ultra Strength Antacid"
    assert en.strip_store_codes("NyQuil Cold and Flu, 4ct") == "NyQuil Cold and Flu"
    assert em.parse_us_strength("50 mg/21", "capsule") == (None, "")
    assert em.parse_us_strength("10 mg/21", "tablet") == (None, "")
    assert em.parse_us_strength("17 g/17g", "powder") == (None, "")
    assert em.parse_us_strength("250 mg/5mL", "suspension") == (None, "250 mg/5mL")
    assert em.parse_us_strength("50 ug/1", "tablet") == (0.05, "50 mcg")


def test_us_combo_order_and_unreadable_fallback(exact_map: dict[str, str], tmp_path: Path) -> None:
    ndc_payload = {
        "meta": {"last_updated": "2026-12-24"},
        "results": [
            {
                "product_ndc": "0024-5876",
                "brand_name": "AVALIDE",
                "generic_name": "irbesartan and hydrochlorothiazide",
                "labeler_name": "Sanofi",
                "finished": True,
                "product_type": "HUMAN PRESCRIPTION DRUG",
                "marketing_category": "NDA",
                "dosage_form": "TABLET, FILM COATED",
                "route": ["ORAL"],
                "listing_expiration_date": "20271231",
                "active_ingredients": [
                    {"name": "HYDROCHLOROTHIAZIDE", "strength": "12.5 mg/1"},
                    {"name": "IRBESARTAN", "strength": "300 mg/1"},
                ],
            },
            {
                "product_ndc": "0001-0002",
                "brand_name": "MYSTERY COMBO",
                "generic_name": "Mystery Combo",
                "labeler_name": "Lab A",
                "finished": True,
                "product_type": "HUMAN OTC DRUG",
                "marketing_category": "OTC MONOGRAPH DRUG",
                "dosage_form": "TABLET",
                "route": ["ORAL"],
                "listing_expiration_date": "20271231",
                "active_ingredients": [
                    {"name": "ACETAMINOPHEN", "strength": "500 mg/1"},
                    {"name": "CAFFEINE", "strength": "65 mg/1"},
                ],
            },
            {
                "product_ndc": "0001-0003",
                "brand_name": "ZzzQuil",
                "generic_name": "Diphenhydramine HCl",
                "labeler_name": "Lab B",
                "finished": True,
                "product_type": "HUMAN OTC DRUG",
                "marketing_category": "OTC MONOGRAPH DRUG",
                "dosage_form": "CAPSULE, LIQUID FILLED",
                "route": ["ORAL"],
                "listing_expiration_date": "20271231",
                "active_ingredients": [
                    {"name": "DIPHENHYDRAMINE HYDROCHLORIDE", "strength": "50 mg/21"},
                ],
            },
        ],
    }
    zpath = tmp_path / "ndc.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.writestr("ndc.json", json.dumps(ndc_payload))
    cands, _ = ei.process_us(zpath, exact_map, set())
    by_name = {c.name: c for c in cands}
    assert "Avalide 300/12.5 mg" in by_name
    assert by_name["Avalide 300/12.5 mg"].ingredients == [
        ("irbesartan", 300),
        ("hydrochlorothiazide", 12.5),
    ]
    assert "Mystery Combo" in by_name
    assert "500" not in by_name["Mystery Combo"].name
    assert "ZzzQuil" in by_name
    assert "/21" not in by_name["ZzzQuil"].name


def test_us_filters_unmapped_expired_non_oral_and_merges_labelers(
    exact_map: dict[str, str], tmp_path: Path
) -> None:
    base = {
        "finished": True,
        "product_type": "HUMAN PRESCRIPTION DRUG",
        "marketing_category": "ANDA",
        "dosage_form": "TABLET",
        "route": ["ORAL"],
        "listing_expiration_date": "20271231",
    }
    records = [
        {**base, "product_ndc": "1111-0001", "brand_name": "LISINOPRIL", "generic_name": "lisinopril",
         "labeler_name": "Lab A", "active_ingredients": [{"name": "LISINOPRIL", "strength": "10 mg/1"}]},
        {**base, "product_ndc": "2222-0001", "brand_name": "Lisinopril", "generic_name": "lisinopril",
         "labeler_name": "Lab B", "active_ingredients": [{"name": "LISINOPRIL", "strength": "10 mg/1"}]},
        {**base, "product_ndc": "3333-0001", "brand_name": "HalfMapped", "generic_name": "x",
         "labeler_name": "Lab C", "active_ingredients": [
             {"name": "ACETAMINOPHEN", "strength": "500 mg/1"},
             {"name": "UNKNOWNIUM", "strength": "10 mg/1"},
         ]},
        {**base, "product_ndc": "4444-0001", "brand_name": "ExpiredTab", "generic_name": "lisinopril",
         "labeler_name": "Lab D", "listing_expiration_date": "20251231",
         "active_ingredients": [{"name": "LISINOPRIL", "strength": "5 mg/1"}]},
        {**base, "product_ndc": "5555-0001", "brand_name": "EyeDrop", "generic_name": "ofloxacin",
         "labeler_name": "Lab E", "route": ["OPHTHALMIC"],
         "active_ingredients": [{"name": "OFLOXACIN", "strength": "3 mg/mL"}]},
        {**base, "product_ndc": "6666-0001", "brand_name": "HomeoTab", "generic_name": "x",
         "labeler_name": "Lab F", "marketing_category": "UNAPPROVED HOMEOPATHIC",
         "active_ingredients": [{"name": "ASPIRIN", "strength": "10 mg/1"}]},
    ]
    zpath = tmp_path / "ndc.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.writestr("ndc.json", json.dumps({"meta": {"last_updated": "2026-12-24"}, "results": records}))
    cands, stats = ei.process_us(zpath, exact_map, set())
    assert [c.name for c in cands] == ["Lisinopril 10 mg"]
    assert stats.dropped["merged_duplicate_labelers"] == 1
    assert stats.dropped["unmapped_or_missing_active"] == 1
    assert stats.dropped["expired"] == 1
    assert stats.dropped["non_oral_or_inhaled_route"] == 1
    assert stats.dropped["homeopathic_or_gas"] == 1


def test_in_truncated_unmapped_discontinued_and_non_oral_dropped(
    exact_map: dict[str, str], tmp_path: Path
) -> None:
    csv_path = tmp_path / "in.csv"
    fieldnames = [
        "id", "name", "price(₹)", "Is_discontinued", "manufacturer_name",
        "type", "pack_size_label", "short_composition1", "short_composition2",
    ]
    rows = [
        {"id": "1", "name": "GoodTab 500 Tablet", "price(₹)": "10", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "strip of 10 tablets",
         "short_composition1": "Paracetamol (500mg)", "short_composition2": ""},
        {"id": "2", "name": "Truncated3Active Tablet", "price(₹)": "20", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "strip of 10 tablets",
         "short_composition1": "Cetirizine (5mg) ", "short_composition2": " Paracetamol (325mg) "},
        {"id": "3", "name": "HalfUnmapped Tablet", "price(₹)": "30", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "strip of 10 tablets",
         "short_composition1": "Aceclofenac (100mg) ", "short_composition2": " Serratiopeptidase (15mg)"},
        {"id": "4", "name": "OldDisc Tablet", "price(₹)": "10", "Is_discontinued": "TRUE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "strip of 10 tablets",
         "short_composition1": "Paracetamol (500mg)", "short_composition2": ""},
        {"id": "5", "name": "SomeCream Cream", "price(₹)": "15", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "tube of 15 gm Cream",
         "short_composition1": "Diclofenac (1% w/w)", "short_composition2": ""},
        {"id": "6", "name": "VagTab Tablet VT", "price(₹)": "15", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "strip of 6 tablet vt",
         "short_composition1": "Metronidazole (500mg)", "short_composition2": ""},
        {"id": "7", "name": "GoodInhaler 100mcg Inhaler", "price(₹)": "150", "Is_discontinued": "FALSE",
         "manufacturer_name": "Cipla Ltd", "type": "allopathy", "pack_size_label": "packet of 200 mdi inhaler",
         "short_composition1": "Salbutamol (100mcg)", "short_composition2": ""},
    ]
    with open(csv_path, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)
    cands, stats = ei.process_in(csv_path, exact_map, set())
    by_name = {c.name: c for c in cands}
    assert set(by_name) == {"GoodTab 500", "GoodInhaler 100mcg Inhaler"}
    assert by_name["GoodInhaler 100mcg Inhaler"].ingredients == [("albuterol", 0.1)]
    assert stats.dropped["truncated_more_than_2_actives"] == 1
    assert stats.dropped["unmapped_or_percent_active"] == 1
    assert stats.dropped["discontinued"] == 1
    assert stats.dropped["non_oral_or_inhaled_form"] == 2


def test_key_rules_collisions_and_reserved_curated_keys() -> None:
    entries = [
        ei.CandidateRow("Arelto 20", "tablet", [("rivaroxaban", 20)], "1", 10),
        ei.CandidateRow("Foo-Bar 10", "tablet", [("atorvastatin", 10)], "2", 10),
        ei.CandidateRow("Foo Bar 10", "capsule", [("atorvastatin", 10)], "3", 5),
    ]
    keyed = ei.assign_keys(entries, reserved_keys={"xarelto20"})
    keys = [r[0] for r, _ in keyed]
    assert keys == ["xarelto20-2", "xfoobar10", "xfoobar10-2"]
    assert all(re.fullmatch(r"x[a-z0-9]+(?:-\d+)?", k) for k in keys)
    assert en.shard_char("12 Hour Allergy") == "0"
    assert en.shard_char("Avalide 300/12.5 mg") == "a"


def test_shard_size_trimming_prefers_higher_rank() -> None:
    rows = [
        (["xlow", "Low Rank Brand", "tablet", [["paracetamol", 500]], "1"], 1),
        (["xhigh", "High Rank Brand", "tablet", [["paracetamol", 500]], "2"], 100),
    ]
    kept, trimmed = en.fit_shard_under_limit(rows, max_bytes=120)
    assert trimmed == 1
    assert [r[0] for r in kept] == ["xhigh"]


def test_shipped_files_contract(curated_keys_and_ings: tuple[set[str], set[str], set[str]]) -> None:
    ing_keys, in_cur_keys, us_cur_keys = curated_keys_and_ings
    reserved = in_cur_keys | us_cur_keys
    meta = json.loads((BRANDS_EXT_DIR / "meta.json").read_text(encoding="utf-8"))
    assert meta["v"] == 1
    for country in ("us", "in"):
        seen_keys: set[str] = set()
        total = 0
        for sh in ["0", *(chr(c) for c in range(ord("a"), ord("z") + 1))]:
            p = BRANDS_EXT_DIR / country / f"{sh}.json"
            assert p.exists()
            assert p.stat().st_size < ei.MAX_SHARD_BYTES
            data = json.loads(p.read_text(encoding="utf-8"))
            assert data["v"] == 1
            rows = data["rows"]
            assert [r[1] for r in rows] == sorted(r[1] for r in rows)
            for key, name, form, ings, src_id in rows:
                assert re.fullmatch(r"x[a-z0-9]+(?:-\d+)?", key)
                assert key not in reserved
                assert key not in seen_keys
                seen_keys.add(key)
                assert 0 < len(name) <= en.MAX_NAME_LEN
                assert en.shard_char(name) == sh
                assert form
                assert len(ings) >= 1
                for ik, mg in ings:
                    assert ik in ing_keys
                    assert mg is None or isinstance(mg, (int, float))
                if country == "us":
                    assert src_id
                    assert not re.search(r"/\d+(?:\.\d+)?$", name), f"Bare volume suffix in {name}"
                else:
                    assert src_id == ""
            total += len(rows)
        assert meta[country]["count"] == total


US_WELL_KNOWN: list[tuple[str, list[list[Any]]]] = [
    ("Avalide 300/12.5 mg", [["irbesartan", 300], ["hydrochlorothiazide", 12.5]]),
    ("Advair Diskus 100/50 mcg", [["fluticasone", 0.1], ["salmeterol", 0.05]]),
    ("Symbicort 80/4.5 mcg", [["budesonide", 0.08], ["formoterol", 0.0045]]),
    ("Excedrin Extra Strength 250/250/65 mg", [["paracetamol", 250], ["aspirin", 250], ["caffeine", 65]]),
    ("Diovan HCT 160/25 mg", [["valsartan", 160], ["hydrochlorothiazide", 25]]),
    ("Janumet XR 50/500 mg", [["sitagliptin", 50], ["metformin", 500]]),
    ("Zyrtec-D 5/120 mg", [["cetirizine", 5], ["pseudoephedrine", 120]]),
    ("Claritin-D 12 Hour 5/120 mg", [["loratadine", 5], ["pseudoephedrine", 120]]),
    ("Atacand 4 mg", [["candesartan", 4]]),
    ("Accutane 10 mg", [["isotretinoin", 10]]),
    ("Synthroid 300 mcg", [["levothyroxine", 0.3]]),
    ("Plavix 300 mg", [["clopidogrel", 300]]),
    ("Xanax 2 mg", [["alprazolam", 2]]),
    ("Ambien CR 12.5 mg", [["zolpidem", 12.5]]),
    ("Viagra 25 mg", [["sildenafil", 25]]),
    ("Cialis 10 mg", [["tadalafil", 10]]),
    ("Tums 500 mg", [["calciumcarbonate", 500]]),
    ("Pepcid 40 mg", [["famotidine", 40]]),
    ("Prilosec 10 mg", [["omeprazole", 10]]),
    ("Nexium 10 mg", [["esomeprazole", 10]]),
    ("Motrin Dual Action with Tylenol 250/125 mg", [["paracetamol", 250], ["ibuprofen", 125]]),
    ("Adderall 12.5 mg", [["amphetamine", 12.5]]),
    ("Concerta 27 mg", [["methylphenidate", 27]]),
    ("Ventolin HFA 90 mcg", [["albuterol", 0.09]]),
    ("Spiriva HandiHaler 18 mcg", [["tiotropium", 0.018]]),
]

IN_WELL_KNOWN: list[tuple[str, list[list[Any]]]] = [
    ("Dolo 1000mg", [["paracetamol", 1000]]),
    ("Crocin 1000mg", [["paracetamol", 1000]]),
    ("Combiflam Suspension", [["ibuprofen", 100], ["paracetamol", 162.5]]),
    ("Voveran 150mg SR", [["diclofenac", 150]]),
    ("Hifenac SR", [["aceclofenac", 200]]),
    ("Ecosprin 325", [["aspirin", 325]]),
    ("Clopilet 150", [["clopidogrel", 150]]),
    ("Xarelto 10mg", [["rivaroxaban", 10]]),
    ("Atorva 40", [["atorvastatin", 40]]),
    ("Crestor 10mg", [["rosuvastatin", 10]]),
    ("Telma 20", [["telmisartan", 20]]),
    ("Losar 100mg", [["losartan", 100]]),
    ("Olmesar 10", [["olmesartan", 10]]),
    ("Amlong 10", [["amlodipine", 10]]),
    ("Cardace 1.25", [["ramipril", 1.25]]),
    ("Metolar 100", [["metoprolol", 100]]),
    ("Aten-H 12.5", [["atenolol", 50], ["hydrochlorothiazide", 12.5]]),
    ("Concor 10", [["bisoprolol", 10]]),
    ("Dytor 100", [["torasemide", 100]]),
    ("Aldactone 100", [["spironolactone", 100]]),
    ("Glycomet 1gm SR", [["metformin", 1000]]),
    ("Januvia 100mg", [["sitagliptin", 100]]),
    ("Forxiga 10mg", [["dapagliflozin", 10]]),
    ("Thyronorm 100mcg", [["levothyroxine", 0.1]]),
    ("Pantocid 20", [["pantoprazole", 20]]),
]


@pytest.mark.parametrize(("name", "expected_ings"), US_WELL_KNOWN)
def test_us_25_well_known_products(
    shipped_us: tuple[list[list[Any]], dict[str, list[Any]]],
    name: str,
    expected_ings: list[list[Any]],
) -> None:
    _, by_name = shipped_us
    assert name.lower() in by_name
    assert by_name[name.lower()][3] == expected_ings


@pytest.mark.parametrize(("name", "expected_ings"), IN_WELL_KNOWN)
def test_in_25_well_known_products(
    shipped_in: tuple[list[list[Any]], dict[str, list[Any]]],
    name: str,
    expected_ings: list[list[Any]],
) -> None:
    _, by_name = shipped_in
    assert name.lower() in by_name
    assert by_name[name.lower()][3] == expected_ings
