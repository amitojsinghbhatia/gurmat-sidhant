"""Legacy ASCII Gurmukhi to Unicode Gurmukhi converters, verifier, and HTML pipeline."""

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
    preprocess_legacy_html,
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
    "convert_anmol_lipi",
    "convert_by_font_class",
    "convert_gurbani_akhar",
    "convert_gurm058",
    "convert_punjabi_html_chapter",
    "detect_unclassed_gurmukhi_encoding",
    "preprocess_legacy_html",
    "verify_gurmukhi_text",
]
