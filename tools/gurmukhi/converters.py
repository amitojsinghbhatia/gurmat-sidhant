"""Deterministic legacy ASCII Gurmukhi font converters to Unicode Gurmukhi.

Supported legacy encodings discovered in Gurmat Sidhant v1:
- AnmolLipi / AnmolLipiThick (`anmol_t.ttf`: classes `fontAnmolLipiThick`,
  `fontAnmolLipiThickTitle`, `fontAnmolLipiThickSubTitle`)
- GurbaniAkhar / GurbaniAkharThick (`GurbaniAkharThick.ttf`: class `fontGurbaniAkharThick`)
- GURM058 (`gurm058.ttf`: class `fontGurm058`, Remington/Asees-family layout)
"""

from __future__ import annotations

import re
import unicodedata
from typing import Literal

EncodingName = Literal[
    "AnmolLipi",
    "AnmolLipiThick",
    "GurbaniAkharThick",
    "GURM058",
    "Arial",
    "Unicode",
]

# Pre-base sihari sentinel used before reordering onto the following consonant cluster
_SIHARI_TOKEN = "\uE000"

# Unicode Gurmukhi codepoints
_VIRAMA = "\u0A4D"
_NUKTA = "\u0A3C"
_SIHARI = "\u0A3F"
_KANNA = "\u0A3E"
_BINDI = "\u0A02"
_TIPPI = "\u0A70"
_ADDAK = "\u0A71"
_VISARGA = "\u0A03"

# Gurmukhi base consonants and vowel bearers (Ura, Aira, Iri)
_GURMUKHI_BASES = frozenset(
    chr(c)
    for c in (
        list(range(0x0A15, 0x0A3A))  # ਕ..ਹ (includes unassigned gaps filtered below)
        + list(range(0x0A59, 0x0A5F))  # ਖ਼..ਫ਼, ੜ
        + [0x0A72, 0x0A73]  # ੲ, ੳ
        + [0x0A05]  # ਅ (acts as vowel bearer for ਆ, ਐ, ਔ)
    )
    if unicodedata.category(chr(c)).startswith("L")
)

# Matras (dependent vowel signs)
_GURMUKHI_MATRAS = frozenset(
    "\u0A3E\u0A3F\u0A40\u0A41\u0A42\u0A47\u0A48\u0A4B\u0A4C"
)

# Upper nasalization / gemination marks
_GURMUKHI_NASALS_ADDAK = frozenset({_BINDI, _TIPPI, _ADDAK})

# Canonical composition of vowel-bearer + dependent matra -> independent vowel
_VOWEL_BEARER_COMPOSITION: dict[tuple[str, str], str] = {
    ("ਅ", "\u0A3E"): "ਆ",  # ਅ + ਾ -> ਆ
    ("ੲ", "\u0A3F"): "ਇ",  # ੲ + ਿ -> ਇ
    ("ੲ", "\u0A40"): "ਈ",  # ੲ + ੀ -> ਈ
    ("ੳ", "\u0A41"): "ਉ",  # ੳ + ੁ -> ਉ
    ("ੳ", "\u0A42"): "ਊ",  # ੳ + ੂ -> ਊ
    ("ੲ", "\u0A47"): "ਏ",  # ੲ + ੇ -> ਏ
    ("ਅ", "\u0A48"): "ਐ",  # ਅ + ੈ -> ਐ
    ("ੳ", "\u0A4B"): "ਓ",  # ੳ + ੋ -> ਓ
    ("ਅ", "\u0A4C"): "ਔ",  # ਅ + ੌ -> ਔ
}

# Precomposed Gurmukhi nukta consonants -> decomposed base + nukta (canonical Unicode)
_PRECOMPOSED_NUKTA: dict[str, str] = {
    "\u0A33": "ਲ\u0A3C",
    "\u0A36": "ਸ\u0A3C",
    "\u0A59": "ਖ\u0A3C",
    "\u0A5A": "ਗ\u0A3C",
    "\u0A5B": "ਜ\u0A3C",
    "\u0A5E": "ਫ\u0A3C",
}

