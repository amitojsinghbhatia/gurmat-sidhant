"""HTML-to-Markdown and proofreading JSON pipeline for Gurmat Sidhant v1 books."""

from __future__ import annotations

import html
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser

from .converters import (
    EncodingName,
    convert_anmol_lipi,
    convert_by_font_class,
    convert_gurm058,
)
from .verify import VerificationIssue, verify_gurmukhi_text

# Regexes for pre-cleaning malformed v1 HTML fragments before parsing
_BROKEN_P_STYLE_RE = re.compile(r"<p\s+;[^>]*>", re.IGNORECASE)
_ORPHAN_LINE_ATTR_RE = re.compile(
    r"^\s*(?:class=['\"][^'\"]*['\"]|;[\"'])\s*>", re.IGNORECASE
)
_HTML_COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)

# Gurmukhi & Hindi label patterns for bolding in Markdown prose
_PA_LABEL_RE = re.compile(r"^(ਭਾਵ ਅਰਥ\s*:-?|ਉੱਤਰ\s*:-?|ਪ੍ਰਸ਼ਨ\s*:-?)\s*")
_PA_PANNA_RE = re.compile(r"^(?:ਪੰਨਾ|ਅੰਗ)\s+\d+\s*$")
_HI_PANNA_RE = re.compile(r"^(?:पन्ना|पृष्ठ|अंग)\s+\d+\s*$")

# Inline Gurbani citation references in Punjabi prose (e.g. `(ਪੰਨਾ-440)`, `ਮ: 5 ਪੰਨਾ 680॥`)
_PA_INLINE_GURBANI_CITE_RE = re.compile(
    r"(\(\s*)ਪੰਨਾ(\s*[-\s]\s*\d+\s*\))|(ਮ:\s*\d+\s+)ਪੰਨਾ(\s+\d+\s*॥)"
)

# Trailing inline citation accidentally placed inside a quote paragraph (e.g. `... ॥ पन्ना 628`)
_INLINE_QUOTE_CITE_RE = re.compile(r"(?:ਪੰਨਾ|ਅੰਗ|पन्ना|पृष्ठ|अंग)\s*(\d+)\s*$")

# Pure dot-leader spacer lines in HTML (`..........` or `. . .`)
_DOT_SPACER_RE = re.compile(r"^[\s.]{3,}$")

# Pangti boundary inside a Gurmukhi or Devanagari Gurbani quote: splits after `॥` while keeping
# attached verse numerals (`॥੧॥`, `॥1॥`, `॥੧॥੪॥`, `॥१॥`), rahau markers (`॥ ਰਹਾਉ ॥`,
# `॥ ਰਹਾਉ ਦੂਜਾ ॥`, `॥ रहाउ ॥`, `॥ रहाउ दूजा ॥`), trailing ellipses, and closing quotes on their pangti.
_RAHAU_ALT = r"(?:ਰਹਾਉ(?:\s*ਦੂਜਾ)?|रहाउ(?:\s*दूजा)?)"
_VERSE_NUM = r"[\d੦-੯०-९]+"
_PANGTI_END_RE = re.compile(
    rf"(॥(?:\s*{_VERSE_NUM}\s*॥)*(?:\s*{_RAHAU_ALT}\s*॥)?(?:\s*{_VERSE_NUM}\s*॥)*(?:\s*\.{{2,}})?(?:\s*[”\"'])?)"
    rf"(?!\s*(?:{_VERSE_NUM}\s*॥|{_RAHAU_ALT}\s*॥))\s+"
)

# Devanagari honorifics and transliterated Latin initials that keep `.`
_HI_ALWAYS_ABBREV = frozenset({
    "डॉ",
    "स",
    "पं",
    "प्रो",
    "स्व",
    "रिटा",
    "आई",
    "पी",
    "एस",
    "ए",
    "बी",
    "सी",
    "डी",
    "ई",
    "एफ",
    "एच",
    "जे",
    "के",
    "एल",
    "एम",
    "एन",
    "ओ",
    "क्यू",
    "आर",
    "टी",
    "यू",
    "वी",
    "डब्ल्यू",
    "एक्स",
    "वाई",
    "जेड",
})

