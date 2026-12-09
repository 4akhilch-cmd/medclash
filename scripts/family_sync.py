"""Concurrent household sync over a single Relate `.rl` file using ACID transactions.

Demonstrates Relate's "share graph state safely" guarantees on a single `.rl` store:
  1. Two family members (Priya and Rohan) launch concurrently (synchronized via a
     threading.Barrier) to update the same household graph (`Person -[:TAKES]-> Brand`)
     inside explicit ACID WAL transactions (`autocommit=False`, `commit()`, `rollback()`).
  2. Relate's exclusive writer lease (`OperationalError: storage locked`) prevents
     concurrent writers from clobbering the WAL; our transactional helper retries
     cleanly with jittered backoff until the lease is released.
  3. A rollback verification transaction writes a valid edge and then encounters an
     invalid brand key in the same transaction, calls `rollback()`, and proves zero
     partial writes leak into the store.

By default, runs on an isolated temporary copy of `data/medclash.rl` so the committed
database is never modified.

Usage:
    python scripts/family_sync.py
    python scripts/family_sync.py --json
    python scripts/family_sync.py --db /path/to/copy.rl --in-place
"""

from __future__ import annotations

import argparse
import json
import random
import shutil
import sys
import tempfile
import threading
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = REPO_ROOT / "data" / "medclash.rl"
FIXTURE_DB = REPO_ROOT / "agent" / "fixture" / "medclash.rl"


@dataclass
class SyncOperation:
    caregiver: str
    person: str
    brand_key: str
    dose: str = "as directed"
    since: str = "2026-12"


@dataclass
class WorkerReport:
    caregiver: str
    committed: list[dict[str, Any]]
    lock_retries: int
    elapsed_ms: float


def _is_lock_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "locked" in msg or "busy" in msg or "conflict" in msg


def apply_household_updates_tx(
    db_path: Path,
    operations: list[SyncOperation],
    max_retries: int = 40,
    base_backoff_s: float = 0.015,
) -> tuple[list[dict[str, Any]], int]:
    """Apply a batch of household TAKES updates in ONE atomic Relate transaction.

    Retries cleanly when another caregiver currently holds the `.rl` writer lease.
    Rolls back the entire batch if any brand key is missing from the graph.
    """
    lock_retries = 0
    for attempt in range(max_retries):
        try:
            conn = relate.connect(str(db_path))
        except Exception as exc:
            if _is_lock_error(exc) and attempt + 1 < max_retries:
                lock_retries += 1
                time.sleep(base_backoff_s * (1.0 + random.random()))
                continue
            raise

        conn.autocommit = False
        committed: list[dict[str, Any]] = []
        try:
            for op in operations:
                rows = [
                    dict(r)
                    for r in conn.execute(
                        "MATCH (b:Brand {key: $brand_key}) "
                        "MERGE (p:Person {name: $person}) "
                        "MERGE (p)-[t:TAKES]->(b) "
                        "SET t.dose = $dose, t.since = $since, t.updated_by = $caregiver "
                        "RETURN p.name AS person, b.name AS brand, b.key AS brand_key, "
                        "t.dose AS dose, t.updated_by AS updated_by",
                        {
                            "brand_key": op.brand_key,
                            "person": op.person,
                            "dose": op.dose,
                            "since": op.since,
                            "caregiver": op.caregiver,
                        },
                    )
                ]
                if not rows:
                    raise ValueError(
                        f"Brand key '{op.brand_key}' not found; rolling back entire transaction."
                    )
                committed.append(rows[0])
            conn.commit()
            return committed, lock_retries
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    raise RuntimeError(f"Exceeded max_retries ({max_retries}) waiting for Relate writer lease.")


