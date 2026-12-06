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
_PA_PANNA_RE = re.compile(r"^ਪੰਨਾ\s+\d+\s*$")
_HI_PANNA_RE = re.compile(r"^पन्ना\s+\d+\s*$")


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
    # Characteristic GURM058 markers: `;` (ਸ), `/` (ੇ), `[` (ੁ), `{` (ੂ), `~` (ਨੂੰ)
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
            # In v1 ch05, ch07, ch08, an orphan line missing `<p` immediately
            # duplicates the preceding paragraph verbatim; skip if duplicate, else wrap.
            inner = _ORPHAN_LINE_ATTR_RE.sub("", s).strip()
            if prev_inner is not None and inner == prev_inner:
                continue
            s = "<p class='alignbody'>" + inner
        # Track inner content of `<p ...>...</p>` to deduplicate broken paste lines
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
        self._runs: list[tuple[str, str]] = []  # (font_class, raw_decoded_text)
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
        # Filter pure dotted separator lines like `..........` inside quotes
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

    # Collect non-empty semantic blocks
    semantic_items: list[tuple[str, str]] = []  # (block_type, unicode_text)
    first_panna: str | None = None
    block_idx = 0

    for p in parser.paragraphs:
        uni_full = _collapse_ws("".join(r.unicode_text for r in p.runs))
        if not uni_full:
            continue

        btype = classify_punjabi_paragraph(p, uni_full)
        if btype == "panna" and first_panna is None:
            first_panna = uni_full

        # Verify each Gurmukhi run strictly (no ASCII letters allowed inside Gurmukhi fonts!)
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

    # Merge consecutive `title` lines at the top of the chapter into one H1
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
            # Mid-chapter secondary title
            md_blocks.append(f"## {text}")
            idx += 1
        elif btype == "subtitle":
            md_blocks.append(f"## {text}")
            idx += 1
        elif btype == "gurbani-quote":
            quote_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "gurbani-quote":
                for qln in semantic_items[idx][1].split("\n"):
                    if qln.strip():
                        quote_lines.append(qln.strip())
                idx += 1
            panna_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "panna":
                if semantic_items[idx][1] not in panna_lines:
                    panna_lines.append(semantic_items[idx][1])
                idx += 1
            bq = [f"> {qln}  " for qln in quote_lines]
            if panna_lines:
                bq.append(f"> — *{', '.join(panna_lines)}*")
            elif bq:
                bq[-1] = bq[-1].rstrip()
            md_blocks.append("\n".join(bq))
        elif btype == "panna":
            md_blocks.append(f"— *{text}*")
            idx += 1
        else:
            # Prose paragraph: bold leading `ਭਾਵ ਅਰਥ :-` / `ਉੱਤਰ :-` / `ਪ੍ਰਸ਼ਨ :-`
            formatted = _PA_LABEL_RE.sub(r"**\1** ", text)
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
    """Clean a legacy Unicode Hindi HTML chapter into Devanagari Markdown."""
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
        if btype == "panna" and first_panna is None:
            first_panna = txt
        semantic_items.append((btype, txt))

    title_parts: list[str] = []
    idx = 0
    while idx < len(semantic_items) and semantic_items[idx][0] == "title":
        title_parts.append(semantic_items[idx][1])
        idx += 1
    chapter_title = re.sub(r"\s+", " ", " ".join(title_parts)).strip() or fallback_title

    md_blocks: list[str] = []
    if chapter_title:
        md_blocks.append(f"# {chapter_title}")

    while idx < len(semantic_items):
        btype, text = semantic_items[idx]
        if btype in ("title", "subtitle"):
            md_blocks.append(f"## {text}")
            idx += 1
        elif btype == "gurbani-quote":
            quote_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "gurbani-quote":
                for qln in semantic_items[idx][1].split("\n"):
                    if qln.strip():
                        quote_lines.append(qln.strip())
                idx += 1
            panna_lines: list[str] = []
            while idx < len(semantic_items) and semantic_items[idx][0] == "panna":
                if semantic_items[idx][1] not in panna_lines:
                    panna_lines.append(semantic_items[idx][1])
                idx += 1
            bq = [f"> {qln}  " for qln in quote_lines]
            if panna_lines:
                bq.append(f"> — *{', '.join(panna_lines)}*")
            elif bq:
                bq[-1] = bq[-1].rstrip()
            md_blocks.append("\n".join(bq))
        elif btype == "panna":
            md_blocks.append(f"— *{text}*")
            idx += 1
        elif btype == "signature":
            md_blocks.append(f"*{text}*")
            idx += 1
        else:
            formatted = _HI_LABEL_RE.sub(r"**\1** ", text)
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
