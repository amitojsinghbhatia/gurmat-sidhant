"""Comprehensive unit and integration tests for Gurmukhi converters, transliterator, and content."""

from __future__ import annotations

import json
import re
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.gurmukhi import (
    clean_hindi_html_chapter,
    clean_roman_title,
    convert_anmol_lipi,
    convert_by_font_class,
    convert_gurbani_akhar,
    convert_gurm058,
    convert_punjabi_html_chapter,
    detect_unclassed_gurmukhi_encoding,
    format_hi_ang_citation,
    format_pa_ang_citation,
    gurmukhi_to_devanagari,
    normalize_hindi_prose_dandas,
    preprocess_legacy_html,
    split_gurbani_pangtis,
    split_hindi_gurbani_pangtis,
    strip_category_author_suffix,
    verify_gurmukhi_text,
)

CONTENT_DIR = REPO_ROOT / "src" / "content"
DATA_DIR = REPO_ROOT / "src" / "data"


class TestAnmolLipiConverter(unittest.TestCase):
    """Tests for `AnmolLipi` / `AnmolLipiThick` (`anmol_t.ttf`) -> Unicode Gurmukhi."""

    def test_vowels_and_vowel_bearer_composition(self) -> None:
        self.assertEqual(convert_anmol_lipi("A Aw ie eI au aU ey AY E AO"), "ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ")
        self.assertEqual(convert_anmol_lipi("kau"), "ਕਉ")
        self.assertEqual(convert_anmol_lipi("rhwau"), "ਰਹਾਉ")
        self.assertEqual(convert_anmol_lipi("haumY"), "ਹਉਮੈ")
        self.assertEqual(convert_anmol_lipi("dys AOr n Bys"), "ਦੇਸ ਔਰ ਨ ਭੇਸ")
        self.assertEqual(convert_anmol_lipi("gurU kOx sI ?"), "ਗੁਰੂ ਕੌਣ ਸੀ ?")

    def test_sihari_reordering_simple_and_clusters(self) -> None:
        self.assertEqual(convert_anmol_lipi("ik"), "ਕਿ")
        self.assertEqual(convert_anmol_lipi("ijnI Awqmu cIinAw"), "ਜਿਨੀ ਆਤਮੁ ਚੀਨਿਆ")
        self.assertEqual(convert_anmol_lipi("iSvw"), "ਸ਼ਿਵਾ")
        self.assertEqual(convert_anmol_lipi("izMdgI"), "ਜ਼ਿੰਦਗੀ")
        self.assertEqual(convert_anmol_lipi("ibRQw"), "ਬ੍ਰਿਥਾ")
        self.assertEqual(convert_anmol_lipi("iqRgd"), "ਤ੍ਰਿਗਦ")
        self.assertEqual(convert_anmol_lipi("ik®pw"), "ਕ੍ਰਿਪਾ")
        self.assertEqual(convert_anmol_lipi("imlin@"), "ਮਿਲਨ੍ਹਿ")

    def test_nasals_tippi_bindi_and_addak(self) -> None:
        self.assertEqual(convert_anmol_lipi("AMqr kI duibDw AMqir mrY ]"), "ਅੰਤਰ ਕੀ ਦੁਬਿਧਾ ਅੰਤਰਿ ਮਰੈ ॥")
        self.assertEqual(convert_anmol_lipi("prmwn\u00B5dw"), "ਪਰਮਾਨੰਦਾ")
        self.assertEqual(convert_anmol_lipi("pYn\u03BCidAw"), "ਪੈਨੰਦਿਆ")
        self.assertEqual(convert_anmol_lipi("hoNdw PVIAgu"), "ਹੋਂਦਾ ਫੜੀਅਗੁ")
        self.assertEqual(convert_anmol_lipi("jW pkiV clwieAw kwil qW"), "ਜਾਂ ਪਕੜਿ ਚਲਾਇਆ ਕਾਲਿ ਤਾਂ")
        self.assertEqual(convert_anmol_lipi("inSwnIAW"), "ਨਿਸ਼ਾਨੀਆਂ")
        self.assertEqual(convert_anmol_lipi("j`qR q`qR"), "ਜੱਤ੍ਰ ਤੱਤ੍ਰ")
        self.assertEqual(convert_anmol_lipi("Axif`T"), "ਅਣਡਿੱਠ")
        self.assertEqual(convert_anmol_lipi("au~qr :-"), "ਉੱਤਰ :-")

    def test_canonical_combining_mark_reordering_and_gurbani_dual_matra(self) -> None:
        self.assertEqual(convert_anmol_lipi("mn qMU joiq srUp hY"), "ਮਨ ਤੂੰ ਜੋਤਿ ਸਰੂਪ ਹੈ")
        self.assertEqual(convert_anmol_lipi("Bjhu guoibMd BUil mq jwhu ]"), "ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥")

    def test_pairin_haha_rara_vava_yaya_and_low_aunkar(self) -> None:
        self.assertEqual(convert_anmol_lipi("ijnH min Bau iqnHw"), "ਜਿਨ੍ਹ ਮਨਿ ਭਉ ਤਿਨ੍ਹਾ")
        self.assertEqual(convert_anmol_lipi("sau Elwm@y"), "ਸਉ ਓਲਾਮ੍ਹੇ")
        self.assertEqual(convert_anmol_lipi("sMn@I"), "ਸੰਨ੍ਹੀ")
        self.assertEqual(convert_anmol_lipi("pRwxI"), "ਪ੍ਰਾਣੀ")
        self.assertEqual(convert_anmol_lipi("c`k\u00AE b`k\u00AE"), "ਚੱਕ੍ਰ ਬੱਕ੍ਰ")
        self.assertEqual(convert_anmol_lipi("mMqR\u00FC"), "ਮੰਤ੍ਰੁ")
        self.assertEqual(convert_anmol_lipi("imqR sqR\u00FC"), "ਮਿਤ੍ਰ ਸਤ੍ਰੁ")
        self.assertEqual(convert_anmol_lipi("srb ibs\u00CD ricE"), "ਸਰਬ ਬਿਸ੍ਵ ਰਚਿਓ")
        self.assertEqual(convert_anmol_lipi("Ad\u00CDY"), "ਅਦ੍ਵੈ")
        self.assertEqual(convert_anmol_lipi("D\u00B4wn\u00B5"), "ਧ੍ਯਾਨੰ")

    def test_nukta_nga_nya_digits_and_punctuation(self) -> None:
        self.assertEqual(convert_anmol_lipi("S ^ Z z & L"), "ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼")
        self.assertEqual(convert_anmol_lipi("sI| Cqwrw"), "ਸੀਙ ਛਤਾਰਾ")
        self.assertEqual(convert_anmol_lipi("pM|u"), "ਪੰਙੁ")
        self.assertEqual(convert_anmol_lipi("suM\\y Gr kw pwhuxw"), "ਸੁੰਞੇ ਘਰ ਕਾ ਪਾਹੁਣਾ")
        self.assertEqual(convert_anmol_lipi("pMnw 661"), "ਪੰਨਾ 661")
        self.assertEqual(convert_anmol_lipi("m\u00DA 1 ]"), "ਮਃ 1 ॥")
        self.assertEqual(convert_anmol_lipi("[ ] <> \u00A1\u00C6"), "। ॥ ੴ ੴ")
        self.assertEqual(convert_anmol_lipi("\u00F1\u00F2\u00F3\u00FA"), "੧੨੩੦")