_HI_INITIAL_FOLLOW_RE = re.compile(
    r"^\s*(?:एस|के|आर|बी|पी|सी|डी|एम|एन|एल|जी)\b"
)
_HI_MAHLA_NUM_RE = re.compile(r"^\s*[\d०-९]")

# Matches a Devanagari word followed (with optional spaces) by a single period (not `..` or `...`)
_HI_DEV_WORD_DOT_RE = re.compile(r"(?<![.\u0900-\u097F])([\u0900-\u097F]+)[ \t]*\.(?!\.)")

# Matches closing parenthetical/quote followed by a single sentence-ending period in Hindi prose,
# e.g. `(Eat, Drink and Be Merry).` or `हैं ).` -> `)।` (excluding digits like `(1).`).
_HI_CLOSING_PAREN_DOT_RE = re.compile(
    r"(?<=[A-Za-z\u0900-\u097F])[ \t]*([)”\"'’])[ \t]*\.(?!\.)(?=\s|$)"
)

# Inline Gurbani quote citation in Hindi prose (e.g. `” पन्ना 964.`)
_HI_INLINE_PROSE_CITE_RE = re.compile(r'([”"\']\s*)(?:पन्ना|पृष्ठ)(\s+\d+)\.(?=\s|$)')


def format_pa_ang_citation(cite_text: str) -> str:
    """Convert `ਪੰਨਾ` -> `ਅੰਗ` in Punjabi Gurbani citation lines."""
    return re.sub(r"\bਪੰਨਾ\b|(?<!\S)ਪੰਨਾ(?!\S)|^ਪੰਨਾ(?=\s)", "ਅੰਗ", cite_text.strip())


def format_hi_ang_citation(cite_text: str) -> str:
    """Convert `पन्ना` / `पृष्ठ` -> `अंग` in Hindi Gurbani citation lines."""
    return re.sub(r"^(?:पन्ना|पृष्ठ)(?=\s|\d)|\b(?:पन्ना|पृष्ठ)(?=\s*\d)", "अंग", cite_text.strip())


def split_gurbani_pangtis(raw_line: str, *, lang: str = "pa") -> tuple[list[str], str | None]:
    """Split a Punjabi or Hindi Gurbani quote line into individual pangtis and extract any inline citation.

    Preserves authentic Gurbani orthography (such as `ਗੁੋਬਿੰਦ`) while keeping `॥`, `॥੧॥`,
    `॥1॥`, `॥੧॥੪॥`, and `॥ ਰਹਾਉ ॥` / `॥ रहाउ ॥` markers attached to their own pangti.
    Returns `(pangtis, inline_ang_citation)`.
    """
    s = re.sub(r"\s+", " ", raw_line).strip()
    if not s or _DOT_SPACER_RE.match(s):
        return [], None

    inline_cite: str | None = None
    m_cite = _INLINE_QUOTE_CITE_RE.search(s)
    if m_cite:
        ang_word = "ਅੰਗ" if lang == "pa" else "अंग"
        inline_cite = f"{ang_word} {m_cite.group(1)}"
        s = s[: m_cite.start()].strip()

    if not s or _DOT_SPACER_RE.match(s):
        return [], inline_cite

    # Normalize spacing around `॥`, verse numerals (`॥੧॥`, `॥੧॥੪॥`), and Rahau markers
    s = re.sub(r"(?<![\s॥\d੦-੯०-९])॥", " ॥", s)
    s = re.sub(rf"॥\s*({_VERSE_NUM})\s*(?=॥)", r"॥\1", s)
    s = re.sub(rf"॥\s*({_RAHAU_ALT})\s*॥", r"॥ \1 ॥", s)
    s = re.sub(r"॥(?=[\u0A05-\u0A39\u0A59-\u0A5E\u0A72-\u0A74\u0905-\u0939\u0958-\u0961])", "॥ ", s)

    # Insert newline after each complete pangti-ending `॥` marker
    split_text = _PANGTI_END_RE.sub(r"\1\n", s)
    pangtis = [
        ln.strip()
        for ln in split_text.split("\n")
        if ln.strip() and not _DOT_SPACER_RE.match(ln.strip())
    ]
    return pangtis, inline_cite


