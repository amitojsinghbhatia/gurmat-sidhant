"""Verification utilities for converted Unicode Gurmukhi text.

Flags:
- Unconverted ASCII letters (`A-Za-z`) inside Gurmukhi blocks.
- Stray legacy Gurmukhi symbol/punctuation remnants (`[`, `]`, `{`, `}`, `~`,
  `@`, `#`, `$`, `<`, `>`, `\\`, `|`, `` ` ``, `^`, `&`, `µ`, `®`, `Í`, `Ú`, `±`, `ü`)
  adjacent to Gurmukhi text.
- Orphan Gurmukhi combining marks (rendering as dotted circles `◌`).
- Uncomposed vowel-bearer + matra sequences (`ਅਾ`, `ੲਿ`, `ੲੀ`, `ੳੁ`, `ੳੂ`, `ੲੇ`, `ਅੈ`, `ੳੋ`, `ਅੌ`).
- Non-canonical combining mark ordering (e.g., tippi/addak before a matra).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .converters import _GURMUKHI_BASES

# Combining marks in the Gurmukhi block (U+0A00..U+0A7F)
_GURMUKHI_COMBINING = frozenset(
    "\u0A01\u0A02\u0A03\u0A3C\u0A3E\u0A3F\u0A40\u0A41\u0A42\u0A47\u0A48\u0A4B\u0A4C\u0A4D\u0A51\u0A70\u0A71\u0A75"
)

# Valid base characters that may host Gurmukhi combining marks (consonants, vowel bearers, independent vowels)
_VALID_MARK_HOSTS = _GURMUKHI_BASES | frozenset("ਆਇਈਉਊਏਐਓਔੴ")

# Suspicious legacy font symbols that should never remain inside converted Gurmukhi spans
_LEGACY_REMNANT_CHARS = frozenset("[]{}~@#$<>\\|`^&\u00AE\u00B1\u00B4\u00B5\u00CD\u00DA\u00FC\uE000")

# Uncomposed vowel-bearer + matra pairs that must always be composed in Unicode Gurmukhi
_UNCOMPOSED_VOWEL_RE = re.compile(
    r"(?:ਅ\u0A3E|ੲ\u0A3F|ੲ\u0A40|ੳ\u0A41|ੳ\u0A42|ੲ\u0A47|ਅ\u0A48|ੳ\u0A4B|ਅ\u0A4C)"
)

# Nasal/addak wrongly placed before a dependent vowel sign
_MISORDERED_MARK_RE = re.compile(
    r"[\u0A02\u0A70\u0A71][\u0A3E-\u0A4C]"
)

# ASCII word remnant
_ASCII_LETTERS_RE = re.compile(r"[A-Za-z]+")

# Intentional parenthetical Latin glosses in Markdown body (e.g. `(Evolution)`)
_PAREN_ENGLISH_RE = re.compile(r"\([A-Za-z0-9 ,.'\-?!;/]+\)")
_MD_LINE_PREFIX_RE = re.compile(r"^(?:#{1,6}|>)(?=\s)", re.MULTILINE)


@dataclass(frozen=True)
class VerificationIssue:
    kind: str
    message: str
    position: int
    snippet: str


def verify_gurmukhi_text(
    text: str,
    *,
    allow_parenthetical_latin: bool = False,
    allow_markdown_syntax: bool = False,
    allowed_latin_tokens: frozenset[str] = frozenset(),
) -> list[VerificationIssue]:
    """Verify converted Unicode Gurmukhi text and return any issues found."""
    issues: list[VerificationIssue] = []
    if not text:
        return issues

    scan_text = text
    if allow_markdown_syntax:
        scan_text = _MD_LINE_PREFIX_RE.sub(lambda m: " " * len(m.group(0)), scan_text)
    if allow_parenthetical_latin:
        # Mask out balanced Latin parentheticals while preserving string length/offsets
        scan_text = _PAREN_ENGLISH_RE.sub(lambda m: " " * len(m.group(0)), scan_text)

    # 1. Check for unconverted ASCII letters
    for match in _ASCII_LETTERS_RE.finditer(scan_text):
        word = match.group(0)
        if word in allowed_latin_tokens:
            continue
        pos = match.start()
        lo = max(0, pos - 12)
        hi = min(len(text), match.end() + 12)
        issues.append(
            VerificationIssue(
                kind="ascii_remnant",
                message=f"Unconverted ASCII letters {word!r} inside Gurmukhi block",
                position=pos,
                snippet=text[lo:hi],
            )
        )

    # 2. Check for stray legacy font symbol remnants
    for idx, ch in enumerate(scan_text):
        if ch in _LEGACY_REMNANT_CHARS:
            lo = max(0, idx - 12)
            hi = min(len(text), idx + 13)
            issues.append(
                VerificationIssue(
                    kind="legacy_symbol_remnant",
                    message=f"Stray legacy symbol {ch!r} (U+{ord(ch):04X}) in Gurmukhi text",
                    position=idx,
                    snippet=text[lo:hi],
                )
            )

    # 3. Check for orphan Gurmukhi combining marks (dotted-circle rendering bugs)
    for idx, ch in enumerate(text):
        if ch in _GURMUKHI_COMBINING:
            if idx == 0:
                issues.append(
                    VerificationIssue(
                        kind="orphan_combining_mark",
                        message=f"Orphan Gurmukhi mark U+{ord(ch):04X} at start of text",
                        position=0,
                        snippet=text[:16],
                    )
                )
                continue
            prev = text[idx - 1]
            if prev not in _VALID_MARK_HOSTS and prev not in _GURMUKHI_COMBINING:
                lo = max(0, idx - 12)
                hi = min(len(text), idx + 13)
                issues.append(
                    VerificationIssue(
                        kind="orphan_combining_mark",
                        message=f"Orphan Gurmukhi mark U+{ord(ch):04X} after {prev!r}",
                        position=idx,
                        snippet=text[lo:hi],
                    )
                )

    # 4. Check for uncomposed vowel-bearer + matra sequences
    for match in _UNCOMPOSED_VOWEL_RE.finditer(text):
        pos = match.start()
        lo = max(0, pos - 12)
        hi = min(len(text), match.end() + 12)
        issues.append(
            VerificationIssue(
                kind="uncomposed_vowel",
                message=f"Uncomposed Gurmukhi vowel sequence {match.group(0)!r}",
                position=pos,
                snippet=text[lo:hi],
            )
        )

    # 5. Check for misordered nasal/addak before matra
    for match in _MISORDERED_MARK_RE.finditer(text):
        pos = match.start()
        lo = max(0, pos - 12)
        hi = min(len(text), match.end() + 12)
        issues.append(
            VerificationIssue(
                kind="misordered_combining_mark",
                message=f"Nasal/addak precedes vowel matra in {match.group(0)!r}",
                position=pos,
                snippet=text[lo:hi],
            )
        )

    return issues
