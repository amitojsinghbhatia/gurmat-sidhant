"""Deterministic Gurmukhi -> Devanagari transliterator and Kirtan title cleaners."""

from __future__ import annotations

import re

from .converters import _PRECOMPOSED_NUKTA

_GUR_NUKTA = "\u0A3C"
_GUR_VIRAMA = "\u0A4D"
_GUR_ADDAK = "\u0A71"

_DEV_NUKTA = "\u093C"
_DEV_VIRAMA = "\u094D"
_DEV_ANUSVARA = "\u0902"

# Independent vowels: Gurmukhi -> Devanagari
_GUR_TO_DEV_VOWELS: dict[str, str] = {
    "ਅ": "अ",
    "ਆ": "आ",
    "ਇ": "इ",
    "ਈ": "ई",
    "ਉ": "उ",
    "ਊ": "ऊ",
    "ਏ": "ए",
    "ਐ": "ऐ",
    "ਓ": "ओ",
    "ਔ": "औ",
}

# Base consonants (without nukta): Gurmukhi -> Devanagari
_GUR_TO_DEV_CONSONANTS: dict[str, str] = {
    "ਕ": "क",
    "ਖ": "ख",
    "ਗ": "ग",
    "ਘ": "घ",
    "ਙ": "ङ",
    "ਚ": "च",
    "ਛ": "छ",
    "ਜ": "ज",
    "ਝ": "झ",
    "ਞ": "ञ",
    "ਟ": "ट",
    "ਠ": "ठ",
    "ਡ": "ड",
    "ਢ": "ढ",
    "ਣ": "ण",
    "ਤ": "त",
    "ਥ": "थ",
    "ਦ": "द",
    "ਧ": "ध",
    "ਨ": "न",
    "ਪ": "प",
    "ਫ": "फ",
    "ਬ": "ब",
    "ਭ": "भ",
    "ਮ": "म",
    "ਯ": "य",
    "ਰ": "र",
    "ਲ": "ल",
    "ਵ": "व",
    "ਸ": "स",
    "ਹ": "ह",
    "ੜ": "ड़",  # ड + nukta (\u0921\u093C)
}

# Base + Gurmukhi nukta -> Devanagari equivalent
_GUR_NUKTA_TO_DEV: dict[str, str] = {
    "ਸ": "श",  # ਸ਼ -> श (palatal sibilant, NOT स़)
    "ਖ": "ख़",
    "ਗ": "ग़",
    "ਜ": "ज़",
    "ਫ": "फ़",
    "ਲ": "ळ",
}

# Dependent vowel signs (matras): Gurmukhi -> Devanagari
_GUR_TO_DEV_MATRAS: dict[str, str] = {
    "\u0A3E": "\u093E",  # ਾ -> ा
    "\u0A3F": "\u093F",  # ਿ -> ि
    "\u0A40": "\u0940",  # ੀ -> ी
    "\u0A41": "\u0941",  # ੁ -> ु
    "\u0A42": "\u0942",  # ੂ -> ू
    "\u0A47": "\u0947",  # ੇ -> े
    "\u0A48": "\u0948",  # ै
    "\u0A4B": "\u094B",  # ੋ -> ो
    "\u0A4C": "\u094C",  # ੌ -> ौ
}

# Other Gurmukhi marks, digits & symbols
_GUR_TO_DEV_OTHER: dict[str, str] = {
    "\u0A01": "\u0901",  # ਁ adak bindi -> ँ chandrabindu
    "\u0A02": _DEV_ANUSVARA,  # ਂ bindi -> ं
    "\u0A70": _DEV_ANUSVARA,  # ੰ tippi -> ं
    "\u0A03": "\u0903",  # ਃ visarga -> ः
    "\u0A4D": _DEV_VIRAMA,  # ੍ -> ्
    "\u0A75": "\u094D\u092F",  # ੵ yakash -> ्य
    "੦": "०",
    "੧": "१",
    "੨": "२",
    "੩": "३",
    "੪": "४",
    "੫": "५",
    "੬": "६",
    "੭": "७",
    "੮": "८",
    "੯": "९",
    "ੴ": "ੴ",
}

# When Gurmukhi Addak (`ੱ`) geminates an aspirated stop, Devanagari doubles it
# using the corresponding unaspirated stop + virama + aspirated stop (e.g. `ਸਿੱਖੀ` -> `सिक्खी`).
_ASPIRATED_GEMINATION_PREFIX: dict[str, str] = {
    "ख": "क्",
    "घ": "ग्",
    "छ": "च्",
    "झ": "ज्",
    "ठ": "ट्",
    "ढ": "ड्",
    "थ": "त्",
    "ध": "द्",
    "फ": "प्",
    "भ": "ब्",
}


