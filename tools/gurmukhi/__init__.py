"""Legacy ASCII Gurmukhi converters, Devanagari transliterator, verifier, and HTML pipeline."""

from .converters import (
    ANMOL_LIPI_CHAR_MAP,
    GURBANI_AKHAR_CHAR_MAP,
    GURM058_CHAR_MAP,
    EncodingName,
    convert_anmol_lipi,
    convert_by_font_class,
    convert_gurbani_akhar,
    convert_gurm058,
)
from .html_pipeline import (
    ConvertedChapterResult,
    ProofreadBlockData,
    clean_hindi_html_chapter,
    convert_punjabi_html_chapter,
    detect_unclassed_gurmukhi_encoding,
    format_hi_ang_citation,
    format_pa_ang_citation,
    normalize_hindi_prose_dandas,
    preprocess_legacy_html,
    split_gurbani_pangtis,
    split_hindi_gurbani_pangtis,
)
from .transliterate import (
    clean_roman_title,
    gurmukhi_to_devanagari,
    strip_category_author_suffix,
)
from .verify import VerificationIssue, verify_gurmukhi_text

__all__ = [
    "ANMOL_LIPI_CHAR_MAP",
    "GURBANI_AKHAR_CHAR_MAP",
    "GURM058_CHAR_MAP",
    "EncodingName",
    "ConvertedChapterResult",
    "ProofreadBlockData",
    "VerificationIssue",
    "clean_hindi_html_chapter",
    "clean_roman_title",
    "convert_anmol_lipi",
    "convert_by_font_class",
    "convert_gurbani_akhar",
    "convert_gurm058",
    "convert_punjabi_html_chapter",
    "detect_unclassed_gurmukhi_encoding",
    "format_hi_ang_citation",
    "format_pa_ang_citation",
    "gurmukhi_to_devanagari",
    "normalize_hindi_prose_dandas",
    "preprocess_legacy_html",
    "split_gurbani_pangtis",
    "split_hindi_gurbani_pangtis",
    "strip_category_author_suffix",
    "verify_gurmukhi_text",
]