# ---------------------------------------------------------------------------
# AnmolLipi / AnmolLipiThick (`anmol_t.ttf`) character map
# Verified directly against `src/assets/fonts/anmol_t.ttf` cmap & glyf tables.
# ---------------------------------------------------------------------------
ANMOL_LIPI_CHAR_MAP: dict[str, str] = {
    # Vowel bearers & independent vowel
    "a": "ੳ",
    "A": "ਅ",
    "e": "ੲ",
    "E": "ਓ",
    # Consonants
    "s": "ਸ",
    "S": "ਸ\u0A3C",
    "h": "ਹ",
    "k": "ਕ",
    "K": "ਖ",
    "^": "ਖ\u0A3C",
    "g": "ਗ",
    "Z": "ਗ\u0A3C",
    "G": "ਘ",
    "|": "ਙ",
    "c": "ਚ",
    "C": "ਛ",
    "j": "ਜ",
    "z": "ਜ\u0A3C",
    "J": "ਝ",
    "\\": "ਞ",
    "t": "ਟ",
    "T": "ਠ",
    "f": "ਡ",
    "F": "ਢ",
    "x": "ਣ",
    "q": "ਤ",
    "Q": "ਥ",
    "d": "ਦ",
    "D": "ਧ",
    "n": "ਨ",
    "p": "ਪ",
    "P": "ਫ",
    "&": "ਫ\u0A3C",
    "b": "ਬ",
    "B": "ਭ",
    "m": "ਮ",
    "X": "ਯ",
    "r": "ਰ",
    "l": "ਲ",
    "L": "ਲ\u0A3C",
    "v": "ਵ",
    "V": "ੜ",
    # Dependent vowel signs (matras)
    "w": "\u0A3E",  # ਾ kanna
    "W": "\u0A3E\u0A02",  # ਾਂ kanna + bindi
    "i": _SIHARI_TOKEN,  # ਿ sihari (reordered after base cluster)
    "I": "\u0A40",  # ੀ bihari
    "u": "\u0A41",  # ੁ aunkar
    "\u00FC": "\u0A41",  # ü -> low aunkar under subjoined consonant (e.g. mMqRü -> ਮੰਤ੍ਰੁ)
    "U": "\u0A42",  # ੂ dulainkar
    "\u00A8": "\u0A42",  # ¨ -> low dulainkar under subjoined consonant
    "y": "\u0A47",  # ੇ lavan
    "Y": "\u0A48",  # ੈ dulavan
    "o": "\u0A4B",  # ੋ hora
    "O": "\u0A4C",  # ੌ kanaura
    # Nasalization, gemination, nukta, visarga
    "M": _TIPPI,  # ੰ tippi
    "\u00B5": _TIPPI,  # µ (U+00B5) -> ੰ tippi
    "\u03BC": _TIPPI,  # μ (U+03BC) -> ੰ tippi
    "N": _BINDI,  # ਂ bindi
    "\u02C6": _BINDI,  # ˆ -> ਂ bindi
    "`": _ADDAK,  # ੱ addak
    "~": _ADDAK,  # ੱ raised addak (e.g. au~qr -> ਉੱਤਰ)
    "\u02DC": _ADDAK,  # ˜ -> ੱ addak
    "\u00E6": _NUKTA,  # æ -> ਼ combining nukta
    "\u00DA": _VISARGA,  # Ú -> ਃ visarga/abbreviation sign (mÚ -> ਮਃ)
    # Subjoined (pairin) consonants
    "R": "\u0A4Dਰ",  # ੍ਰ pairin rara
    "\u00AE": "\u0A4Dਰ",  # ® -> ੍ਰ short pairin rara (e.g. c`k® -> ਚੱਕ੍ਰ)
    "H": "\u0A4Dਹ",  # ੍ਹ pairin haha
    "@": "\u0A4Dਹ",  # @ -> ੍ਹ shifted pairin haha (e.g. Elwm@y -> ਓਲਾਮ੍ਹੇ)
    "\u00CD": "\u0A4Dਵ",  # Í -> ੍ਵ pairin vava (e.g. ibsÍ -> ਬਿਸ੍ਵ)
    "\u00B4": "\u0A4Dਯ",  # ´ -> ੍ਯ pairin yaya (e.g. D´wnµ -> ਧ੍ਯਾਨੰ)
    "\u00CF": "\u0A4Dਯ",  # Ï -> ੍ਯ pairin yaya variant
    "\u00E7": "\u0A4Dਚ",  # ç -> ੍ਚ subjoined chacha
    "\u2020": "\u0A4Dਟ",  # † -> ੍ਟ subjoined tainka
    "\u0153": "\u0A4Dਤ",  # œ -> ੍ਤ subjoined tatta
    "\u00A7": "\u0A4Dਹ",  # § -> ੍ਹ subjoined haha variant
    # Religious symbols, ligatures & danda punctuation
    "<": "ੴ",
    ">": "",  # extension kar in <> -> ੴ
    "\u00A1": "ੴ",  # ¡ -> ੴ
    "\u00C6": "",  # Æ -> extension kar in ¡Æ -> ੴ
    "\u00D3": "☬",  # Ó -> Khanda
    "\u00D4": "☬",  # Ô -> Khanda outline
    "\u0192": "ਨੂੰ",  # ƒ -> ਨੂੰ ligature
    "[": "।",  # single danda
    "]": "॥",  # double danda
    "\u00D2": "॥",  # Ò -> double danda
    # Extended Gurmukhi numeral slots in AnmolLipi (0xF1..0xFA)
    "\u00FA": "੦",
    "\u00F1": "੧",
    "\u00F2": "੨",
    "\u00F3": "੩",
    "\u00F4": "੪",
    "\u00F5": "੫",
    "\u00F6": "੬",
    "\u00F7": "੭",
    "\u00F8": "੮",
    "\u00F9": "੯",
}

