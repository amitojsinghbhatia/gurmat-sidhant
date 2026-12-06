# Gurmukhi Legacy Font Converters & Content Pipeline

Deterministic, zero-dependency Python 3 converters and verification utilities for migrating Gurmat Sidhant v1 legacy ASCII-encoded Gurmukhi HTML books to clean Unicode Gurmukhi Markdown, Devanagari Hindi Markdown, and side-by-side proofreading JSON.

## Legacy Font Encodings Discovered in v1

Inspection of the v1 stylesheets (`app.component.scss`, `content.component.scss`), TrueType font tables (`anmol_t.ttf`, `gurm058.ttf`, `GurbaniAkharThick.ttf`), and HTML chapters (`books/pb/gdms/*.html`) identified four distinct font classes mixed inside the same HTML files:

1. **`AnmolLipiThick` (`anmol_t.ttf`)** — CSS classes `fontAnmolLipiThick`, `fontAnmolLipiThickTitle`, `fontAnmolLipiThickSubTitle`. Used for chapter headings, Gurbani verses, `ਪੰਨਾ` references, and `ਭਾਵ ਅਰਥ :-` labels (Western digits `0–9`, dandas `[` -> `।` / `]` -> `॥`, `|` -> `ਙ`, `\` -> `ਞ`, `@`/`H` -> `੍ਹ`, `®`/`R` -> `੍ਰ`, `Í` -> `੍ਵ`, `´` -> `੍ਯ`, `µ`/`M` -> `ੰ`, `` ` ``/`~` -> `ੱ`, `ü` -> low `ੁ`, `Ú` -> `ਃ`).
2. **`GURM058` (`gurm058.ttf`)** — CSS class `fontGurm058` (Remington/Asees-family keyboard layout). Used for Punjabi prose commentary (`f` pre-base sihari, `q` -> `੍ਰ`, `Q` -> `੍ਹ`, `±` -> `੍ਵ`, `~` -> `ਨੂੰ`, `.` -> `।`, `..` -> `॥`, `<` -> `?`, `L` -> `:`, `$` -> `/`, `H` -> `.`, `@@...##` -> `“...”`, `@...#` -> `‘...’`).
3. **`GurbaniAkharThick` (`GurbaniAkharThick.ttf`)** — CSS class `fontGurbaniAkharThick`. Shares the AnmolLipi layout except ASCII `'0'–'9'` map to Gurmukhi numerals `'੦'–'੯'` (used inline for Gurbani verse numbers such as `॥੧॥ ਰਹਾਉ ॥`).
4. **`Arial` (`fontArial`, `fontArialSubTitle`)** — Intentional Latin parenthetical glosses (e.g., `(Evolution)`), preserved verbatim.

## Orthographic Normalization & Verification

- **Pre-base Sihari Reordering:** Moves legacy pre-base sihari (`i` in AnmolLipi/GurbaniAkhar, `f` in GURM058) after the full consonant cluster (`base + nukta + virama/subjoined`), e.g. `ibRQw` -> `ਬ੍ਰਿਥਾ`, `imlin@` -> `ਮਿਲਨ੍ਹਿ`, `fFeko` -> `ਸ਼ਿਕਾਰ`.
- **Canonical Combining Mark Order & Vowel Composition:** Normalizes visual-order sequences (`qMU` / `sz{` -> `ਤੂੰ`, `;wz[do` -> `ਸਮੁੰਦਰ`, `EZ[e` -> `ਥੁੱਕ`, `d?±F` -> `ਦ੍ਵੈਸ਼`), preserves legitimate Gurbani dual matras (`guoibMd` -> `ਗੁੋਬਿੰਦ`), and composes vowel-bearers (`ਆ, ਇ, ਈ, ਉ, ਊ, ਏ, ਐ, ਓ, ਔ`) while preserving Gurbani `ਕਉ` / `ਹਉਮੈ` / `ਰਹਾਉ`.
- **Remnant Verifier (`verify.py`):** Flags unconverted ASCII letters inside Gurmukhi runs, stray legacy symbol remnants, orphan combining marks, uncomposed vowel sequences, and misordered combining marks.

## Running Tests, Chapter Conversion & Kirtan Enrichment

```bash
# Run unit & integration tests (stdlib unittest — matches CI workflow)
python3 -m unittest discover -s tools/gurmukhi -p "test_*.py" -v

# Or run via pytest
pytest tools/gurmukhi -v

# Re-generate src/content/{pa,hi} (with ਅੰਗ/अंग citations, Hindi pangti breaks, and । dandas)
python3 tools/gurmukhi/convert_chapters.py \
  --books-dir /path/to/kirtan-app/src/assets/books \
  --home-html /path/to/kirtan-app/src/app/home/home.component.html \
  --out-content src/content

# Deterministically enrich src/data/{authors,categories,recordings}.json & review-needed.json
python3 tools/gurmukhi/enrich_kirtan_data.py \
  --data-dir src/data \
  --review-out tools/gurmukhi/review-needed.json
```
