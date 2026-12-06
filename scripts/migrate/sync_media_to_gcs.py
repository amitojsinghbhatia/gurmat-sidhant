#!/usr/bin/env python3
"""Idempotent S3 (read-only) -> GCS media sync script for Gurmat Sidhant v2.

Reads catalog metadata from `src/data/*.json`, streams objects from legacy AWS S3
(`--profile kirtan-readonly`, strictly read-only) into a target GCS bucket using
`gcloud storage`, sets proper `Content-Type` and immutable `Cache-Control` headers,
and writes `src/data/media-manifest.json` listing all synced relative paths.

Modes:
  - `starter`: All author images + all 9 book PDFs/covers + first N recordings
               (default 35, capped safely below `--max-bytes`, default 4.2 GiB)
               so dev/staging stays comfortably within the 5 GB GCS Always Free tier.
  - `all`:     All catalog-referenced authors, books, covers, and recordings (~22.14 GiB).

ZERO hardcoded AWS account IDs or bucket names: pass via CLI flags or env vars
(`AWS_MEDIA_BUCKET`, `GCS_MEDIA_BUCKET`).
"""

from __future__ import annotations

import argparse
import concurrent.futures
import datetime
import json
import mimetypes
import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from typing import Any

# Reverse lookup for the 2 legacy DynamoDB anomalies normalized during export
# (in S3, the actual keys already have the clean names: SAHIB-... and no trailing tab)
CACHE_CONTROL_IMMUTABLE = "public, max-age=31536000, immutable"

DEFAULT_STARTER_MAX_BYTES = int(4.2 * 1024**3)  # 4.2 GiB (< 5 GB GCS Always Free limit)
DEFAULT_STARTER_RECORDINGS = 35


def guess_content_type(rel_path: str) -> str:
    ext = Path(rel_path).suffix.lower()
    if ext == ".mp3":
        return "audio/mpeg"
    if ext == ".pdf":
        return "application/pdf"
    if ext == ".png":
        return "image/png"
    if ext in (".jpg", ".jpeg"):
        return "image/jpeg"
    if ext == ".webp":
        return "image/webp"
    guessed, _ = mimetypes.guess_type(rel_path)
    return guessed or "application/octet-stream"