# GurbaniAkharThick (`GurbaniAkharThick.ttf`) is identical to AnmolLipi on ASCII
# EXCEPT ASCII '0'..'9' map to Gurmukhi numerals ੦..੯.
GURBANI_AKHAR_CHAR_MAP: dict[str, str] = {
    **ANMOL_LIPI_CHAR_MAP,
    "0": "੦",
    "1": "੧",
    "2": "੨",
    "3": "੩",
    "4": "੪",
    "5": "੫",
    "6": "੬",
    "7": "੭",
    "8": "੮",
    "9": "੯",
}

# ---------------------------------------------------------------------------
# GURM058 (`gurm058.ttf`) character map
# Verified directly against `src/assets/fonts/gurm058.ttf` cmap & glyf tables.
# ---------------------------------------------------------------------------
GURM058_CHAR_MAP: dict[str, str] = {
    # Vowel bearers & religious symbol
    "T": "ੳ",
    "U": "ਓ",
    "n": "ਅ",
    "J": "ੲ",
    ">": "ੴ",
    # Consonants
    ";": "ਸ",
    "F": "ਸ\u0A3C",
    "j": "ਹ",
    "e": "ਕ",
    "y": "ਖ",
    "]": "ਖ\u0A3C",
    "r": "ਗ",
    "|": "ਗ\u0A3C",
    "x": "ਘ",
    "C": "ਙ",
    "u": "ਚ",
    "S": "ਛ",
    "i": "ਜ",
    "}": "ਜ\u0A3C",
    "M": "ਝ",
    "R": "ਞ",
    "N": "ਟ",
    "m": "ਠ",
    "v": "ਡ",
    "Y": "ਢ",
    "D": "ਣ",
    "s": "ਤ",
    "E": "ਥ",
    "d": "ਦ",
    "X": "ਧ",
    "B": "ਨ",
    "g": "ਪ",
    "c": "ਫ",
    "\\": "ਫ\u0A3C",
    "p": "ਬ",
    "G": "ਭ",
    "w": "ਮ",
    ":": "ਯ",
    "o": "ਰ",
    "b": "ਲ",
    "t": "ਵ",
    "V": "ੜ",
    "W": "ੜ\u0A4Dਹ",
    # Dependent vowel signs (matras)
    "k": "\u0A3E",  # ਾ kanna
    "K": "\u0A3E\u0A02",  # ਾਂ kanna + bindi
    "f": _SIHARI_TOKEN,  # ਿ sihari (reordered after base cluster)
    "h": "\u0A40",  # ੀ bihari
    "[": "\u0A41",  # ੁ aunkar
    "{": "\u0A42",  # ੂ dulainkar
    "/": "\u0A47",  # ੇ lavan
    "?": "\u0A48",  # ੈ dulavan
    "'": "\u0A4B",  # ੋ hora
    '"': "\u0A4C",  # ੌ kanaura
    # Nasalization, gemination, nukta, subjoined consonants, word ligature
    "z": _TIPPI,  # ੰ tippi
    "A": _BINDI,  # ਂ bindi
    "I": _BINDI,  # ਂ bindi
    "_": _BINDI,  # ਂ bindi
    "Z": _ADDAK,  # ੱ addak
    "`": _ADDAK,  # ੱ addak
    "a": _NUKTA,  # ਼ combining nukta
    "q": "\u0A4Dਰ",  # ੍ਰ pairin rara
    "Q": "\u0A4Dਹ",  # ੍ਹ pairin haha
    "\u00B1": "\u0A4Dਵ",  # ± -> ੍ਵ pairin vava (e.g. ;±k;K -> ਸ੍ਵਾਸਾਂ, d?±F -> ਦ੍ਵੈਸ਼)
    "P": "\u0A4Dਯ",  # ੍ਯ pairin yaya
    "~": "ਨੂੰ",  # ਨੂੰ single-keystroke ligature
    # Punctuation & symbols in GURM058
    ".": "।",
    "<": "?",
    "L": ":",
    "l": ";",
    "$": "/",
    "H": ".",
    "@": "‘",
    "#": "’",
    "%": "×",
    "O": "+",
    "^": "_",
}