def split_hindi_gurbani_pangtis(raw_line: str) -> tuple[list[str], str | None]:
    """Backwards-compatible wrapper for Hindi Devanagari Gurbani pangti splitting."""
    return split_gurbani_pangtis(raw_line, lang="hi")


def normalize_hindi_prose_dandas(text: str) -> str:
    """Replace sentence-ending `.` with `।` in Hindi prose without touching abbreviations or numbers."""
    if not text or not any("\u0900" <= ch <= "\u097F" for ch in text):
        return text

    out = _HI_INLINE_PROSE_CITE_RE.sub(r"\1अंग\2।", text)

    def _replace_dev_dot(match: re.Match[str]) -> str:
        word = match.group(1)
        after = out[match.end() :]
        # Only preserve abbreviations when `.` was directly attached (no space before `.`)
        has_space_before_dot = " " in match.group(0) or "\t" in match.group(0)
        if not has_space_before_dot:
            if word in _HI_ALWAYS_ABBREV:
                return match.group(0)
            if word in ("म", "पा") and _HI_MAHLA_NUM_RE.match(after):
                return match.group(0)
            if word == "जी" and _HI_INITIAL_FOLLOW_RE.match(after):
                return match.group(0)
        return f"{word}।"

    out = _HI_DEV_WORD_DOT_RE.sub(_replace_dev_dot, out)
    out = _HI_CLOSING_PAREN_DOT_RE.sub(r"\1।", out)
    # Ensure space after `।` when glued to a following Devanagari/Latin letter (e.g. `है .इस` -> `है। इस`)
    out = re.sub(r"।(?=[\u0900-\u097FA-Za-z])", "। ", out)
    # Also normalize any stray ASCII pipe `|` used as danda
    out = re.sub(r"\s*\|\s*", "। ", out).strip()
    out = re.sub(r"[ \t]{2,}", " ", out)
    return out


@dataclass
class SpanRun:
    text: str
    font_class: str
    encoding: EncodingName
    unicode_text: str


@dataclass
class ParsedParagraph:
    p_class: str
    raw_html: str
    runs: list[SpanRun] = field(default_factory=list)
    has_strong: bool = False


def detect_unclassed_gurmukhi_encoding(text: str) -> EncodingName:
    """Detect encoding when a v1 Punjabi HTML paragraph omitted its span class."""
    stripped = text.strip()
    if not stripped:
        return "Unicode"
    if any("\u0A00" <= ch <= "\u0A7F" for ch in stripped):
        return "Unicode"
    gurm058_hits = sum(1 for ch in stripped if ch in ";/[{~?")
    if gurm058_hits >= 2:
        return "GURM058"
    if "]" in stripped or any(ch in stripped for ch in "wqMiu"):
        return "AnmolLipiThick"
    return "Arial"