class TestGurbaniAkharThickConverter(unittest.TestCase):
    """Tests for `GurbaniAkharThick` (`GurbaniAkharThick.ttf`) -> Unicode Gurmukhi."""

    def test_gurmukhi_numerals_and_verses(self) -> None:
        self.assertEqual(convert_gurbani_akhar("0123456789"), "੦੧੨੩੪੫੬੭੮੯")
        self.assertEqual(convert_gurbani_akhar("1"), "੧")
        self.assertEqual(convert_gurbani_akhar("39"), "੩੯")
        self.assertEqual(
            convert_gurbani_akhar("mwns jnm kw eyhI lwhu ]1] rhwau ]"),
            "ਮਾਨਸ ਜਨਮ ਕਾ ਏਹੀ ਲਾਹੁ ॥੧॥ ਰਹਾਉ ॥",
        )


class TestGurm058Converter(unittest.TestCase):
    """Tests for `GURM058` (`gurm058.ttf`) -> Unicode Gurmukhi."""

    def test_vowels_consonants_and_sihari_reordering(self) -> None:
        self.assertEqual(convert_gurm058("n nk fJ Jh T[ T{ J/ n? U n\""), "ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ")
        self.assertEqual(
            convert_gurm058("wB[Zyk d/j XkoB dk gq:'iB fGzB fGzB wZsK dk tZyok tZyok j?."),
            "ਮਨੁੱਖਾ ਦੇਹ ਧਾਰਨ ਦਾ ਪ੍ਰਯੋਜਨ ਭਿੰਨ ਭਿੰਨ ਮੱਤਾਂ ਦਾ ਵੱਖਰਾ ਵੱਖਰਾ ਹੈ।",
        )
        self.assertEqual(convert_gurm058("f}zdrh"), "ਜ਼ਿੰਦਗੀ")
        self.assertEqual(convert_gurm058("fFeko"), "ਸ਼ਿਕਾਰ")
        self.assertEqual(convert_gurm058("fBFkBhnK"), "ਨਿਸ਼ਾਨੀਆਂ")
        self.assertEqual(convert_gurm058("fsqFBk"), "ਤ੍ਰਿਸ਼ਨਾ")
        self.assertEqual(convert_gurm058("fdqFNKs"), "ਦ੍ਰਿਸ਼ਟਾਂਤ")

    def test_pairin_consonants_nu_ligature_and_mark_reordering(self) -> None:
        self.assertEqual(convert_gurm058("fJBQK"), "ਇਨ੍ਹਾਂ")
        self.assertEqual(convert_gurm058("gVQD"), "ਪੜ੍ਹਣ")
        self.assertEqual(convert_gurm058(";±k;K"), "ਸ੍ਵਾਸਾਂ")
        self.assertEqual(convert_gurm058(";±?-t;heoD"), "ਸ੍ਵੈ-ਵਸੀਕਰਣ")
        self.assertEqual(convert_gurm058("d?±F"), "ਦ੍ਵੈਸ਼")
        self.assertEqual(convert_gurm058(";wz[do"), "ਸਮੁੰਦਰ")
        self.assertEqual(convert_gurm058("sz{"), "ਤੂੰ")
        self.assertEqual(convert_gurm058("EZ[e"), "ਥੁੱਕ")
        self.assertEqual(convert_gurm058("eZ[s/"), "ਕੁੱਤੇ")
        self.assertEqual(convert_gurm058("tKrz{"), "ਵਾਂਗੂੰ")
        self.assertEqual(convert_gurm058("f;ZyK ~"), "ਸਿੱਖਾਂ ਨੂੰ")
        self.assertEqual(convert_gurm058("s?~"), "ਤੈਨੂੰ")
        self.assertEqual(convert_gurm058(";[zR/ xo"), "ਸੁੰਞੇ ਘਰ")

    def test_nukta_consonants_quotes_and_punctuation(self) -> None:
        self.assertEqual(convert_gurm058("F ] | } \\"), "ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼")
        self.assertEqual(convert_gurm058("r[owfs cowkT[Adh J/ L-"), "ਗੁਰਮਤਿ ਫਰਮਾਉਂਦੀ ਏ :-")
        self.assertEqual(convert_gurm058("eh f;XKs j? <"), "ਕੀ ਸਿਧਾਂਤ ਹੈ ?")
        self.assertEqual(convert_gurm058("gzi$S/ ;\" o[gJ/"), "ਪੰਜ/ਛੇ ਸੌ ਰੁਪਏ")
        self.assertEqual(convert_gurm058("HHHHHHHH"), "........")
        self.assertEqual(convert_gurm058("@@;fsr[o{##"), "“ਸਤਿਗੁਰੂ”")
        self.assertEqual(convert_gurm058("@;cbsk#"), "‘ਸਫਲਤਾ’")
        self.assertEqual(convert_gurm058("XBk;oh wL 5 gzBk 680.."), "ਧਨਾਸਰੀ ਮ: 5 ਪੰਨਾ 680॥")