def _normalize_cluster_and_reorder(mapped: str) -> str:
    """Reorder pre-base sihari, canonicalize combining marks, and compose vowels.

    Steps:
    1. Decompose any precomposed Gurmukhi nukta letters to `base + U+0A3C`.
    2. Move `_SIHARI_TOKEN` across the immediately following consonant cluster
       (`base + optional nukta + any (virama + consonant) pairs`), placing `ਿ`
       right after the base/subjoined cluster.
    3. Canonicalize modifier order on every Gurmukhi base cluster:
       `base + nukta + (virama + subjoined)* + matra + nasal/addak + visarga`
       (fixing visual-order sequences like `qMU` -> `ਤੂੰ`, `;wz[do` -> `ਸਮੁੰਦਰ`,
       `EZ[e` -> `ਥੁੱਕ`, `d?±F` -> `ਦ੍ਵੈਸ਼`).
    4. Compose `ੳ/ਅ/ੲ + matra` into canonical independent Unicode Gurmukhi vowels
       (`ਆ, ਇ, ਈ, ਉ, ਊ, ਏ, ਐ, ਓ, ਔ`).
    """
    for pre, dec in _PRECOMPOSED_NUKTA.items():
        if pre in mapped:
            mapped = mapped.replace(pre, dec)

    chars = list(mapped)
    n = len(chars)
    out: list[str] = []
    i = 0

    while i < n:
        # Collapse duplicate consecutive sihari tokens (rare typo protection)
        if chars[i] == _SIHARI_TOKEN:
            while i + 1 < n and chars[i + 1] == _SIHARI_TOKEN:
                i += 1
            # Must attach to a following Gurmukhi base consonant / vowel bearer
            if i + 1 < n and chars[i + 1] in _GURMUKHI_BASES:
                has_sihari = True
                i += 1
            else:
                # Orphan sihari with no following base: emit ਿ as-is so verifier can flag if needed
                out.append(_SIHARI)
                i += 1
                continue
        else:
            has_sihari = False

        if chars[i] not in _GURMUKHI_BASES:
            # Drop stray combining nukta only after colon (`La` -> `:` typo in v1 ch03)
            if chars[i] == _NUKTA and out and out[-1] == ":":
                i += 1
                continue
            out.append(chars[i])
            i += 1
            continue

        # Parse full Gurmukhi orthographic cluster starting at `chars[i]`
        base = chars[i]
        i += 1
        has_nukta = False
        subjoined: list[str] = []  # pairs of "\u0A4D" + consonant
        matras: list[str] = [_SIHARI] if has_sihari else []
        nasals: list[str] = []
        has_visarga = False

        while i < n:
            ch = chars[i]
            if ch == _NUKTA and not subjoined:
                has_nukta = True
                i += 1
            elif ch == _VIRAMA and i + 1 < n and chars[i + 1] in _GURMUKHI_BASES:
                subjoined.append(_VIRAMA + chars[i + 1])
                i += 2
                # Optional nukta on subjoined consonant
                if i < n and chars[i] == _NUKTA:
                    subjoined[-1] += _NUKTA
                    i += 1
            elif ch in _GURMUKHI_MATRAS:
                if ch not in matras:
                    matras.append(ch)
                i += 1
            elif ch in _GURMUKHI_NASALS_ADDAK:
                if ch not in nasals:
                    nasals.append(ch)
                i += 1
            elif ch == _VISARGA:
                has_visarga = True
                i += 1
            else:
                break

        # Compose vowel-bearer + matra into independent vowel when no nukta/subjoined
        if not has_nukta and not subjoined and matras:
            comp = _VOWEL_BEARER_COMPOSITION.get((base, matras[0]))
            if comp is not None:
                base = comp
                matras = matras[1:]

        # Deduplicate simultaneous bindi + tippi if any, keeping canonical order
        cluster = (
            base
            + (_NUKTA if has_nukta else "")
            + "".join(subjoined)
            + "".join(matras)
            + "".join(nasals)
            + (_VISARGA if has_visarga else "")
        )
        out.append(cluster)

    result = "".join(out)
    # Normalize non-breaking spaces to regular spaces
    result = result.replace("\u00A0", " ")
    return result