def list_gcs_existing(gcs_bucket: str) -> dict[str, int]:
    """Return {relative_path: size_bytes} for objects already in the GCS bucket."""
    prefix = f"gs://{gcs_bucket}/"
    cmd = ["gcloud", "storage", "ls", "-l", "--recursive", f"gs://{gcs_bucket}/**"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        # Empty bucket returns non-zero ("matched no objects")
        if "matched no objects" in (res.stderr + res.stdout).lower():
            return {}
        raise RuntimeError(f"gcloud storage ls failed: {res.stderr.strip()}")
    existing: dict[str, int] = {}
    for line in res.stdout.splitlines():
        line = line.strip()
        if not line or line.startswith("TOTAL:"):
            continue
        parts = line.split(None, 2)
        if len(parts) == 3 and parts[0].isdigit() and parts[2].startswith(prefix):
            size = int(parts[0])
            rel = parts[2][len(prefix) :]
            if rel and not rel.endswith("/"):
                existing[rel] = size
    return existing


def collect_plan(
    data_dir: Path,
    mode: str,
    starter_recordings: int,
    max_bytes: int,
) -> list[dict[str, Any]]:
    """Build ordered list of media items to sync from src/data/*.json."""
    authors = json.loads((data_dir / "authors.json").read_text(encoding="utf-8"))
    books = json.loads((data_dir / "books.json").read_text(encoding="utf-8"))
    recordings = json.loads((data_dir / "recordings.json").read_text(encoding="utf-8"))

    plan: list[dict[str, Any]] = []
    seen: set[str] = set()
    total_bytes = 0

    def add_item(rel_path: str | None, kind: str, size_bytes: int | None) -> bool:
        nonlocal total_bytes
        if not rel_path or rel_path in seen:
            return False
        est = int(size_bytes or 0)
        if mode == "starter" and kind == "audio" and total_bytes + est > max_bytes:
            return False
        seen.add(rel_path)
        total_bytes += est
        plan.append(
            {
                "relPath": rel_path,
                "s3Key": f"public/{rel_path}",
                "kind": kind,
                "expectedBytes": size_bytes,
                "contentType": guess_content_type(rel_path),
            }
        )
        return True

    # 1. Always include author portraits
    for a in authors:
        add_item(a.get("imagePath"), "image", None)

    # 2. Always include all 9 book PDFs and covers (~13 MiB total)
    for b in books:
        add_item(b.get("coverImagePath"), "image", None)
        add_item(b.get("pdfPath"), "book", b.get("pdfSizeBytes"))

    # 3. Recordings: starter selects evenly across categories (preferring diverse authors/categories)
    if mode == "all":
        selected_recs = recordings
    else:
        # Round-robin across categories so every category has real audio in starter mode!
        by_cat: dict[str, list[dict[str, Any]]] = {}
        for r in recordings:
            cid = r.get("categoryId") or "_uncategorized"
            by_cat.setdefault(cid, []).append(r)
        selected_recs = []
        cat_keys = [k for k in by_cat if k != "_uncategorized"]
        idx = 0
        while len(selected_recs) < starter_recordings:
            added_any = False
            for ck in cat_keys:
                if idx < len(by_cat[ck]) and len(selected_recs) < starter_recordings:
                    selected_recs.append(by_cat[ck][idx])
                    added_any = True
            if not added_any:
                break
            idx += 1

    for r in selected_recs:
        add_item(r.get("audioPath"), "audio", r.get("audioSizeBytes"))

    return plan


def sync_object(
    item: dict[str, Any],
    aws_bucket: str,
    aws_profile: str,
    aws_region: str,
    gcs_bucket: str,
    tmp_dir: Path,
) -> int:
    rel = item["relPath"]
    s3_uri = f"s3://{aws_bucket}/{item['s3Key']}"
    gcs_uri = f"gs://{gcs_bucket}/{rel}"
    local_file = tmp_dir / Path(rel).name

    try:
        subprocess.run(
            [
                "aws",
                "s3",
                "cp",
                s3_uri,
                str(local_file),
                "--profile",
                aws_profile,
                "--region",
                aws_region,
                "--only-show-errors",
            ],
            check=True,
        )
        actual_size = local_file.stat().st_size
        subprocess.run(
            [
                "gcloud",
                "storage",
                "cp",
                str(local_file),
                gcs_uri,
                f"--content-type={item['contentType']}",
                f"--cache-control={CACHE_CONTROL_IMMUTABLE}",
                "--quiet",
            ],
            check=True,
        )
        return actual_size
    finally:
        if local_file.exists():
            local_file.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Idempotently sync catalog media from AWS S3 (read-only) to GCS."
    )
    parser.add_argument(
        "--aws-bucket",
        default=os.environ.get("AWS_MEDIA_BUCKET"),
        required=not os.environ.get("AWS_MEDIA_BUCKET"),
        help="Source AWS S3 media bucket (or set AWS_MEDIA_BUCKET)",
    )
    parser.add_argument(
        "--gcs-bucket",
        default=os.environ.get("GCS_MEDIA_BUCKET"),
        required=not os.environ.get("GCS_MEDIA_BUCKET"),
        help="Destination GCS bucket name without gs:// (or set GCS_MEDIA_BUCKET)",
    )
    parser.add_argument(
        "--aws-profile",
        default=os.environ.get("AWS_PROFILE", "kirtan-readonly"),
        help="Read-only AWS CLI profile (default: kirtan-readonly)",
    )
    parser.add_argument(
        "--aws-region",
        default=os.environ.get("AWS_REGION", "ap-south-1"),
        help="Source AWS region (default: ap-south-1)",
    )
    parser.add_argument(
        "--mode",
        choices=("starter", "all"),
        default="starter",
        help="Sync starter subset (<4.5 GB) or full archive (all)",
    )
    parser.add_argument(
        "--starter-recordings",
        type=int,
        default=DEFAULT_STARTER_RECORDINGS,
        help=f"Target number of recordings in starter mode (default: {DEFAULT_STARTER_RECORDINGS})",
    )
    parser.add_argument(
        "--max-bytes",
        type=int,
        default=DEFAULT_STARTER_MAX_BYTES,
        help="Maximum total bytes in starter mode (default: 4.2 GiB)",
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=Path("src/data"),
        help="Catalog data directory (default: src/data)",
    )
    parser.add_argument(
        "--manifest-out",
        type=Path,
        default=Path("src/data/media-manifest.json"),
        help="Output path for synced media manifest JSON",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=6,
        help="Concurrent transfer workers (default: 6)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print sync plan without copying objects or writing manifest",
    )
    args = parser.parse_args()

    plan = collect_plan(args.data_dir, args.mode, args.starter_recordings, args.max_bytes)
    existing = {} if args.dry_run else list_gcs_existing(args.gcs_bucket)

    to_copy = []
    skipped = 0
    for item in plan:
        rel = item["relPath"]
        exp = item["expectedBytes"]
        if rel in existing and (exp is None or existing[rel] == exp):
            skipped += 1
        else:
            to_copy.append(item)

    est_bytes = sum(int(i["expectedBytes"] or 0) for i in plan)
    print(
        f"Mode={args.mode}: {len(plan)} planned objects "
        f"(~{est_bytes / 1024**3:.3f} GiB), "
        f"{skipped} already synced, {len(to_copy)} to copy."
    )

    if args.dry_run:
        for i in plan[:10]:
            print(f"  [dry-run] {i['relPath']} ({i['contentType']})")
        if len(plan) > 10:
            print(f"  ... and {len(plan) - 10} more")
        return 0

    synced_sizes: dict[str, int] = dict(existing)
    lock = threading.Lock()
    done_count = 0
    with tempfile.TemporaryDirectory(prefix="gs-media-sync-") as td:
        tmp_dir = Path(td)

        def worker(item: dict[str, Any]) -> tuple[str, int]:
            nonlocal done_count
            rel = item["relPath"]
            # Use unique local filename per worker to avoid basename collisions
            sub_dir = tmp_dir / str(abs(hash(rel)))
            sub_dir.mkdir(parents=True, exist_ok=True)
            size = sync_object(
                item,
                args.aws_bucket,
                args.aws_profile,
                args.aws_region,
                args.gcs_bucket,
                sub_dir,
            )
            with lock:
                done_count += 1
                print(
                    f"[{done_count}/{len(to_copy)}] Synced {rel} ({size / 1024**2:.2f} MiB, {item['contentType']})",
                    flush=True,
                )
            return rel, size

        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            futures = [pool.submit(worker, item) for item in to_copy]
            for fut in concurrent.futures.as_completed(futures):
                rel, size = fut.result()
                synced_sizes[rel] = size

    # Refresh authoritative GCS listing so manifest reflects exact bucket state
    final_objects = list_gcs_existing(args.gcs_bucket)
    synced_paths = sorted(final_objects.keys())
    total_synced_bytes = sum(final_objects.values())

    manifest = {
        "mode": args.mode,
        "region": "us-west1",
        "synced": len(synced_paths) > 0,
        "objectCount": len(synced_paths),
        "totalBytes": total_synced_bytes,
        "totalGiB": round(total_synced_bytes / (1024**3), 3),
        "generatedAtUtc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "paths": synced_paths,
        "countsByPrefix": {
            "audio": sum(1 for p in synced_paths if p.startswith("audio/")),
            "books": sum(1 for p in synced_paths if p.startswith("books/")),
            "images": sum(1 for p in synced_paths if p.startswith("images/")),
        },
    }
    args.manifest_out.parent.mkdir(parents=True, exist_ok=True)
    args.manifest_out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"Sync complete: {manifest['objectCount']} objects "
        f"({manifest['totalGiB']} GiB / {total_synced_bytes:,} bytes) "
        f"-> manifest written to {args.manifest_out}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