class TestGurmukhiToDevanagariTransliterator(unittest.TestCase):
    """Tests for deterministic Gurmukhi -> Devanagari transliterator & Kirtan cleaners."""

    def test_vowels_consonants_conjuncts_and_numerals(self) -> None:
        self.assertEqual(
            gurmukhi_to_devanagari("ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ"),
            "अ आ इ ई उ ऊ ए ऐ ओ औ",
        )
        self.assertEqual(
            gurmukhi_to_devanagari("ਐਸੀ ਕ੍ਰਿਪਾ ਕਰਹੁ ਪ੍ਰਭ ਮੇਰੇ"),
            "ऐसी क्रिपा करहु प्रभ मेरे",
        )
        self.assertEqual(
            gurmukhi_to_devanagari("ਮਨ ਤੇ ਧੋਖਾ ਤਾਂ ਲਹੈ ॥੧॥"),
            "मन ते धोखा तां लहै ॥१॥",
        )
        self.assertEqual(
            gurmukhi_to_devanagari("ਅਬ ਕੀ ਬਾਰ ਬਖਸਿ ਬੰਦੇ ਕਉ"),
            "अब की बार बखसि बंदे कउ",
        )

    def test_nukta_sh_rarra_and_addak_gemination(self) -> None:
        # Both precomposed (`ਸ਼`, `ਫ਼`, `ਜ਼`) and decomposed (`ਸ਼`, `ਫ਼`, `ਜ਼`) forms
        self.assertEqual(
            gurmukhi_to_devanagari("ਤੀਰਥ ਇਸ਼ਨਾਨ ਨਿਸ਼ਫ਼ਲ ਹਨ"),
            "तीरथ इशनान निशफ़ल हन",
        )
        self.assertEqual(
            gurmukhi_to_devanagari("ਹੁਕਮ ਰਜ਼ਾਈ ਕੀ ਹੈ ?"),
            "हुकम रज़ाई की है ?",
        )
        self.assertEqual(gurmukhi_to_devanagari("ਗੁਰਬਾਣੀ ਜੋੜਨਾ"), "गुरबाणी जोड़ना")
        # Addak before unaspirated & aspirated stops
        self.assertEqual(gurmukhi_to_devanagari("ਸੱਚ ਰੱਬ ਇੱਕ"), "सच्च रब्ब इक्क")
        self.assertEqual(gurmukhi_to_devanagari("ਸਿੱਖੀ ਕਿੱਥੇ ਅਣਡਿੱਠ ਬੁੱਧ"), "सिक्खी कित्थे अणडिट्ठ बुद्ध")

    def test_clean_roman_title_and_category_suffix_stripper(self) -> None:
        self.assertEqual(clean_roman_title("A. Man Te Dhokha Ta Lahe"), "Man Te Dhokha Ta Lahe")
        self.assertEqual(clean_roman_title("SA04-0102 Mere Satgura"), "Mere Satgura")
        self.assertEqual(clean_roman_title("01. Jeewan  Manorath"), "Jeewan Manorath")
        self.assertEqual(clean_roman_title("07Biii. Bani Te Naam Ik Hai"), "Bani Te Naam Ik Hai")
        self.assertEqual(clean_roman_title("Mool Mantar - II"), "Mool Mantar - II")
        self.assertEqual(
            strip_category_author_suffix("Sifat Te Ardas ( A to M ) - Dr. Kartar Singh Ji"),
            "Sifat Te Ardas (A to M)",
        )
        self.assertEqual(
            strip_category_author_suffix("Arth Sukhmani Sahib - S. Baljeet Singh Ji"),
            "Arth Sukhmani Sahib",
        )