def preprocess_legacy_html(raw_html: str) -> str:
    """Repair malformed tags and duplicate copy-paste fragments in v1 HTML."""
    cleaned = _HTML_COMMENT_RE.sub("", raw_html)
    cleaned = _BROKEN_P_STYLE_RE.sub("<p class='alignbody'>", cleaned)

    lines = cleaned.splitlines()
    repaired_lines: list[str] = []
    prev_inner: str | None = None

    for line in lines:
        s = line.strip()
        if not s:
            continue
        if _ORPHAN_LINE_ATTR_RE.match(s):
            inner = _ORPHAN_LINE_ATTR_RE.sub("", s).strip()
            if prev_inner is not None and inner == prev_inner:
                continue
            s = "<p class='alignbody'>" + inner
        m = re.match(r"^<p[^>]*>(.*)$", s, re.IGNORECASE)
        prev_inner = m.group(1).strip() if m else None
        repaired_lines.append(s)

    return "\n".join(repaired_lines)


class _LegacyChapterParser(HTMLParser):
    """Parse `<p>` blocks and inline `<span>`/`<br>`/`<strong>` runs from v1 HTML."""

    def __init__(self, *, is_punjabi_legacy: bool = True) -> None:
        super().__init__(convert_charrefs=False)
        self.is_punjabi_legacy = is_punjabi_legacy
        self.paragraphs: list[ParsedParagraph] = []
        self._in_p = False
        self._p_class = ""
        self._raw_parts: list[str] = []
        self._font_stack: list[str] = []
        self._runs: list[tuple[str, str]] = []
        self._has_strong = False

    def _current_font_class(self) -> str:
        for cls_str in reversed(self._font_stack):
            for tok in cls_str.split():
                if tok.startswith("font"):
                    return tok
        return ""

    def _append_text(self, decoded: str) -> None:
        if not self._in_p or not decoded:
            return
        fcls = self._current_font_class()
        if self._runs and self._runs[-1][0] == fcls:
            self._runs[-1] = (fcls, self._runs[-1][1] + decoded)
        else:
            self._runs.append((fcls, decoded))

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        cls = ad.get("class", "")
        if tag == "p":
            if self._in_p:
                self._flush_p()
            self._in_p = True
            self._p_class = cls
            self._raw_parts = [self.get_starttag_text() or f"<p class='{cls}'>"]
            self._font_stack = [cls]
            self._runs = []
            self._has_strong = False
            return

        if not self._in_p:
            return

        self._raw_parts.append(self.get_starttag_text() or f"<{tag}>")
        if tag == "span":
            self._font_stack.append(cls)
        elif tag == "strong":
            self._has_strong = True
            self._font_stack.append(cls)
        elif tag == "br":
            self._append_text("\n")

    def handle_endtag(self, tag: str) -> None:
        if not self._in_p:
            return
        self._raw_parts.append(f"</{tag}>")
        if tag == "p":
            self._flush_p()
        elif tag in ("span", "strong") and len(self._font_stack) > 1:
            self._font_stack.pop()

    def handle_data(self, data: str) -> None:
        if not self._in_p:
            return
        self._raw_parts.append(data)
        self._append_text(data)

    def handle_entityref(self, name: str) -> None:
        if not self._in_p:
            return
        raw_ent = f"&{name};"
        self._raw_parts.append(raw_ent)
        self._append_text(html.unescape(raw_ent))

    def handle_charref(self, name: str) -> None:
        if not self._in_p:
            return
        raw_ref = f"&#{name};"
        self._raw_parts.append(raw_ref)
        self._append_text(html.unescape(raw_ref))

    def _flush_p(self) -> None:
        if not self._in_p:
            return
        span_runs: list[SpanRun] = []
        for fcls, raw_txt in self._runs:
            if not raw_txt:
                continue
            if self.is_punjabi_legacy:
                if fcls:
                    uni, enc = convert_by_font_class(raw_txt, fcls)
                else:
                    enc = detect_unclassed_gurmukhi_encoding(raw_txt)
                    if enc == "GURM058":
                        uni = convert_gurm058(raw_txt)
                    elif enc == "AnmolLipiThick":
                        uni = convert_anmol_lipi(raw_txt)
                    else:
                        uni = raw_txt.replace("\u00A0", " ")
            else:
                uni = raw_txt.replace("\u00A0", " ")
                enc = "Unicode"
            span_runs.append(
                SpanRun(
                    text=raw_txt.replace("\u00A0", " "),
                    font_class=fcls,
                    encoding=enc,
                    unicode_text=uni,
                )
            )

        self.paragraphs.append(
            ParsedParagraph(
                p_class=self._p_class,
                raw_html="".join(self._raw_parts).strip(),
                runs=span_runs,
                has_strong=self._has_strong,
            )
        )
        self._in_p = False
        self._p_class = ""
        self._raw_parts = []
        self._font_stack = []
        self._runs = []


