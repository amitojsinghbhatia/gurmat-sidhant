#!/usr/bin/env python3
"""Read-only catalog exporter for Gurmat Sidhant v2.

Exports Author, KirtanCategory, Kirtan, and Book records from legacy AWS DynamoDB
(or pre-dumped AWS CLI JSON files) plus static chapter metadata and v1->v2 URL
redirect mappings into clean, typed JSON files under `src/data/`.

STRICTLY READ-ONLY: never writes to AWS, DynamoDB, or S3.
NEVER emits AWS account IDs, ARNs, Cognito PII, or secrets.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

# Known legacy data anomalies in DynamoDB audio_key vs S3 public/audio/ keys
AUDIO_KEY_FIXUPS: dict[str, str] = {
    "AHIB-MERA-MEHARBAAN-KA08.mp3": "SAHIB-MERA-MEHARBAAN-KA08.mp3",
}

# Deterministic category merges (v1 split Dr. Kartar Singh Ji's Sifat Te Ardas into A-M and N-W)
CATEGORY_MERGE_MAP: dict[str, str] = {
    "e657c515-fdd5-48ba-b965-5673309758b5": "cc5a663c-7b45-4d52-954a-d994f0cc490b",
}
CATEGORY_OVERRIDES: dict[str, dict[str, Any]] = {
    "cc5a663c-7b45-4d52-954a-d994f0cc490b": {
        "slug": "sifat-te-ardas-dr-kartar-singh-ji",
        "name": "Sifat Te Ardas",
        "namePa": "ਸਿਫ਼ਤਿ ਤੇ ਅਰਦਾਸ",
        "nameHi": "सिफ़ति ते अरदास",
        "nameRoman": "Sifat Te Ardas",
        "order": 1,
    },
}

# Static chapter definitions extracted from v1 src/app/content/content.types.ts
V1_CHAPTERS: list[dict[str, Any]] = [
    {
        "slug": "intro",
        "legacyPath": "intro/intro",
        "bookSlug": None,
        "order": 0,
        "titlePa": "Introduction",
        "titleHi": "Introduction",
        "titleEn": "Introduction",
    },
    {"slug": "gdms/ch01", "legacyPath": "gdms/ch01", "bookSlug": "gurmat-de-moolik-sidhant", "order": 1, "titlePa": "ਜੀਵਨ ਮਨੋਰਥ", "titleHi": "जीवन उद्धेश्य", "titleEn": "Chapter 1: Purpose of Life"},
    {"slug": "gdms/ch02", "legacyPath": "gdms/ch02", "bookSlug": "gurmat-de-moolik-sidhant", "order": 2, "titlePa": "ਨਾਮ ਕੀ ਹੈ ?", "titleHi": "नाम क्या है ?", "titleEn": "Chapter 2: What is Naam?"},
    {"slug": "gdms/ch03", "legacyPath": "gdms/ch03", "bookSlug": "gurmat-de-moolik-sidhant", "order": 3, "titlePa": "ਹਉਮੈ ਕੀ ਹੈ ?", "titleHi": "अहं (हउमै) क्या है ?", "titleEn": "Chapter 3: What is Haumai?"},
    {"slug": "gdms/ch04", "legacyPath": "gdms/ch04", "bookSlug": "gurmat-de-moolik-sidhant", "order": 4, "titlePa": "ਨਾਮ-ਰਸ", "titleHi": "नाम-रस", "titleEn": "Chapter 4: Naam-Ras"},
    {"slug": "gdms/ch05", "legacyPath": "gdms/ch05", "bookSlug": "gurmat-de-moolik-sidhant", "order": 5, "titlePa": "ਨਾਮ ਅਭਿਆਸ ਕਮਾਈ ਦੀ ਗੁਰਮਤਿ ਵਿਧੀ", "titleHi": "नाम अभ्यास कमाई की गुरमत विधी", "titleEn": "Chapter 5: Gurmat Method of Naam Practice"},
    {"slug": "gdms/ch06", "legacyPath": "gdms/ch06", "bookSlug": "gurmat-de-moolik-sidhant", "order": 6, "titlePa": "ਸਿਮਰਨ ਵੇਲੇ ਧਿਆਨ ਕਿਸ ਉਤੇ ਜੋੜਨਾ ਚਾਹੀਦਾ ਹੈ ?", "titleHi": "सुमिरन के समय ध्यान किस पर लगाना चाहिए ?", "titleEn": "Chapter 6: Focus During Simran"},
    {"slug": "gdms/ch07", "legacyPath": "gdms/ch07", "bookSlug": "gurmat-de-moolik-sidhant", "order": 7, "titlePa": "ਗੁਰਬਾਣੀ ਗੁਰੂ ਕਿਵੇਂ ਹੈ ?", "titleHi": "गुरबाणी गुरू कैसे है ?", "titleEn": "Chapter 7: How is Gurbani the Guru?"},
    {"slug": "gdms/ch08", "legacyPath": "gdms/ch08", "bookSlug": "gurmat-de-moolik-sidhant", "order": 8, "titlePa": "ਸਤਿਗੁਰੂ-ਨਿਸ਼ਾਨੀਆਂ ਤੇ ਮਿਲਾਪ ਦਾ ਲਾਭ", "titleHi": "सतगुरू - निशानियाँ और मिलाप का लाभ", "titleEn": "Chapter 8: Signs of the True Guru"},
    {"slug": "gdms/ch09", "legacyPath": "gdms/ch09", "bookSlug": "gurmat-de-moolik-sidhant", "order": 9, "titlePa": "ਨਾਮ ਬਿਨਾ ਫੋਕਟ ਸਭ ਕਰਮਾ", "titleHi": "नाम बिना फोकट सब कर्मा", "titleEn": "Chapter 9: Rituals Without Naam"},
    {"slug": "gdms/ch10", "legacyPath": "gdms/ch10", "bookSlug": "gurmat-de-moolik-sidhant", "order": 10, "titlePa": "ਅਣਡਿੱਠ ਦੁਨੀਆਂ", "titleHi": "अदृश्य दुनिया", "titleEn": "Chapter 10: The Unseen World"},
    {"slug": "gdms/ch11", "legacyPath": "gdms/ch11", "bookSlug": "gurmat-de-moolik-sidhant", "order": 11, "titlePa": "ਹੁਕਮ ਰਜ਼ਾਈ ਕੀ ਹੈ ?", "titleHi": "हुक्म रज़ाई क्या है ?", "titleEn": "Chapter 11: What is Hukam Razai?"},
    {"slug": "gdms/ch12", "legacyPath": "gdms/ch12", "bookSlug": "gurmat-de-moolik-sidhant", "order": 12, "titlePa": "ਤੀਰਥ ਇਸ਼ਨਾਨ ਨਿਸ਼ਫਲ ਹਨ", "titleHi": "तीर्थ स्नान निष्फल हैं", "titleEn": "Chapter 12: Pilgrimage Bathing"},
    {"slug": "gdms/ch13", "legacyPath": "gdms/ch13", "bookSlug": "gurmat-de-moolik-sidhant", "order": 13, "titlePa": "ਅੰਮ੍ਰਿਤਸਰ ਕੀ ਹੈ ਤੇ ਕਿੱਥੇ ਹੈ ?", "titleHi": "अमृतसर क्या है और कहाँ है ?", "titleEn": "Chapter 13: What and Where is Amritsar?"},
    {"slug": "gdms/ch14", "legacyPath": "gdms/ch14", "bookSlug": "gurmat-de-moolik-sidhant", "order": 14, "titlePa": "ਇਹ ਮਨੂਆ ਕਿਉਂ ਕਰ ਵਸਿ ਆਵੈ ?", "titleHi": "इहु मनूआ किउं करि वसि आवै", "titleEn": "Chapter 14: How to Control the Mind"},
    {"slug": "gdms/ch15", "legacyPath": "gdms/ch15", "bookSlug": "gurmat-de-moolik-sidhant", "order": 15, "titlePa": "ਮਨ ਤੋਂ ਹਉਮੈ (ਮਾਇਆ) ਦਾ ਧੋਖਾ ਦੂਰ ਕਿਵੇਂ ਹੁੰਦਾ ਹੈ ?", "titleHi": "मन से हउमै (माया) का धोखा कैसे दूर होता है ?", "titleEn": "Chapter 15: Removing the Illusion of Haumai"},
    {"slug": "gdms/ch16", "legacyPath": "gdms/ch16", "bookSlug": "gurmat-de-moolik-sidhant", "order": 16, "titlePa": "ਬਾਰੰਬਾਰ ਨਾਮ ਬਾਣੀ ਦਾ ਅਭਿਆਸ ਕਿਉਂ ਜ਼ਰੂਰੀ ਹੈ ?", "titleHi": "बार बार नाम बाणी का अभ्यास क्यों ज़रूरी है ?", "titleEn": "Chapter 16: Why Repeated Practice is Essential"},
    {"slug": "gdms/ch17", "legacyPath": "gdms/ch17", "bookSlug": "gurmat-de-moolik-sidhant", "order": 17, "titlePa": "ਕਈ ਇਹ ਸਿੱਖੀ ਹੈ ?", "titleHi": "क्या यह सिखी है ?", "titleEn": "Chapter 17: Is This Sikhi?"},
    {"slug": "gdms/ch18", "legacyPath": "gdms/ch18", "bookSlug": "gurmat-de-moolik-sidhant", "order": 18, "titlePa": "ਕੀ ਬਿਨਾ ਸੋਚੇ ਸਮਝੇ ਸਿਮਰਨ ਤੇ ਪਾਠ ਲਾਭਦਾਇਕ ਹਨ ?", "titleHi": "क्या बिना सोचे समझे सुमिरन और पाठ लाभदायक हैं ?", "titleEn": "Chapter 18: Mindless Recitation vs Contemplation"},
]

LANGUAGE_LABEL_TO_CODE: dict[str, str] = {
    "punjabi": "pa",
    "hindi": "hi",
    "english": "en",
    "punjabi & english": "pa",
}


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return re.sub(r"-{2,}", "-", slug)


def unmarshal_ddb(item: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key, val in item.items():
        if not isinstance(val, dict):
            out[key] = val
        elif "S" in val:
            out[key] = val["S"]
        elif "N" in val:
            s = val["N"]
            out[key] = int(s) if re.fullmatch(r"-?\d+", s) else float(s)
        elif "BOOL" in val:
            out[key] = val["BOOL"]
        elif "NULL" in val:
            out[key] = None
        else:
            out[key] = val
    return out


def run_aws_json(args: list[str], profile: str, region: str) -> dict[str, Any]:
    cmd = ["aws", *args, "--profile", profile, "--region", region, "--output", "json"]
    res = subprocess.run(cmd, check=True, capture_output=True, text=True)
    return json.loads(res.stdout)


def load_table(
    entity: str,
    table_suffix: str,
    from_dir: Path | None,
    profile: str,
    region: str,
) -> list[dict[str, Any]]:
    table_name = f"{entity}-{table_suffix}"
    if from_dir is not None:
        raw = json.loads((from_dir / f"ddb-scan-{table_name}.json").read_text(encoding="utf-8"))
        items = raw.get("Items", [])
    else:
        items = []
        next_token: str | None = None
        while True:
            args = ["dynamodb", "scan", "--table-name", table_name]
            if next_token:
                args.extend(["--starting-token", next_token])
            page = run_aws_json(args, profile, region)
            items.extend(page.get("Items", []))
            next_token = page.get("NextToken")
            if not next_token:
                break
    return [unmarshal_ddb(x) for x in items if not x.get("_deleted", {}).get("BOOL")]


def load_s3_sizes(bucket: str, from_dir: Path | None, profile: str, region: str) -> dict[str, int]:
    if from_dir is not None:
        raw = json.loads((from_dir / "s3-prod-objects.json").read_text(encoding="utf-8"))
        contents = raw.get("Contents", [])
    else:
        contents = []
        token: str | None = None
        while True:
            args = ["s3api", "list-objects-v2", "--bucket", bucket]
            if token:
                args.extend(["--continuation-token", token])
            page = run_aws_json(args, profile, region)
            contents.extend(page.get("Contents", []))
            token = page.get("NextContinuationToken")
            if not token:
                break
    return {obj["Key"]: int(obj["Size"]) for obj in contents}


def build_legacy_redirects() -> dict[str, Any]:
    home_path_map: dict[str, str] = {
        "": "books/intro",
        "intro": "books/intro",
        "intro/intro": "books/intro",
    }
    explicit_examples: list[dict[str, str]] = [
        {"from": "/", "to": "/pa/", "note": "Root defaults to Punjabi"},
        {"from": "/home", "to": "/pa/books/intro", "note": "Default home without query params"},
        {"from": "/home?l=pb", "to": "/pa/books/intro", "note": "Default home (Punjabi)"},
        {"from": "/home?l=hn", "to": "/hi/books/intro", "note": "Default home (Hindi)"},
        {"from": "/home?p=intro/intro&l=pb", "to": "/pa/books/intro", "note": "Introduction (Punjabi)"},
        {"from": "/home?p=intro/intro&l=hn", "to": "/hi/books/intro", "note": "Introduction (Hindi)"},
    ]

    for ch in V1_CHAPTERS:
        if ch["legacyPath"] == "intro/intro":
            continue
        home_path_map[ch["legacyPath"]] = f"books/{ch['slug']}"
        explicit_examples.append(
            {
                "from": f"/home?p={ch['legacyPath']}&l=pb",
                "to": f"/pa/books/{ch['slug']}",
                "note": f"{ch['titleEn']} (Punjabi)",
            }
        )
        explicit_examples.append(
            {
                "from": f"/home?p={ch['legacyPath']}&l=hn",
                "to": f"/hi/books/{ch['slug']}",
                "note": f"{ch['titleEn']} (Hindi)",
            }
        )

    explicit_examples.extend(
        [
            {"from": "/kirtan", "to": "/pa/kirtan", "note": "Kirtan archive default (Punjabi)"},
            {"from": "/kirtan?l=pb", "to": "/pa/kirtan", "note": "Kirtan archive (Punjabi)"},
            {"from": "/kirtan?l=hn", "to": "/hi/kirtan", "note": "Kirtan archive (Hindi)"},
            {"from": "/books", "to": "/pa/books", "note": "Books library default (Punjabi)"},
            {"from": "/books?l=pb", "to": "/pa/books", "note": "Books library (Punjabi)"},
            {"from": "/books?l=hn", "to": "/hi/books", "note": "Books library (Hindi)"},
            {"from": "/admin", "to": "/pa/", "note": "Legacy v1 admin route removed in static v2"},
            {"from": "/admin/kirtan", "to": "/pa/", "note": "Legacy v1 admin kirtan form removed in static v2"},
        ]
    )

    return {
        "defaultLang": "pa",
        "langMap": {
            "pb": "pa",
            "pa": "pa",
            "hn": "hi",
            "hi": "hi",
            "en": "en",
        },
        "homePathMap": home_path_map,
        "routeMap": {
            "/": "/{lang}/",
            "/home": "/{lang}/books/intro",
            "/kirtan": "/{lang}/kirtan",
            "/books": "/{lang}/books",
            "/admin": "/{lang}/",
            "/admin/kirtan": "/{lang}/",
        },
        "explicitExamples": explicit_examples,
    }


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Export Gurmat Sidhant v1 catalog to src/data/*.json")
    parser.add_argument("--profile", default=os.environ.get("AWS_PROFILE", "kirtan-readonly"), help="AWS CLI profile (read-only)")
    parser.add_argument("--region", default=os.environ.get("AWS_REGION", "ap-south-1"), help="AWS region")
    parser.add_argument("--table-suffix", default=os.environ.get("AWS_DDB_TABLE_SUFFIX"), required=not os.environ.get("AWS_DDB_TABLE_SUFFIX"), help="Amplify DynamoDB table suffix (or set AWS_DDB_TABLE_SUFFIX)")
    parser.add_argument("--bucket", default=os.environ.get("AWS_MEDIA_BUCKET"), required=not os.environ.get("AWS_MEDIA_BUCKET"), help="Legacy S3 media bucket (or set AWS_MEDIA_BUCKET)")
    parser.add_argument("--from-dir", type=Path, default=None, help="Optional directory containing pre-dumped AWS JSON files")
    parser.add_argument("--out-dir", type=Path, default=Path("src/data"), help="Output directory for JSON files")
    args = parser.parse_args()

    raw_authors = load_table("Author", args.table_suffix, args.from_dir, args.profile, args.region)
    raw_categories = load_table("KirtanCategory", args.table_suffix, args.from_dir, args.profile, args.region)
    raw_books = load_table("Book", args.table_suffix, args.from_dir, args.profile, args.region)
    raw_kirtans = load_table("Kirtan", args.table_suffix, args.from_dir, args.profile, args.region)
    s3_sizes = load_s3_sizes(args.bucket, args.from_dir, args.profile, args.region)

    authors = []
    for a in sorted(raw_authors, key=lambda x: (x.get("order", 999), x.get("name", ""))):
        img_key = (a.get("img_key") or "").strip()
        authors.append(
            {
                "id": a["id"],
                "slug": slugify(a["name"]),
                "name": a["name"].strip(),
                "brief": (a.get("brief") or "").strip(),
                "about": (a.get("about") or "").strip(),
                "order": int(a.get("order", 0)),
                "imagePath": f"images/{img_key}" if img_key else None,
                "visibility": "public",
            }
        )

    # Apply deterministic category merges (e.g. Dr. Kartar Singh Ji Sifat Te Ardas A-M + N-W -> single collection)
    merged_raw_categories = [c for c in raw_categories if c["id"] not in CATEGORY_MERGE_MAP]
    cat_by_id = {c["id"]: c for c in merged_raw_categories}
    cat_counts: dict[str, int] = {}
    for k in raw_kirtans:
        raw_cid = k.get("kirtanKirtanCategoryId")
        cid = CATEGORY_MERGE_MAP.get(raw_cid, raw_cid)
        if cid in cat_by_id:
            cat_counts[cid] = cat_counts.get(cid, 0) + 1

    categories = []
    for c in sorted(merged_raw_categories, key=lambda x: (x.get("order", 999), x.get("name", ""))):
        name = c["name"].strip()
        entry: dict[str, Any] = {
            "id": c["id"],
            "slug": slugify(name),
            "name": name,
            "authorId": c["authorID"],
            "order": int(c.get("order", 0)),
            "recordingCount": cat_counts.get(c["id"], 0),
            "visibility": "public",
        }
        if c["id"] in CATEGORY_OVERRIDES:
            entry.update(CATEGORY_OVERRIDES[c["id"]])
        categories.append(entry)

    cat_order = {c["id"]: c["order"] for c in categories}
    recordings = []
    missing_audio = 0
    for k in raw_kirtans:
        raw_audio_key = (k.get("audio_key") or "").strip()
        fixed_audio_key = AUDIO_KEY_FIXUPS.get(raw_audio_key, raw_audio_key)
        s3_full_key = f"public/audio/{fixed_audio_key}"
        audio_size = s3_sizes.get(s3_full_key)
        if audio_size is None:
            missing_audio += 1
        raw_cid = k.get("kirtanKirtanCategoryId")
        cid = CATEGORY_MERGE_MAP.get(raw_cid, raw_cid)
        valid_cid = cid if cid in cat_by_id else None
        author_id = k.get("kirtanAuthorId") or (cat_by_id[valid_cid]["authorID"] if valid_cid else None)
        yt = (k.get("youtube_link") or "").strip() or None
        recordings.append(
            {
                "id": k["id"],
                "code": (k.get("code") or "").strip(),
                "title": (k.get("title") or "").strip(),
                "gurmukhiTitle": (k.get("gurmukhi_title") or "").strip() or None,
                "description": (k.get("description") or "").strip() or None,
                "authorId": author_id,
                "categoryId": valid_cid,
                "durationSeconds": int(k["seconds"]) if k.get("seconds") is not None else None,
                "audioPath": f"audio/{fixed_audio_key}" if fixed_audio_key else None,
                "audioSizeBytes": audio_size,
                "youtubeId": yt,
                "visibility": "public",
            }
        )
    recordings.sort(key=lambda r: (cat_order.get(r["categoryId"] or "", 9999), r["title"].lower(), r["code"]))

    web_edition_by_key = {
        "Gurmat-De-Moolik-Sidhant": "/pa/books/gdms/ch01",
        "Gurmat-De-Moolik-Sidhant-Hindi": "/hi/books/gdms/ch01",
    }
    books = []
    for b in sorted(raw_books, key=lambda x: (x.get("order", 999), x.get("title", ""))):
        key = b["key"].strip()
        lang_label = (b.get("language") or "Punjabi").strip()
        lang_code = LANGUAGE_LABEL_TO_CODE.get(lang_label.lower(), "pa")
        pdf_s3_key = f"public/books/{key}.pdf"
        books.append(
            {
                "id": b["id"],
                "slug": slugify(key),
                "key": key,
                "title": b["title"].strip(),
                "language": lang_code,
                "languageLabel": lang_label,
                "authorId": b["authorID"],
                "order": int(b.get("order", 0)),
                "pdfPath": f"books/{key}.pdf",
                "pdfSizeBytes": s3_sizes.get(pdf_s3_key),
                "coverImagePath": f"images/{key}.png",
                "hasWebEdition": key in web_edition_by_key,
                "webEditionPath": web_edition_by_key.get(key),
                "visibility": "public",
            }
        )

    chapters = [{**ch, "visibility": "public"} for ch in V1_CHAPTERS]
    redirects = build_legacy_redirects()

    write_json(args.out_dir / "authors.json", authors)
    write_json(args.out_dir / "categories.json", categories)
    write_json(args.out_dir / "recordings.json", recordings)
    write_json(args.out_dir / "books.json", books)
    write_json(args.out_dir / "chapters.json", chapters)
    write_json(args.out_dir / "legacy-redirects.json", redirects)

    print(
        f"Exported to {args.out_dir}: "
        f"{len(authors)} authors, {len(categories)} categories, "
        f"{len(recordings)} recordings (missing S3 audio: {missing_audio}), "
        f"{len(books)} books, {len(chapters)} chapters, "
        f"{len(redirects['explicitExamples'])} explicit legacy redirects."
    )
    return 0 if missing_audio == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