def run_concurrent_family_sync(
    db_path: Path,
    priya_ops: list[SyncOperation] | None = None,
    rohan_ops: list[SyncOperation] | None = None,
) -> dict[str, Any]:
    """Run two caregivers updating the same `.rl` household graph concurrently + rollback check."""
    if priya_ops is None:
        priya_ops = [
            SyncOperation(caregiver="Priya", person="Mom", brand_key="crocincoldandflu", dose="1 tab SOS"),
            SyncOperation(caregiver="Priya", person="Grandpa", brand_key="dolo650", dose="650 mg PRN"),
        ]
    if rohan_ops is None:
        rohan_ops = [
            SyncOperation(caregiver="Rohan", person="Mom", brand_key="calpol500", dose="500 mg PRN"),
            SyncOperation(caregiver="Rohan", person="Dad", brand_key="pan40", dose="40 mg before breakfast"),
        ]

    barrier = threading.Barrier(2)
    reports: dict[str, WorkerReport] = {}
    errors: list[BaseException] = []

    def _worker(name: str, ops: list[SyncOperation]) -> None:
        try:
            barrier.wait(timeout=5.0)
            t0 = time.perf_counter()
            committed, retries = apply_household_updates_tx(db_path, ops)
            elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            reports[name] = WorkerReport(
                caregiver=name,
                committed=committed,
                lock_retries=retries,
                elapsed_ms=elapsed_ms,
            )
        except BaseException as exc:  # pragma: no cover - surfaced to caller
            errors.append(exc)

    t1 = threading.Thread(target=_worker, args=("Priya", priya_ops), name="caregiver-priya")
    t2 = threading.Thread(target=_worker, args=("Rohan", rohan_ops), name="caregiver-rohan")
    t1.start()
    t2.start()
    t1.join(timeout=30.0)
    t2.join(timeout=30.0)

    if errors:
        raise errors[0]

    # Atomicity / rollback verification: 1 valid edge + 1 invalid brand in the SAME transaction
    rollback_verified = False
    rollback_sentinel_person = "RollbackTestMember"
    try:
        apply_household_updates_tx(
            db_path,
            [
                SyncOperation(
                    caregiver="Audit",
                    person=rollback_sentinel_person,
                    brand_key="dolo650",
                    dose="650 mg",
                ),
                SyncOperation(
                    caregiver="Audit",
                    person=rollback_sentinel_person,
                    brand_key="nonexistent_brand_xyz_999",
                    dose="100 mg",
                ),
            ],
        )
    except ValueError:
        rollback_verified = True

    # Re-open fresh read-only connection and verify every committed update + zero leaked rollback state
    conn = relate.connect(str(db_path), read_only=True)
    try:
        synced_rows = [
            dict(r)
            for r in conn.execute(
                "MATCH (p:Person)-[t:TAKES]->(b:Brand) "
                "WHERE t.updated_by IN ['Priya', 'Rohan'] "
                "RETURN p.name AS person, b.name AS brand, b.key AS brand_key, "
                "t.dose AS dose, t.updated_by AS updated_by "
                "ORDER BY person, brand_key"
            )
        ]
        leaked_rows = [
            dict(r)
            for r in conn.execute(
                "MATCH (p:Person {name: $name}) RETURN p.name AS name",
                {"name": rollback_sentinel_person},
            )
        ]
    finally:
        conn.close()

    expected_pairs = {(op.person, op.brand_key) for op in (*priya_ops, *rohan_ops)}
    actual_pairs = {(r["person"], r["brand_key"]) for r in synced_rows}
    zero_lost_updates = expected_pairs.issubset(actual_pairs)
    rollback_clean = rollback_verified and len(leaked_rows) == 0

    return {
        "status": "PASS" if (zero_lost_updates and rollback_clean) else "FAIL",
        "zero_lost_updates": zero_lost_updates,
        "rollback_isolated": rollback_clean,
        "total_lock_retries": sum(r.lock_retries for r in reports.values()),
        "workers": {k: asdict(v) for k, v in sorted(reports.items())},
        "verified_edges": synced_rows,
    }


def _resolve_source_db(explicit: Path | None) -> Path:
    if explicit is not None:
        if not explicit.exists():
            raise FileNotFoundError(f"Database not found: {explicit}")
        return explicit
    if DEFAULT_DB.exists():
        return DEFAULT_DB
    if FIXTURE_DB.exists():
        return FIXTURE_DB
    raise FileNotFoundError("No MedClash .rl database found.")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Demonstrate concurrent transactional family updates on a single Relate .rl file."
    )
    parser.add_argument("--db", type=Path, default=None, help="Path to source .rl database.")
    parser.add_argument(
        "--in-place",
        action="store_true",
        help="Mutate --db directly instead of working on an isolated temporary copy.",
    )
    parser.add_argument("--json", action="store_true", help="Output JSON summary.")
    args = parser.parse_args(argv)

    src_db = _resolve_source_db(args.db)

    if args.in_place:
        result = run_concurrent_family_sync(src_db)
    else:
        with tempfile.TemporaryDirectory(prefix="medclash_family_sync_") as td:
            work_db = Path(td) / src_db.name
            shutil.copy2(src_db, work_db)
            result = run_concurrent_family_sync(work_db)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("=== MedClash Concurrent Family Sync (Relate ACID Transactions) ===")
        print(f"Status:            {result['status']}")
        print(f"Zero lost updates: {result['zero_lost_updates']}")
        print(f"Rollback isolated: {result['rollback_isolated']}")
        print(f"Writer-lease retries handled: {result['total_lock_retries']}")
        for name, w in result["workers"].items():
            items = ", ".join(f"{c['person']}->{c['brand']}" for c in w["committed"])
            print(
                f"  - {name}: committed [{items}] in {w['elapsed_ms']} ms "
                f"(lock retries: {w['lock_retries']})"
            )
        print(f"Verified persisted TAKES edges: {len(result['verified_edges'])}")
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