def _collapse_ws(text: str) -> str:
    """Normalize horizontal whitespace while preserving intentional newlines."""
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    return "\n".join(ln for ln in lines if ln)


def classify_punjabi_paragraph(p: ParsedParagraph, unicode_joined: str) -> str:
    """Classify a parsed Punjabi paragraph into semantic blockType."""
    font_classes = {r.font_class for r in p.runs if r.font_class}
    p_tokens = set(p.p_class.split())

    if "fontAnmolLipiThickTitle" in font_classes:
        return "title"
    if "fontAnmolLipiThickSubTitle" in font_classes or "fontArialSubTitle" in font_classes:
        return "subtitle"
    if "alignpanna" in p_tokens or _PA_PANNA_RE.match(unicode_joined):
        return "panna"
    if (
        "alignbody" in p_tokens
        or any(r.encoding == "GURM058" for r in p.runs if r.unicode_text.strip())
        or _PA_LABEL_RE.match(unicode_joined)
    ):
        return "paragraph"
    if "alignquote" in p_tokens:
        return "gurbani-quote"
    return "paragraph"


def classify_hindi_paragraph(p: ParsedParagraph, text_joined: str) -> str:
    """Classify a parsed Hindi paragraph into semantic blockType."""
    p_tokens = set(p.p_class.split())
    span_classes = {r.font_class for r in p.runs if r.font_class}
    all_tokens = p_tokens | span_classes

    if "hintitle" in p_tokens:
        return "title"
    if "hinsubtitle" in all_tokens:
        return "subtitle"
    if "hinpanna" in p_tokens or _HI_PANNA_RE.match(text_joined):
        return "panna"
    if "hinsignature" in p_tokens:
        return "signature"
    if "hinquote" in p_tokens:
        return "gurbani-quote"
    return "paragraph"


@dataclass
class ProofreadBlockData:
    id: str
    encoding: str
    legacy_text: str
    legacy_html: str
    unicode_text: str
    block_type: str
    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        d: dict[str, object] = {
            "id": self.id,
            "encoding": self.encoding,
            "legacyText": self.legacy_text,
            "legacyHtml": self.legacy_html,
            "unicodeText": self.unicode_text,
            "blockType": self.block_type,
        }
        if self.warnings:
            d["warnings"] = self.warnings
        return d


@dataclass
class ConvertedChapterResult:
    slug: str
    title: str
    markdown_body: str
    first_panna: str | None
    proofread_blocks: list[ProofreadBlockData]
    issues: list[VerificationIssue]


def _replace_pa_inline_gurbani_cites(text: str) -> str:
    """Convert inline Gurbani citation references `(ਪੰਨਾ-440)` / `ਮ: 5 ਪੰਨਾ 680॥` to `ਅੰਗ`."""
    def _repl(m: re.Match[str]) -> str:
        if m.group(1) is not None:
            return f"{m.group(1)}ਅੰਗ{m.group(2)}"
        return f"{m.group(3)}ਅੰਗ{m.group(4)}"
    return _PA_INLINE_GURBANI_CITE_RE.sub(_repl, text)