class TestMixedHtmlPipelineAndVerifier(unittest.TestCase):
    """Tests for mixed-encoding HTML chapters, Hindi pangti/danda cleaner, and remnant verifier."""

    def test_mixed_encodings_in_single_chapter_with_ang_citation(self) -> None:
        sample_html = """
        <p class='alignquote'><span class='fontAnmolLipiThickTitle'>jIvn mnorQ</span></p>
        <p class='alignbody'><span class='fontGurm058'>n?t&apos;fbT[FB&nbsp;</span><span class='fontArial'>(Evolution)</span><span class='fontGurm058'>&nbsp;Gkt ftek;.</span></p>
        <p class='alignquote'><span class='fontAnmolLipiThick'>Bjhu guoibMd BUil mq jwhu ]</span><span class='fontGurbaniAkharThick'>1</span><span class='fontAnmolLipiThick'>] rhwau ]</span></p>
        <p class='alignpanna'><span class='fontAnmolLipiThick'>pMnw 1159</span></p>
        <p class='alignbody'><span class='fontAnmolLipiThick'>Bwv ArQ :-&nbsp;</span><span class='fontGurm058'>T[; wkbe ~ Gi.</span></p>
        """
        res = convert_punjabi_html_chapter(sample_html, slug="gdms/ch01", block_id_prefix="ch01")
        self.assertEqual(res.title, "ਜੀਵਨ ਮਨੋਰਥ")
        self.assertEqual(res.first_panna, "ਅੰਗ 1159")
        self.assertEqual(res.issues, [])
        self.assertIn("ਐਵੋਲਿਉਸ਼ਨ (Evolution) ਭਾਵ ਵਿਕਾਸ।", res.markdown_body)
        self.assertIn("> ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥੧॥ ਰਹਾਉ ॥", res.markdown_body)
        self.assertIn("> — *ਅੰਗ 1159*", res.markdown_body)
        self.assertNotIn("ਪੰਨਾ", res.markdown_body)
        self.assertIn("**ਭਾਵ ਅਰਥ :-** ਉਸ ਮਾਲਕ ਨੂੰ ਭਜ।", res.markdown_body)

    def test_malformed_html_repair_and_unclassed_detection(self) -> None:
        raw = (
            "<p  ;\">;qh ;fsr[o{ wjkoki.</p>\n"
            "<p class='alignbody'><span class='fontGurm058'>fJj rZb.</span></p>\n"
            " class='alignbody'><span class='fontGurm058'>fJj rZb.</span></p>\n"
        )
        repaired = preprocess_legacy_html(raw)
        self.assertEqual(repaired.count("fJj rZb."), 1)
        self.assertEqual(detect_unclassed_gurmukhi_encoding(";qh ;fsr[o{ wjkoki."), "GURM058")
        res = convert_punjabi_html_chapter(raw, slug="test", block_id_prefix="t")
        self.assertEqual(len(res.proofread_blocks), 2)
        self.assertIn("ਸ੍ਰੀ ਸਤਿਗੁਰੂ ਮਹਾਰਾਜ।", res.markdown_body)

    def test_font_class_dispatcher(self) -> None:
        self.assertEqual(convert_by_font_class("jIvn", "fontAnmolLipiThickTitle"), ("ਜੀਵਨ", "AnmolLipiThick"))
        self.assertEqual(convert_by_font_class("12", "fontGurbaniAkharThick"), ("੧੨", "GurbaniAkharThick"))
        self.assertEqual(convert_by_font_class("ihtB", "fontGurm058"), ("ਜੀਵਨ", "GURM058"))
        self.assertEqual(convert_by_font_class("(Evolution)", "fontArial"), ("(Evolution)", "Arial"))

    def test_verifier_flags_ascii_and_legacy_remnants(self) -> None:
        self.assertEqual(verify_gurmukhi_text("ਜੀਵਨ ਮਨੋਰਥ — ਅੰਗ 661 ॥"), [])
        ascii_issues = verify_gurmukhi_text("ਜੀਵਨ mnorQ")
        self.assertTrue(any(i.kind == "ascii_remnant" for i in ascii_issues))
        sym_issues = verify_gurmukhi_text("ਸਿੱਖਾਂ ~ ਮਨੁੱਖਾ [")
        self.assertEqual(sum(1 for i in sym_issues if i.kind == "legacy_symbol_remnant"), 2)
        orphan_issues = verify_gurmukhi_text(" \u0A3Fਸਿੱਖ")
        self.assertTrue(any(i.kind == "orphan_combining_mark" for i in orphan_issues))
        uncomp_issues = verify_gurmukhi_text("ੳੁਸ")
        self.assertTrue(any(i.kind == "uncomposed_vowel" for i in uncomp_issues))
        misord_issues = verify_gurmukhi_text("ਤੰੂ")
        self.assertTrue(any(i.kind == "misordered_combining_mark" for i in misord_issues))

    def test_punjabi_and_hindi_pangti_splitter_multi_markers(self) -> None:
        # User's exact 4-pangti Gurmukhi example (preserving `ਗੁੋਬਿੰਦ` orthography)
        line1 = "ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥ ਮਾਨਸ ਜਨਮ ਕਾ ਏਹੀ ਲਾਹੁ ॥੧॥ ਰਹਾਉ ॥"
        line2 = "ਜਬ ਲਗੁ ਜਰਾ ਰੋਗੁ ਨਹੀ ਆਇਆ ॥ ਜਬ ਲਗੁ ਕਾਲਿ ਗ੍ਰਸੀ ਨਹੀ ਕਾਇਆ ॥"
        p1, c1 = split_gurbani_pangtis(line1, lang="pa")
        p2, c2 = split_gurbani_pangtis(line2, lang="pa")
        self.assertIsNone(c1)
        self.assertIsNone(c2)
        self.assertEqual(
            p1 + p2,
            [
                "ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥",
                "ਮਾਨਸ ਜਨਮ ਕਾ ਏਹੀ ਲਾਹੁ ॥੧॥ ਰਹਾਉ ॥",
                "ਜਬ ਲਗੁ ਜਰਾ ਰੋਗੁ ਨਹੀ ਆਇਆ ॥",
                "ਜਬ ਲਗੁ ਕਾਲਿ ਗ੍ਰਸੀ ਨਹੀ ਕਾਇਆ ॥",
            ],
        )

        # Compound verse numbers (`॥੧॥੪॥`, `॥1॥`), glued text after `॥`, and single-pangti line
        p_comp, _ = split_gurbani_pangtis(
            "ਨਾਨਕ ਦਾਸੁ ਇਹੈ ਸੁਖੁ ਮਾਗੈ ॥੧॥੪॥ ਮਃ ੧ ॥ਸਉ ਓਲਾਮ੍ਹੇ ਦਿਨੈ ਕੇ ॥",
            lang="pa",
        )
        self.assertEqual(
            p_comp,
            [
                "ਨਾਨਕ ਦਾਸੁ ਇਹੈ ਸੁਖੁ ਮਾਗੈ ॥੧॥੪॥",
                "ਮਃ ੧ ॥",
                "ਸਉ ਓਲਾਮ੍ਹੇ ਦਿਨੈ ਕੇ ॥",
            ],
        )
        p_single, _ = split_gurbani_pangtis("ਆਤਮਾ ਪਰਾਤਮਾ ਏਕੋ ਕਰੈ ॥", lang="pa")
        self.assertEqual(p_single, ["ਆਤਮਾ ਪਰਾਤਮਾ ਏਕੋ ਕਰੈ ॥"])

        # Devanagari equivalents
        p_hi, c_hi = split_gurbani_pangtis(
            "भजहु गुबिंद भूलि मत जाहु ॥ मानस जनम का एही लाहु ॥१॥ रहाउ ॥ पन्ना 1159",
            lang="hi",
        )
        self.assertEqual(
            p_hi,
            [
                "भजहु गुबिंद भूलि मत जाहु ॥",
                "मानस जनम का एही लाहु ॥१॥ रहाउ ॥",
            ],
        )
        self.assertEqual(c_hi, "अंग 1159")

    def test_hindi_pangti_splitter_dandas_and_ang_citations(self) -> None:
        pangtis, cite = split_hindi_gurbani_pangtis(
            "भई परापति मानुख देहुरीआ ॥ गोबिंद मिलण की इह तेरी बरीआ ॥१॥रहाउ॥ पन्ना 12"
        )
        self.assertEqual(
            pangtis,
            [
                "भई परापति मानुख देहुरीआ ॥",
                "गोबिंद मिलण की इह तेरी बरीआ ॥१॥ रहाउ ॥",
            ],
        )
        self.assertEqual(cite, "अंग 12")
        self.assertEqual(format_pa_ang_citation("ਪੰਨਾ 661"), "ਅੰਗ 661")
        self.assertEqual(format_hi_ang_citation("पृष्ठ 108"), "अंग 108")

        prose = (
            "विद्वान (Ph. D) कहते हैं . स. बलजीत सिंह (1937-2006), आई.पी.एस. (रिटा.) "
            "तथा ए. एस. गरेवाल और जी. एस कोहली ने म. 1 पर विचार की. मौज करो (Eat and Be Merry)."
        )
        cleaned = normalize_hindi_prose_dandas(prose)
        self.assertIn("(Ph. D) कहते हैं।", cleaned)
        self.assertIn("स. बलजीत सिंह (1937-2006), आई.पी.एस. (रिटा.)", cleaned)
        self.assertIn("ए. एस. गरेवाल और जी. एस कोहली", cleaned)
        self.assertIn("म. 1 पर विचार की।", cleaned)
        self.assertTrue(cleaned.endswith("(Eat and Be Merry)।"))

        hi_html = """
        <p class='hintitle'>जीवन&nbsp;उद्धेश्य</p>
        <p class='hinquote'>आतमा परातमा एको करै ॥ अंतर की दुबिधा अंतरि मरै ॥</p>
        <p class='hinpanna'><strong>पन्ना&nbsp;</strong><span>661</span></p>
        <p class='hintext'><strong>भावार्थ :&nbsp;</strong>आत्मा और परमात्मा को एक करे.</p>
        """
        res = clean_hindi_html_chapter(hi_html, slug="gdms/ch01")
        self.assertEqual(res.title, "जीवन उद्धेश्य")
        self.assertEqual(res.first_panna, "अंग 661")
        self.assertIn("> आतमा परातमा एको करै ॥  \n> अंतर की दुबिधा अंतरि मरै ॥  \n> — *अंग 661*", res.markdown_body)
        self.assertIn("**भावार्थ :** आत्मा और परमात्मा को एक करे।", res.markdown_body)