def convert_anmol_lipi(text: str) -> str:
    """Convert legacy AnmolLipi / AnmolLipiThick text to Unicode Gurmukhi."""
    if not text:
        return ""
    # Handle multi-character Ik Onkar combinations explicitly before char map
    s = text.replace("<>", "ੴ").replace("\u00A1\u00C6", "ੴ")
    mapped = "".join(ANMOL_LIPI_CHAR_MAP.get(ch, ch) for ch in s)
    return _normalize_cluster_and_reorder(mapped)


def convert_gurbani_akhar(text: str) -> str:
    """Convert legacy GurbaniAkhar / GurbaniAkharThick text to Unicode Gurmukhi."""
    if not text:
        return ""
    s = text.replace("<>", "ੴ").replace("\u00A1\u00C6", "ੴ")
    mapped = "".join(GURBANI_AKHAR_CHAR_MAP.get(ch, ch) for ch in s)
    return _normalize_cluster_and_reorder(mapped)


def convert_gurm058(text: str) -> str:
    """Convert legacy GURM058 text to Unicode Gurmukhi."""
    if not text:
        return ""
    # Multi-character quote & double-danda tokens in GURM058:
    # - `@@` -> `“` and `##` -> `”`
    # - `..` (exactly two vertical dandas, e.g. at end of inline Gurbani citation) -> `॥`
    s = text.replace("@@", "“").replace("##", "”")
    s = re.sub(r"(?<!\.)\.\.(?!\.)", "॥", s)
    # Unshifted backtick surrounded by spaces (` nkU r[o{ ;kfjp ` g[S `) is an
    # unshifted-key typo for `~` (`ਨੂੰ`) in GURM058, since addak cannot follow space.
    s = re.sub(r"(?<=\s)`(?=\s)", "~", s)
    mapped = "".join(GURM058_CHAR_MAP.get(ch, ch) for ch in s)
    return _normalize_cluster_and_reorder(mapped)


def convert_by_font_class(text: str, font_class: str) -> tuple[str, EncodingName]:
    """Dispatch conversion based on v1 CSS font class name."""
    cls = font_class.strip()
    if cls in ("fontAnmolLipiThick", "fontAnmolLipiThickTitle", "fontAnmolLipiThickSubTitle", "AnmolLipi", "AnmolLipiThick"):
        enc: EncodingName = "AnmolLipiThick" if "Thick" in cls else "AnmolLipi"
        return convert_anmol_lipi(text), enc
    if cls in ("fontGurbaniAkharThick", "GurbaniAkharThick", "GurbaniAkhar"):
        return convert_gurbani_akhar(text), "GurbaniAkharThick"
    if cls in ("fontGurm058", "GURM058"):
        return convert_gurm058(text), "GURM058"
    if cls in ("fontArial", "fontArialSubTitle", "Arial"):
        return text.replace("\u00A0", " "), "Arial"
    # If already Unicode Gurmukhi, normalize spaces and precomposed nuktas
    if any("\u0A00" <= ch <= "\u0A7F" for ch in text):
        return _normalize_cluster_and_reorder(text), "Unicode"
    return text.replace("\u00A0", " "), "Unicode"