def convert_punjabi_html_chapter(
    raw_html: str,
    *,
    slug: str,
    block_id_prefix: str,
    fallback_title: str = "",
) -> ConvertedChapterResult:
    """Convert a legacy Punjabi HTML chapter to Markdown + ProofreadBlocks."""
    preprocessed = preprocess_legacy_html(raw_html)
    parser = _LegacyChapterParser(is_punjabi_legacy=True)
    parser.feed(preprocessed)
    if parser._in_p:
        parser._flush_p()

    proofread_blocks: list[ProofreadBlockData] = []
    all_issues: list[VerificationIssue] = []

    semantic_items: list[tuple[str, str]] = []
    first_panna: str | None = None
    block_idx = 0

    for p in parser.paragraphs:
        uni_full = _collapse_ws("".join(r.unicode_text for r in p.runs))
        if not uni_full:
            continue

        btype = classify_punjabi_paragraph(p, uni_full)
        if btype == "panna":
            uni_full = format_pa_ang_citation(uni_full)
            if first_panna is None:
                first_panna = uni_full

        block_warnings: list[str] = []
        active_encodings: list[str] = []
        for r in p.runs:
            if not r.unicode_text.strip():
                continue
            if r.encoding not in active_encodings:
                active_encodings.append(r.encoding)
            if r.encoding in ("AnmolLipi", "AnmolLipiThick", "GurbaniAkharThick", "GURM058"):
                run_issues = verify_gurmukhi_text(
                    r.unicode_text,
                    allow_parenthetical_latin=False,
                )
                all_issues.extend(run_issues)
                for iss in run_issues:
                    block_warnings.append(f"{iss.kind}: {iss.message}")

        enc_label = " + ".join(active_encodings) if active_encodings else "Unicode"
        legacy_joined = _collapse_ws("".join(r.text for r in p.runs))

        block_idx += 1
        proofread_blocks.append(
            ProofreadBlockData(
                id=f"{block_id_prefix}-{block_idx}",
                encoding=enc_label,
                legacy_text=legacy_joined,
                legacy_html=p.raw_html,
                unicode_text=uni_full,
                block_type=btype,
                warnings=block_warnings,
            )
        )
        semantic_items.append((btype, uni_full))

    title_parts: list[str] = []
    idx = 0
    while idx < len(semantic_items) and semantic_items[idx][0] == "title":
        title_parts.append(semantic_items[idx][1])
        idx += 1
    chapter_title = " ".join(title_parts).strip() or fallback_title

    md_blocks: list[str] = []
    if chapter_title:
        md_blocks.append(f"# {chapter_title}")

    while idx < len(semantic_items):
        btype, text = semantic_items[idx]
        if btype == "title":
            md_blocks.append(f"## {text}")
            idx += 1
        elif btype == "subtitle":
            md_blocks.append(f"## {text}")
            idx += 1
        elif btype == "gurbani-quote":
            quote_lines: list[str] = []
            panna_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "gurbani-quote":
                for qln in semantic_items[idx][1].split("\n"):
                    pangtis, inline_cite = split_gurbani_pangtis(qln, lang="pa")
                    quote_lines.extend(pangtis)
                    if inline_cite and inline_cite not in panna_lines:
                        panna_lines.append(inline_cite)
                        if first_panna is None:
                            first_panna = inline_cite
                idx += 1
            while idx < len(semantic_items) and semantic_items[idx][0] == "panna":
                ang_cite = format_pa_ang_citation(semantic_items[idx][1])
                if ang_cite not in panna_lines:
                    panna_lines.append(ang_cite)
                idx += 1
            if quote_lines:
                bq = [f"> {qln}  " for qln in quote_lines]
                if panna_lines:
                    bq.append(f"> — *{', '.join(panna_lines)}*")
                else:
                    bq[-1] = bq[-1].rstrip()
                md_blocks.append("\n".join(bq))
        elif btype == "panna":
            md_blocks.append(f"— *{format_pa_ang_citation(text)}*")
            idx += 1
        else:
            formatted = _PA_LABEL_RE.sub(r"**\1** ", text)
            formatted = _replace_pa_inline_gurbani_cites(formatted)
            md_blocks.append(formatted)
            idx += 1

    return ConvertedChapterResult(
        slug=slug,
        title=chapter_title,
        markdown_body="\n\n".join(md_blocks).strip() + "\n",
        first_panna=first_panna,
        proofread_blocks=proofread_blocks,
        issues=all_issues,
    )