class TestGeneratedContentAndCatalogIntegrity(unittest.TestCase):
    """End-to-end checks on `src/content/{pa,hi}` and `src/data/{authors,categories,recordings}.json`."""

    def test_required_punjabi_and_hindi_chapters_exist_and_use_ang(self) -> None:
        all_slugs = ["intro"] + [f"gdms/ch{i:02d}" for i in range(1, 19)]
        for slug in all_slugs:
            pa_file = CONTENT_DIR / "pa" / f"{slug}.md"
            hi_file = CONTENT_DIR / "hi" / f"{slug}.md"
            self.assertTrue(pa_file.is_file(), f"Missing {pa_file}")
            self.assertTrue(hi_file.is_file(), f"Missing {hi_file}")

            pa_text = pa_file.read_text(encoding="utf-8")
            hi_text = hi_file.read_text(encoding="utf-8")
            pa_fm, pa_body = pa_text.split("\n---\n", 1)
            hi_fm, hi_body = hi_text.split("\n---\n", 1)

            # Chapter-top `panna:` frontmatter was retired in #68
            self.assertNotIn("\npanna:", pa_fm)
            self.assertNotIn("\npanna:", hi_fm)

            # Citation lines must use ਅੰਗ / अंग (never ਪੰਨਾ / पन्ना / पृष्ठ)
            # and every Gurbani quote line must contain at most one pangti!
            trail_marker_re = re.compile(
                r"॥(?:\s*[\d੦-੯०-९]+\s*॥)*(?:\s*(?:ਰਹਾਉ(?:\s*ਦੂਜਾ)?|रहाउ(?:\s*दूजा)?)\s*॥)?"
                r"(?:\s*[\d੦-੯०-९]+\s*॥)*(?:\s*\.{2,})?(?:\s*[”\"'])?\s*$"
            )
            for ln in pa_body.splitlines():
                s = ln.strip()
                if s.startswith("> — *"):
                    self.assertNotIn("ਪੰਨਾ", s, f"Legacy ਪੰਨਾ citation in {pa_file}: {s}")
                elif s.startswith(">"):
                    pangti = s.lstrip("> ").strip()
                    self.assertNotIn(
                        "॥",
                        trail_marker_re.sub("", pangti),
                        f"Multi-pangti line remaining in {pa_file}: {pangti}",
                    )
            for ln in hi_body.splitlines():
                s = ln.strip()
                if s.startswith("> — *"):
                    self.assertNotIn("पन्ना", s, f"Legacy पन्ना citation in {hi_file}: {s}")
                    self.assertNotIn("पृष्ठ", s, f"Legacy पृष्ठ citation in {hi_file}: {s}")
                elif s.startswith(">"):
                    pangti = s.lstrip("> ").strip()
                    self.assertNotIn(
                        "॥",
                        trail_marker_re.sub("", pangti),
                        f"Multi-pangti line remaining in {hi_file}: {pangti}",
                    )

            issues = verify_gurmukhi_text(
                pa_body,
                allow_parenthetical_latin=True,
                allow_markdown_syntax=True,
                allowed_latin_tokens=frozenset({
                    "Introduction",
                    "Website",
                    "Air",
                    "Conditioner",
                    "Reality",
                    "Entity",
                    "Nominative",
                    "Case",
                    "Standard",
                    "Psychology",
                }),
            )
            self.assertEqual(issues, [], f"Verification issues in {pa_file}: {issues[:3]}")

            self.assertTrue(any("\u0900" <= c <= "\u097F" for c in hi_body))
            self.assertNotIn("<span", hi_body)
            self.assertNotIn("&nbsp;", hi_body)

    def test_proofread_directory_absent_and_in_memory_schema_clean(self) -> None:
        self.assertFalse((CONTENT_DIR / "proofread").exists())
        sample_html = (
            "<p class='alignquote'><span class='fontAnmolLipiThickTitle'>jIvn mnorQ</span></p>"
            "<p class='alignbody'><span class='fontGurm058'>r[owfs cowkT[Adh J/ L-</span></p>"
        )
        res = convert_punjabi_html_chapter(sample_html, slug="gdms/ch01", block_id_prefix="ch01")
        for block_obj in res.proofread_blocks:
            block = block_obj.to_dict()
            self.assertIn("unicodeText", block)
            self.assertFalse(block.get("warnings"))

    def test_kirtan_authors_categories_recordings_and_review_json(self) -> None:
        authors = json.loads((DATA_DIR / "authors.json").read_text(encoding="utf-8"))
        categories = json.loads((DATA_DIR / "categories.json").read_text(encoding="utf-8"))
        recordings = json.loads((DATA_DIR / "recordings.json").read_text(encoding="utf-8"))
        review = json.loads((REPO_ROOT / "tools" / "gurmukhi" / "review-needed.json").read_text(encoding="utf-8"))

        self.assertEqual(len(authors), 2)
        for a in authors:
            self.assertTrue(a.get("namePa"))
            self.assertTrue(a.get("nameHi"))
            self.assertTrue(a.get("nameRoman"))

        self.assertIn(len(categories), (7, 8))
        for c in categories:
            self.assertTrue(c.get("namePa"))
            self.assertTrue(c.get("nameHi"))
            self.assertTrue(c.get("nameRoman"))
            self.assertNotIn("Kartar Singh", c["name"])
            self.assertNotIn("Baljeet Singh", c["name"])
            self.assertEqual(c["name"], c["nameRoman"])

        self.assertEqual(len(recordings), 371)
        for r in recordings:
            pa = r.get("gurmukhiTitle", "")
            hi = r.get("titleHi", "")
            ro = r.get("titleRoman", "")
            self.assertTrue(pa, f"Missing gurmukhiTitle on {r['id']}")
            self.assertTrue(hi, f"Missing titleHi on {r['id']}")
            self.assertTrue(ro, f"Missing titleRoman on {r['id']}")
            # Zero unconverted Gurmukhi characters inside `titleHi`
            self.assertFalse(
                any("\u0A01" <= ch <= "\u0A73" or "\u0A75" <= ch <= "\u0A7F" for ch in hi),
                f"Unconverted Gurmukhi in titleHi on {r['id']}: {hi!r}",
            )
            # Zero leading "A. " or "01. " prefixes in `titleRoman`
            self.assertIsNone(
                re.match(r"^(?:[A-Z]\.\s+|\d{1,2}[A-Za-z]{0,5}\.\s+)", ro),
                f"Unstripped prefix in titleRoman on {r['id']}: {ro!r}",
            )

        self.assertGreaterEqual(review.get("count", 0), 10)
        self.assertEqual(len(review.get("items", [])), review["count"])


if __name__ == "__main__":
    unittest.main()
