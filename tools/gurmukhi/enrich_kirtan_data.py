#!/usr/bin/env python3
"""Deterministically enrich `authors.json`, `categories.json`, and `recordings.json`.

Adds:
- `recordings.json`: `titleHi` (Devanagari from `gurmukhiTitle`) and `titleRoman`
  (clean Roman title with code/index prefixes removed), plus fills any missing
  `gurmukhiTitle` and flags it in `tools/gurmukhi/review-needed.json`.
- `categories.json`: removes duplicated `- <Author>` suffixes from `name`, and adds
  `namePa`, `nameHi`, and `nameRoman` (flagged in `review-needed.json`).
- `authors.json`: adds `namePa`, `nameHi`, and `nameRoman` (flagged in `review-needed.json`).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from tools.gurmukhi.transliterate import (
    clean_roman_title,
    gurmukhi_to_devanagari,
    strip_category_author_suffix,
)

# Native Gurmukhi & Hindi names for v1 authors (no Gurmukhi field existed in v1 DynamoDB;
# attested in `intro` prose and flagged in `review-needed.json` for human confirmation).
AUTHOR_NATIVE_NAMES: dict[str, tuple[str, str]] = {
    "dr-kartar-singh-ji": ("ਡਾ. ਕਰਤਾਰ ਸਿੰਘ ਜੀ", "डॉ. करतार सिंह जी"),
    "s-baljeet-singh-ji": ("ਸ. ਬਲਜੀਤ ਸਿੰਘ ਜੀ", "स. बलजीत सिंह जी"),
}

# Native Gurmukhi names keyed by cleaned Roman category title (no Gurmukhi field existed
# in v1 DynamoDB; `nameHi` is generated via `gurmukhi_to_devanagari`, and all entries are
# flagged in `review-needed.json`).
CATEGORY_GURMUKHI_BY_ROMAN: dict[str, str] = {
    "Sifat Te Ardas (A to M)": "ਸਿਫ਼ਤਿ ਤੇ ਅਰਦਾਸ (A–M)",
    "Sifat Te Ardas (N to W)": "ਸਿਫ਼ਤਿ ਤੇ ਅਰਦਾਸ (N–W)",
    "Sifat Te Ardas": "ਸਿਫ਼ਤਿ ਤੇ ਅਰਦਾਸ",
    "Satgur Bachan Kamavane": "ਸਤਿਗੁਰ ਬਚਨ ਕਮਾਵਣੇ",
    "Gurmat Vichar": "ਗੁਰਮਤਿ ਵਿਚਾਰ",
    "Arth Sukhmani Sahib": "ਅਰਥ ਸੁਖਮਨੀ ਸਾਹਿਬ",
}

# Fallback Gurmukhi transliterations for recordings whose v1 `gurmukhiTitle` was empty
MISSING_RECORDING_GURMUKHI_BY_ID: dict[str, str] = {
    "300b5627-5ef1-4a2f-a49f-f25a704a69ca": "ਅਲਖ ਅਪਾਰ ਅਗਮ ਅਗੋਚਰ",
}


def enrich_kirtan_catalog(
    *,
    data_dir: Path,
    review_out_path: Path,
) -> dict[str, int]:
    authors_path = data_dir / "authors.json"
    categories_path = data_dir / "categories.json"
    recordings_path = data_dir / "recordings.json"

    authors: list[dict[str, object]] = json.loads(authors_path.read_text(encoding="utf-8"))
    categories: list[dict[str, object]] = json.loads(categories_path.read_text(encoding="utf-8"))
    recordings: list[dict[str, object]] = json.loads(recordings_path.read_text(encoding="utf-8"))

    review_items: list[dict[str, object]] = []

    # 1. Enrich authors
    for author in authors:
        slug = str(author.get("slug", ""))
        raw_name = str(author.get("nameRoman") or author.get("name") or "").strip()
        name_roman = re.sub(r"\s{2,}", " ", raw_name)
        if slug in AUTHOR_NATIVE_NAMES:
            name_pa, name_hi = AUTHOR_NATIVE_NAMES[slug]
        else:
            name_pa = name_roman
            name_hi = name_roman
        author["name"] = name_roman
        author["namePa"] = name_pa
        author["nameHi"] = name_hi
        author["nameRoman"] = name_roman
        review_items.append({
            "entityType": "author",
            "id": author.get("id"),
            "slug": slug,
            "sourceRoman": name_roman,
            "namePa": name_pa,
            "nameHi": name_hi,
            "reason": "No Gurmukhi author name field in v1 catalog; derived from v1 intro prose.",
        })

    # 2. Enrich categories & strip duplicated `- <Author>` suffixes
    for cat in categories:
        slug = str(cat.get("slug", ""))
        orig_name = str(cat.get("name", "")).strip()
        clean_name = strip_category_author_suffix(orig_name)
        name_pa = CATEGORY_GURMUKHI_BY_ROMAN.get(clean_name)
        if not name_pa:
            raise ValueError(f"Unmapped category name {clean_name!r} (slug={slug!r})")
        name_hi = gurmukhi_to_devanagari(name_pa)
        cat["name"] = clean_name
        cat["namePa"] = name_pa
        cat["nameHi"] = name_hi
        cat["nameRoman"] = clean_name
        review_items.append({
            "entityType": "category",
            "id": cat.get("id"),
            "slug": slug,
            "sourceRoman": orig_name,
            "nameRoman": clean_name,
            "namePa": name_pa,
            "nameHi": name_hi,
            "reason": "No Gurmukhi category name field in v1 catalog; transliterated from Roman category title.",
        })

    # 3. Enrich recordings (`titleHi`, `titleRoman`, and missing `gurmukhiTitle`)
    for rec in recordings:
        rec_id = str(rec.get("id", ""))
        code = str(rec.get("code") or "")
        raw_title = str(rec.get("title") or "").strip()
        gur_title = str(rec.get("gurmukhiTitle") or "").strip()

        if not gur_title or rec_id in MISSING_RECORDING_GURMUKHI_BY_ID:
            fallback_pa = MISSING_RECORDING_GURMUKHI_BY_ID.get(rec_id)
            if not fallback_pa:
                raise ValueError(f"Recording {rec_id} ({raw_title!r}) is missing gurmukhiTitle")
            gur_title = fallback_pa
            review_items.append({
                "entityType": "recording",
                "id": rec_id,
                "code": code,
                "sourceRoman": raw_title,
                "gurmukhiTitle": gur_title,
                "titleHi": gurmukhi_to_devanagari(gur_title),
                "reason": "Empty gurmukhiTitle in v1 catalog; transliterated from Roman Gurbani title.",
            })

        gur_clean = re.sub(r"[ \t]{2,}", " ", gur_title).strip()
        rec["gurmukhiTitle"] = gur_clean
        rec["titleHi"] = gurmukhi_to_devanagari(gur_clean)
        rec["titleRoman"] = clean_roman_title(raw_title, code=code)

    authors_path.write_text(
        json.dumps(authors, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    categories_path.write_text(
        json.dumps(categories, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    recordings_path.write_text(
        json.dumps(recordings, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    review_payload = {
        "description": (
            "Items whose Gurmukhi/Devanagari names were synthesized or transliterated "
            "because no native Gurmukhi source field existed in the v1 DynamoDB catalog."
        ),
        "count": len(review_items),
        "items": review_items,
    }
    review_out_path.parent.mkdir(parents=True, exist_ok=True)
    review_out_path.write_text(
        json.dumps(review_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    return {
        "authors": len(authors),
        "categories": len(categories),
        "recordings": len(recordings),
        "review_items": len(review_items),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Enrich Kirtan catalog JSON files with Devanagari, Gurmukhi, and clean Roman titles."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=Path("src/data"),
        help="Path to `src/data` directory (default: src/data).",
    )
    parser.add_argument(
        "--review-out",
        type=Path,
        default=Path("tools/gurmukhi/review-needed.json"),
        help="Output path for `review-needed.json`.",
    )
    args = parser.parse_args(argv)
    stats = enrich_kirtan_catalog(data_dir=args.data_dir, review_out_path=args.review_out)
    print(
        f"Enriched {stats['authors']} authors, {stats['categories']} categories, "
        f"{stats['recordings']} recordings ({stats['review_items']} flagged in {args.review_out})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