def gurmukhi_to_devanagari(text: str) -> str:
    """Deterministically transliterate Unicode Gurmukhi text into Unicode Devanagari."""
    if not text:
        return ""

    # Normalize precomposed Gurmukhi nukta characters (`ਸ਼`, `ਜ਼`, `ਫ਼`, etc.)
    norm = text
    for pre, dec in _PRECOMPOSED_NUKTA.items():
        if pre in norm:
            norm = norm.replace(pre, dec)

    # Collapse multiple spaces
    norm = re.sub(r"[ \t]{2,}", " ", norm).strip()

    n = len(norm)
    out: list[str] = []
    i = 0

    while i < n:
        ch = norm[i]

        # Handle Gurmukhi Addak (`ੱ`): geminate the immediately following consonant
        if ch == _GUR_ADDAK:
            if i + 1 < n and norm[i + 1] in _GUR_TO_DEV_CONSONANTS:
                next_base = norm[i + 1]
                has_next_nukta = i + 2 < n and norm[i + 2] == _GUR_NUKTA
                if has_next_nukta and next_base in _GUR_NUKTA_TO_DEV:
                    dev_cons = _GUR_NUKTA_TO_DEV[next_base]
                else:
                    dev_cons = _GUR_TO_DEV_CONSONANTS[next_base]
                gem_prefix = _ASPIRATED_GEMINATION_PREFIX.get(dev_cons, dev_cons + _DEV_VIRAMA)
                out.append(gem_prefix)
            i += 1
            continue

        # Base consonant (+ optional Gurmukhi nukta)
        if ch in _GUR_TO_DEV_CONSONANTS:
            if i + 1 < n and norm[i + 1] == _GUR_NUKTA:
                dev = _GUR_NUKTA_TO_DEV.get(ch, _GUR_TO_DEV_CONSONANTS[ch] + _DEV_NUKTA)
                out.append(dev)
                i += 2
            else:
                out.append(_GUR_TO_DEV_CONSONANTS[ch])
                i += 1
            continue

        if ch in _GUR_TO_DEV_VOWELS:
            out.append(_GUR_TO_DEV_VOWELS[ch])
            i += 1
            continue

        if ch in _GUR_TO_DEV_MATRAS:
            out.append(_GUR_TO_DEV_MATRAS[ch])
            i += 1
            continue

        if ch in _GUR_TO_DEV_OTHER:
            out.append(_GUR_TO_DEV_OTHER[ch])
            i += 1
            continue

        # Stray combining Gurmukhi nukta
        if ch == _GUR_NUKTA:
            out.append(_DEV_NUKTA)
            i += 1
            continue

        out.append(ch)
        i += 1

    return "".join(out)


# Matches leading archive codes (`SA04-0102`, `LEC1-02-A`, `BSLE-01`), single-letter
# sort prefixes (`A. `, `B. `), or lecture index prefixes (`01. `, `05Ci. `, `07Biii. `).
_ROMAN_CODE_PREFIX_RE = re.compile(
    r"^(?:"
    r"[A-Z]{2,5}\d[\w.\-]*(?:\s*[:.\-]\s*|\s+)"
    r"|[A-Z]\.\s+"
    r"|\d{1,2}[A-Za-z]{0,5}\.\s+"
    r")"
)


def clean_roman_title(title: str, code: str | None = None) -> str:
    """Clean a Roman track title by removing leading archive/index prefixes and extra spaces."""
    if not title:
        return ""
    s = title.strip()
    if code:
        code_clean = code.strip()
        if code_clean and s.lower().startswith(code_clean.lower()):
            rest = s[len(code_clean) :].lstrip(" -.:")
            if rest:
                s = rest
    s = _ROMAN_CODE_PREFIX_RE.sub("", s)
    s = re.sub(r"\s{2,}", " ", s)
    s = re.sub(r"\s+\?", " ?", s)
    return s.strip()


_CATEGORY_AUTHOR_SUFFIX_RE = re.compile(
    r"\s*-\s*(?:Dr\.?\s*Kartar\s+Singh\s+Ji|S\.?\s*Balj(?:ee|i)t\s+Singh\s+Ji)\s*$",
    re.IGNORECASE,
)


def strip_category_author_suffix(name: str) -> str:
    """Remove duplicated `- <Author Name>` suffix and normalize paren spacing in category names."""
    s = _CATEGORY_AUTHOR_SUFFIX_RE.sub("", name.strip())
    s = re.sub(r"\(\s+", "(", s)
    s = re.sub(r"\s+\)", ")", s)
    s = re.sub(r"\s{2,}", " ", s)
    return s.strip()