_HI_LABEL_RE = re.compile(r"^(भावार्थ\s*:|उत्तर\s*:|प्रश्न\s*:)\s*")


def clean_hindi_html_chapter(
    raw_html: str,
    *,
    slug: str,
    fallback_title: str = "",
) -> ConvertedChapterResult:
    """Clean a legacy Unicode Hindi HTML chapter into Devanagari Markdown with pangtis and `।`."""
    preprocessed = preprocess_legacy_html(raw_html)
    parser = _LegacyChapterParser(is_punjabi_legacy=False)
    parser.feed(preprocessed)
    if parser._in_p:
        parser._flush_p()

    semantic_items: list[tuple[str, str]] = []
    first_panna: str | None = None

    for p in parser.paragraphs:
        txt = _collapse_ws("".join(r.unicode_text for r in p.runs))
        if not txt:
            continue
        btype = classify_hindi_paragraph(p, txt)
        if btype == "panna":
            txt = format_hi_ang_citation(txt)
            if first_panna is None:
                first_panna = txt
        semantic_items.append((btype, txt))

    title_parts: list[str] = []
    idx = 0
    while idx < len(semantic_items) and semantic_items[idx][0] == "title":
        title_parts.append(semantic_items[idx][1])
        idx += 1
    chapter_title = re.sub(r"\s+", " ", " ".join(title_parts)).strip() or fallback_title
    chapter_title = normalize_hindi_prose_dandas(chapter_title)

    md_blocks: list[str] = []
    if chapter_title:
        md_blocks.append(f"# {chapter_title}")

    while idx < len(semantic_items):
        btype, text = semantic_items[idx]
        if btype in ("title", "subtitle"):
            md_blocks.append(f"## {normalize_hindi_prose_dandas(text)}")
            idx += 1
        elif btype == "gurbani-quote":
            quote_lines: list[str] = []
            panna_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "gurbani-quote":
                for qln in semantic_items[idx][1].split("\n"):
                    pangtis, inline_cite = split_hindi_gurbani_pangtis(qln)
                    quote_lines.extend(pangtis)
                    if inline_cite and inline_cite not in panna_lines:
                        panna_lines.append(inline_cite)
                        if first_panna is None:
                            first_panna = inline_cite
                idx += 1
            while idx < len(semantic_items) and semantic_items[idx][0] == "panna":
                ang_cite = format_hi_ang_citation(semantic_items[idx][1])
                if ang_cite not in panna_lines:
                    panna_lines.append(ang_cite)
                idx += 1
            if quote_lines:
                bq = [f"> {qln}  " for qln in quote_lines]
                if panna_lines:
                    bq.append(f"> — *{', '.join(panna_lines)}*")
                else:
                    bq[-1] = bq[-1].rstrip()
                md_blocks.append("\n".join(bq))
        elif btype == "panna":
            md_blocks.append(f"— *{format_hi_ang_citation(text)}*")
            idx += 1
        elif btype == "signature":
            md_blocks.append(f"*{normalize_hindi_prose_dandas(text)}*")
            idx += 1
        else:
            prose = normalize_hindi_prose_dandas(text)
            formatted = _HI_LABEL_RE.sub(r"**\1** ", prose)
            md_blocks.append(formatted)
            idx += 1

    return ConvertedChapterResult(
        slug=slug,
        title=chapter_title,
        markdown_body="\n\n".join(md_blocks).strip() + "\n",
        first_panna=first_panna,
        proofread_blocks=[],
        issues=[],
    )
