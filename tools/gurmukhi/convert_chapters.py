#!/usr/bin/env python3
"""Convert legacy v1 Punjabi & Hindi HTML chapters to clean Unicode Markdown + Proofreading JSON.

Usage:
  python3 -m tools.gurmukhi.convert_chapters \
    --v1-root /path/to/kirtan-app/src \
    --out-content src/content
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from tools.gurmukhi.converters import _normalize_cluster_and_reorder
from tools.gurmukhi.html_pipeline import (
    ProofreadBlockData,
    clean_hindi_html_chapter,
    convert_punjabi_html_chapter,
)
from tools.gurmukhi.verify import verify_gurmukhi_text

# Canonical metadata aligned with `src/data/chapters.json` and `src/lib/content.ts`
CHAPTER_CATALOG: list[dict[str, object]] = [
    {"slug": "intro", "legacyPath": "intro/intro", "order": 0, "titlePa": "ਭੂਮਿਕਾ (Introduction)", "titleHi": "भूमिका (Introduction)"},
    {"slug": "gdms/ch01", "legacyPath": "gdms/ch01", "order": 1, "titlePa": "ਜੀਵਨ ਮਨੋਰਥ", "titleHi": "जीवन उद्धेश्य"},
    {"slug": "gdms/ch02", "legacyPath": "gdms/ch02", "order": 2, "titlePa": "ਨਾਮ ਕੀ ਹੈ ?", "titleHi": "नाम क्या है ?"},
    {"slug": "gdms/ch03", "legacyPath": "gdms/ch03", "order": 3, "titlePa": "ਹਉਮੈ ਕੀ ਹੈ ?", "titleHi": "अहं (हउमै) क्या है ?"},
    {"slug": "gdms/ch04", "legacyPath": "gdms/ch04", "order": 4, "titlePa": "ਨਾਮ-ਰਸ", "titleHi": "नाम-रस"},
    {"slug": "gdms/ch05", "legacyPath": "gdms/ch05", "order": 5, "titlePa": "ਨਾਮ ਅਭਿਆਸ ਕਮਾਈ ਦੀ ਗੁਰਮਤਿ ਵਿਧੀ", "titleHi": "नाम अभ्यास कमाई की गुरमत विधी"},
    {"slug": "gdms/ch06", "legacyPath": "gdms/ch06", "order": 6, "titlePa": "ਸਿਮਰਨ ਵੇਲੇ ਧਿਆਨ ਕਿਸ ਉਤੇ ਜੋੜਨਾ ਚਾਹੀਦਾ ਹੈ ?", "titleHi": "सुमिरन के समय ध्यान किस पर लगाना चाहिए ?"},
    {"slug": "gdms/ch07", "legacyPath": "gdms/ch07", "order": 7, "titlePa": "ਗੁਰਬਾਣੀ ਗੁਰੂ ਕਿਵੇਂ ਹੈ ?", "titleHi": "गुरबाणी गुरू कैसे है ?"},
    {"slug": "gdms/ch08", "legacyPath": "gdms/ch08", "order": 8, "titlePa": "ਸਤਿਗੁਰੂ-ਨਿਸ਼ਾਨੀਆਂ ਤੇ ਮਿਲਾਪ ਦਾ ਲਾਭ", "titleHi": "सतगुरू - निशानियाँ और मिलाप का लाभ"},
    {"slug": "gdms/ch09", "legacyPath": "gdms/ch09", "order": 9, "titlePa": "ਨਾਮ ਬਿਨਾ ਫੋਕਟ ਸਭ ਕਰਮਾ", "titleHi": "नाम बिना फोकट सब कर्मा"},
    {"slug": "gdms/ch10", "legacyPath": "gdms/ch10", "order": 10, "titlePa": "ਅਣਡਿੱਠ ਦੁਨੀਆਂ", "titleHi": "अदृश्य दुनिया"},
    {"slug": "gdms/ch11", "legacyPath": "gdms/ch11", "order": 11, "titlePa": "ਹੁਕਮ ਰਜ਼ਾਈ ਕੀ ਹੈ ?", "titleHi": "हुक्म रज़ाई क्या है ?"},
    {"slug": "gdms/ch12", "legacyPath": "gdms/ch12", "order": 12, "titlePa": "ਤੀਰਥ ਇਸ਼ਨਾਨ ਨਿਸ਼ਫਲ ਹਨ", "titleHi": "तीर्थ स्नान निष्फल हैं"},
    {"slug": "gdms/ch13", "legacyPath": "gdms/ch13", "order": 13, "titlePa": "ਅੰਮ੍ਰਿਤਸਰ ਕੀ ਹੈ ਤੇ ਕਿੱਥੇ ਹੈ ?", "titleHi": "अमृतसर क्या है और कहाँ है ?"},
    {"slug": "gdms/ch14", "legacyPath": "gdms/ch14", "order": 14, "titlePa": "ਇਹ ਮਨੂਆ ਕਿਉਂ ਕਰ ਵਸਿ ਆਵੈ ?", "titleHi": "इहु मनूआ किउं करि वसि आवै"},
    {"slug": "gdms/ch15", "legacyPath": "gdms/ch15", "order": 15, "titlePa": "ਮਨ ਤੋਂ ਹਉਮੈ (ਮਾਇਆ) ਦਾ ਧੋਖਾ ਦੂਰ ਕਿਵੇਂ ਹੁੰਦਾ ਹੈ ?", "titleHi": "मन से हउमै (माया) का धोखा कैसे दूर होता है ?"},
    {"slug": "gdms/ch16", "legacyPath": "gdms/ch16", "order": 16, "titlePa": "ਬਾਰੰਬਾਰ ਨਾਮ ਬਾਣੀ ਦਾ ਅਭਿਆਸ ਕਿਉਂ ਜ਼ਰੂਰੀ ਹੈ ?", "titleHi": "बार बार नाम बाणी का अभ्यास क्यों ज़रूरी है ?"},
    {"slug": "gdms/ch17", "legacyPath": "gdms/ch17", "order": 17, "titlePa": "ਕੀ ਇਹ ਸਿੱਖੀ ਹੈ ?", "titleHi": "क्या यह सिखी है ?"},
    {"slug": "gdms/ch18", "legacyPath": "gdms/ch18", "order": 18, "titlePa": "ਕੀ ਬਿਨਾ ਸੋਚੇ ਸਮਝੇ ਸਿਮਰਨ ਤੇ ਪਾਠ ਲਾਭਦਾਇਕ ਹਨ ?", "titleHi": "क्या बिना सोचे समझे सुमिरन और पाठ लाभदायक हैं ?"},
]

DEFAULT_PROOFREAD_SLUGS = ("intro", "gdms/ch01", "gdms/ch02", "gdms/ch03")


def _yaml_quote(val: str) -> str:
    escaped = val.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def format_frontmatter(fields: list[tuple[str, str | int]]) -> str:
    """Format single-line YAML frontmatter compatible with Astro & `src/lib/content.ts`."""
    lines = ["---"]
    for key, val in fields:
        if isinstance(val, int):
            lines.append(f"{key}: {val}")
        else:
            lines.append(f"{key}: {_yaml_quote(str(val))}")
    lines.append("---")
    return "\n".join(lines) + "\n\n"


def _extract_intro_from_home_html(home_html: str) -> tuple[list[tuple[str, str]], list[tuple[str, str]]]:
    """Extract Punjabi (`pb`) and Hindi (`hn`) intro paragraphs from `home.component.html`."""
    pb_match = re.search(
        r"""<mat-tab[^>]*lang=='pb'[^>]*>(.*?)</mat-tab>""",
        home_html,
        re.DOTALL,
    )
    hn_match = re.search(
        r"""<mat-tab[^>]*lang=='hn'[^>]*>(.*?)</mat-tab>""",
        home_html,
        re.DOTALL,
    )
    if not pb_match or not hn_match:
        raise ValueError("Could not locate pb/hn <mat-tab> sections in home.component.html")

    def parse_tab_paragraphs(tab_body: str) -> list[tuple[str, str]]:
        out: list[tuple[str, str]] = []
        for pm in re.finditer(r"<p[^>]*>(.*?)</p>", tab_body, re.DOTALL):
            raw_p = pm.group(0).strip()
            inner = pm.group(1)
            # Extract inline quote if present
            inner_clean = re.sub(
                r"<span\s+class=['\"]hinquote['\"]>\s*(.*?)\s*</span>",
                r"“\1”",
                inner,
                flags=re.DOTALL,
            )
            inner_clean = re.sub(r"<[^>]+>", "", inner_clean)
            raw_text = re.sub(r"\s+", " ", inner_clean).strip()
            if raw_text:
                out.append((raw_p, raw_text))
        return out

    return parse_tab_paragraphs(pb_match.group(1)), parse_tab_paragraphs(hn_match.group(1))


def _clean_intro_punctuation(text: str, *, is_punjabi: bool) -> str:
    """Clean ASCII pipe dandas and spacing in inline v1 intro paragraphs."""
    cleaned = text.replace("|", "।")
    cleaned = re.sub(r"\s+।", "।", cleaned)
    cleaned = re.sub(r"।(?=\S)", "। ", cleaned)
    cleaned = re.sub(r"\s+,", ",", cleaned)
    cleaned = re.sub(r"\(\s+", "(", cleaned)
    cleaned = re.sub(r"\s+\)", ")", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    if is_punjabi:
        cleaned = _normalize_cluster_and_reorder(cleaned)
    return cleaned


def build_intro_outputs(
    home_html: str,
) -> tuple[str, str, list[ProofreadBlockData]]:
    """Build (pa_markdown_body, hi_markdown_body, proofread_blocks) for `intro`."""
    pb_paras, hn_paras = _extract_intro_from_home_html(home_html)

    pa_lines: list[str] = ["# ਭੂਮਿਕਾ (Introduction)"]
    proofread_blocks: list[ProofreadBlockData] = []

    for idx, (raw_html_p, raw_txt) in enumerate(pb_paras, 1):
        uni_txt = _clean_intro_punctuation(raw_txt, is_punjabi=True)
        issues = verify_gurmukhi_text(
            uni_txt,
            allow_parenthetical_latin=True,
            allowed_latin_tokens=frozenset({"Website"}),
        )
        warnings = [f"{iss.kind}: {iss.message}" for iss in issues]
        proofread_blocks.append(
            ProofreadBlockData(
                id=f"intro-{idx}",
                encoding="Unicode",
                legacy_text=raw_txt,
                legacy_html=raw_html_p,
                unicode_text=uni_txt,
                block_type="paragraph",
                warnings=warnings,
            )
        )
        # Highlight embedded Gurbani line as a distinct quote block when present
        if "ਕੀਰਤਨ ਨਾਮੁ ਸਿਮਰਤ ਰਹਉ ਜਬ ਲਗੁ ਘਟਿ ਸਾਸੁ" in uni_txt:
            before, _, after = uni_txt.partition("“ਕੀਰਤਨ ਨਾਮੁ ਸਿਮਰਤ ਰਹਉ ਜਬ ਲਗੁ ਘਟਿ ਸਾਸੁ”")
            before = before.rstrip(" –-").strip()
            after = after.lstrip(" ।").strip()
            if before:
                pa_lines.append(before)
            pa_lines.append("> ਕੀਰਤਨ ਨਾਮੁ ਸਿਮਰਤ ਰਹਉ ਜਬ ਲਗੁ ਘਟਿ ਸਾਸੁ ॥  \n> — *ਪੰਨਾ 818*")
            if after:
                pa_lines.append(after)
        else:
            pa_lines.append(uni_txt)

    hi_lines: list[str] = ["# भूमिका (Introduction)"]
    for _, raw_txt in hn_paras:
        clean_txt = _clean_intro_punctuation(raw_txt, is_punjabi=False)
        if "कीरतन नामु सिमरत रहउ जब लगु घटि सासु" in clean_txt:
            before, _, after = clean_txt.partition("“कीरतन नामु सिमरत रहउ जब लगु घटि सासु”")
            before = before.rstrip(" –-").strip()
            after = after.lstrip(" ।").strip()
            if before:
                hi_lines.append(before)
            hi_lines.append("> कीरतन नामु सिमरत रहउ जब लगु घटि सासु ॥  \n> — *पन्ना 818*")
            if after:
                hi_lines.append(after)
        else:
            hi_lines.append(clean_txt)

    return (
        "\n\n".join(pa_lines).strip() + "\n",
        "\n\n".join(hi_lines).strip() + "\n",
        proofread_blocks,
    )


def convert_all(
    *,
    books_dir: Path,
    home_html_path: Path,
    out_content_dir: Path,
    proofread_slugs: tuple[str, ...] = DEFAULT_PROOFREAD_SLUGS,
) -> dict[str, int]:
    """Run full deterministic conversion for Punjabi, Hindi, and Proofreading JSON."""
    pa_dir = out_content_dir / "pa"
    hi_dir = out_content_dir / "hi"
    proofread_dir = out_content_dir / "proofread"
    pa_dir.mkdir(parents=True, exist_ok=True)
    hi_dir.mkdir(parents=True, exist_ok=True)
    proofread_dir.mkdir(parents=True, exist_ok=True)

    stats = {"pa_chapters": 0, "hi_chapters": 0, "proofread_files": 0, "issues": 0}

    # 1. Convert `intro` from `home.component.html`
    home_html = home_html_path.read_text(encoding="utf-8")
    pa_intro_body, hi_intro_body, intro_blocks = build_intro_outputs(home_html)

    pa_intro_fm = format_frontmatter([
        ("title", "ਭੂਮਿਕਾ (Introduction)"),
        ("bookTitle", "ਗੁਰਮਤਿ ਸਿਧਾਂਤ"),
        ("slug", "intro"),
        ("legacyPath", "intro/intro"),
        ("lang", "pa"),
        ("order", 0),
        ("panna", "ਪੰਨਾ 818"),
        ("visibility", "public"),
    ])
    (pa_dir / "intro.md").write_text(pa_intro_fm + pa_intro_body, encoding="utf-8")
    stats["pa_chapters"] += 1

    hi_intro_fm = format_frontmatter([
        ("title", "भूमिका (Introduction)"),
        ("bookTitle", "गुरमत सिद्धांत"),
        ("slug", "intro"),
        ("legacyPath", "intro/intro"),
        ("lang", "hi"),
        ("order", 0),
        ("panna", "पन्ना 818"),
        ("visibility", "public"),
    ])
    (hi_dir / "intro.md").write_text(hi_intro_fm + hi_intro_body, encoding="utf-8")
    stats["hi_chapters"] += 1

    if "intro" in proofread_slugs:
        intro_json = {
            "slug": "intro",
            "chapterSlug": "intro",
            "title": "ਭੂਮਿਕਾ (Introduction)",
            "sourceFile": "src/app/home/home.component.html",
            "blocks": [b.to_dict() for b in intro_blocks],
        }
        (proofread_dir / "intro.json").write_text(
            json.dumps(intro_json, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        stats["proofread_files"] += 1

    # 2. Convert `gdms/ch01` .. `gdms/ch18`
    for entry in CHAPTER_CATALOG[1:]:
        slug = str(entry["slug"])  # e.g. "gdms/ch01"
        order = int(entry["order"])
        ch_code = slug.split("/")[-1]  # e.g. "ch01"
        catalog_title_pa = str(entry["titlePa"])
        catalog_title_hi = str(entry["titleHi"])

        pb_html_path = books_dir / "pb" / f"{slug}.html"
        hn_html_path = books_dir / "hn" / f"{slug}.html"

        pb_raw = pb_html_path.read_text(encoding="utf-8")
        pa_res = convert_punjabi_html_chapter(
            pb_raw,
            slug=slug,
            block_id_prefix=ch_code,
            fallback_title=catalog_title_pa,
        )
        stats["issues"] += len(pa_res.issues)
        if pa_res.issues:
            raise RuntimeError(
                f"Verification failed on {pb_html_path} with {len(pa_res.issues)} issues: {pa_res.issues[:3]}"
            )

        pa_out_path = pa_dir / f"{slug}.md"
        pa_out_path.parent.mkdir(parents=True, exist_ok=True)
        pa_fm_fields: list[tuple[str, str | int]] = [
            ("title", pa_res.title or catalog_title_pa),
            ("bookTitle", "ਗੁਰਮਤਿ ਦੇ ਮੂਲਿਕ ਸਿਧਾਂਤ"),
            ("bookSlug", "gurmat-de-moolik-sidhant"),
            ("author", "ਡਾਕਟਰ ਕਰਤਾਰ ਸਿੰਘ ਜੀ"),
            ("slug", slug),
            ("legacyPath", slug),
            ("lang", "pa"),
            ("order", order),
        ]
        if pa_res.first_panna:
            pa_fm_fields.append(("panna", pa_res.first_panna))
        pa_fm_fields.append(("visibility", "public"))
        pa_out_path.write_text(
            format_frontmatter(pa_fm_fields) + pa_res.markdown_body,
            encoding="utf-8",
        )
        stats["pa_chapters"] += 1

        hn_raw = hn_html_path.read_text(encoding="utf-8")
        hi_res = clean_hindi_html_chapter(
            hn_raw,
            slug=slug,
            fallback_title=catalog_title_hi,
        )
        hi_out_path = hi_dir / f"{slug}.md"
        hi_out_path.parent.mkdir(parents=True, exist_ok=True)
        hi_fm_fields: list[tuple[str, str | int]] = [
            ("title", hi_res.title or catalog_title_hi),
            ("bookTitle", "गुरमत के मौलिक सिद्धांत"),
            ("bookSlug", "gurmat-de-moolik-sidhant"),
            ("author", "डॉ करतार सिंह जी"),
            ("slug", slug),
            ("legacyPath", slug),
            ("lang", "hi"),
            ("order", order),
        ]
        if hi_res.first_panna:
            hi_fm_fields.append(("panna", hi_res.first_panna))
        hi_fm_fields.append(("visibility", "public"))
        hi_out_path.write_text(
            format_frontmatter(hi_fm_fields) + hi_res.markdown_body,
            encoding="utf-8",
        )
        stats["hi_chapters"] += 1

        if slug in proofread_slugs:
            pr_slug = slug.replace("/", "-")  # e.g. "gdms-ch01"
            pr_json = {
                "slug": pr_slug,
                "chapterSlug": slug,
                "title": f"Chapter {order:02d} — {pa_res.title} ({slug})",
                "sourceFile": f"pb/{slug}.html",
                "blocks": [b.to_dict() for b in pa_res.proofread_blocks],
            }
            (proofread_dir / f"{pr_slug}.json").write_text(
                json.dumps(pr_json, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            stats["proofread_files"] += 1

    return stats


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Convert legacy Gurmat Sidhant v1 HTML books into Unicode Markdown & proofreading JSON."
    )
    parser.add_argument(
        "--books-dir",
        type=Path,
        required=True,
        help="Path to legacy v1 `src/assets/books` directory containing `pb/` and `hn/`.",
    )
    parser.add_argument(
        "--home-html",
        type=Path,
        required=True,
        help="Path to legacy v1 `src/app/home/home.component.html` containing `intro`.",
    )
    parser.add_argument(
        "--out-content",
        type=Path,
        default=Path("src/content"),
        help="Output `src/content` directory (default: src/content).",
    )
    parser.add_argument(
        "--all-proofread",
        action="store_true",
        help="Generate proofreading JSON for all 19 chapters instead of intro + ch01..ch03.",
    )
    args = parser.parse_args(argv)

    proofread_slugs = (
        tuple(str(e["slug"]) for e in CHAPTER_CATALOG)
        if args.all_proofread
        else DEFAULT_PROOFREAD_SLUGS
    )
    stats = convert_all(
        books_dir=args.books_dir,
        home_html_path=args.home_html,
        out_content_dir=args.out_content,
        proofread_slugs=proofread_slugs,
    )
    print(
        f"Converted {stats['pa_chapters']} pa chapters, "
        f"{stats['hi_chapters']} hi chapters, "
        f"{stats['proofread_files']} proofread JSON files "
        f"(issues={stats['issues']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
