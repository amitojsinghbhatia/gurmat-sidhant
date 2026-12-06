"""Comprehensive unit and integration tests for Gurmukhi legacy font converters."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.gurmukhi import (
    clean_hindi_html_chapter,
    convert_anmol_lipi,
    convert_by_font_class,
    convert_gurbani_akhar,
    convert_gurm058,
    convert_punjabi_html_chapter,
    detect_unclassed_gurmukhi_encoding,
    preprocess_legacy_html,
    verify_gurmukhi_text,
)

CONTENT_DIR = REPO_ROOT / "src" / "content"


class TestAnmolLipiConverter(unittest.TestCase):
    """Tests for `AnmolLipi` / `AnmolLipiThick` (`anmol_t.ttf`) -> Unicode Gurmukhi."""

    def test_vowels_and_vowel_bearer_composition(self) -> None:
        self.assertEqual(convert_anmol_lipi("A Aw ie eI au aU ey AY E AO"), "ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ")
        # Preserve Gurbani explicit `ਉ` after consonants (`ਕਉ`, `ਰਹਾਉ`, `ਹਉਮੈ`)
        self.assertEqual(convert_anmol_lipi("kau"), "ਕਉ")
        self.assertEqual(convert_anmol_lipi("rhwau"), "ਰਹਾਉ")
        self.assertEqual(convert_anmol_lipi("haumY"), "ਹਉਮੈ")
        self.assertEqual(convert_anmol_lipi("dys AOr n Bys"), "ਦੇਸ ਔਰ ਨ ਭੇਸ")
        self.assertEqual(convert_anmol_lipi("gurU kOx sI ?"), "ਗੁਰੂ ਕੌਣ ਸੀ ?")

    def test_sihari_reordering_simple_and_clusters(self) -> None:
        # Simple pre-base sihari
        self.assertEqual(convert_anmol_lipi("ik"), "ਕਿ")
        self.assertEqual(convert_anmol_lipi("ijnI Awqmu cIinAw"), "ਜਿਨੀ ਆਤਮੁ ਚੀਨਿਆ")
        # Sihari before nukta consonant (`iS` -> `ਸ਼ਿ`, `iz` -> `ਜ਼ਿ`)
        self.assertEqual(convert_anmol_lipi("iSvw"), "ਸ਼ਿਵਾ")
        self.assertEqual(convert_anmol_lipi("izMdgI"), "ਜ਼ਿੰਦਗੀ")
        # Sihari before consonant + pairin rara (`ibRQw` -> `ਬ੍ਰਿਥਾ`, `iqRgd` -> `ਤ੍ਰਿਗਦ`)
        self.assertEqual(convert_anmol_lipi("ibRQw"), "ਬ੍ਰਿਥਾ")
        self.assertEqual(convert_anmol_lipi("iqRgd"), "ਤ੍ਰਿਗਦ")
        self.assertEqual(convert_anmol_lipi("ik®pw"), "ਕ੍ਰਿਪਾ")
        # Sihari before consonant + pairin haha (`imlin@` -> `ਮਿਲਨ੍ਹਿ`)
        self.assertEqual(convert_anmol_lipi("imlin@"), "ਮਿਲਨ੍ਹਿ")

    def test_nasals_tippi_bindi_and_addak(self) -> None:
        # Tippi (`M`, `µ`, `μ`)
        self.assertEqual(convert_anmol_lipi("AMqr kI duibDw AMqir mrY ]"), "ਅੰਤਰ ਕੀ ਦੁਬਿਧਾ ਅੰਤਰਿ ਮਰੈ ॥")
        self.assertEqual(convert_anmol_lipi("prmwn\u00B5dw"), "ਪਰਮਾਨੰਦਾ")
        self.assertEqual(convert_anmol_lipi("pYn\u03BCidAw"), "ਪੈਨੰਦਿਆ")
        # Bindi (`N`, `W` -> `ਾਂ`)
        self.assertEqual(convert_anmol_lipi("hoNdw PVIAgu"), "ਹੋਂਦਾ ਫੜੀਅਗੁ")
        self.assertEqual(convert_anmol_lipi("jW pkiV clwieAw kwil qW"), "ਜਾਂ ਪਕੜਿ ਚਲਾਇਆ ਕਾਲਿ ਤਾਂ")
        self.assertEqual(convert_anmol_lipi("inSwnIAW"), "ਨਿਸ਼ਾਨੀਆਂ")
        # Addak (`` ` `` and `~`)
        self.assertEqual(convert_anmol_lipi("j`qR q`qR"), "ਜੱਤ੍ਰ ਤੱਤ੍ਰ")
        self.assertEqual(convert_anmol_lipi("Axif`T"), "ਅਣਡਿੱਠ")
        self.assertEqual(convert_anmol_lipi("au~qr :-"), "ਉੱਤਰ :-")

    def test_canonical_combining_mark_reordering_and_gurbani_dual_matra(self) -> None:
        # Visual-order tippi before dulainkar (`qMU` -> `ਤੂੰ`)
        self.assertEqual(convert_anmol_lipi("mn qMU joiq srUp hY"), "ਮਨ ਤੂੰ ਜੋਤਿ ਸਰੂਪ ਹੈ")
        # Legitimate Gurbani dual matra (`guoibMd` -> `ਗੁੋਬਿੰਦ`) preserved
        self.assertEqual(convert_anmol_lipi("Bjhu guoibMd BUil mq jwhu ]"), "ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥")

    def test_pairin_haha_rara_vava_yaya_and_low_aunkar(self) -> None:
        # Pairin haha (`H` and `@`)
        self.assertEqual(convert_anmol_lipi("ijnH min Bau iqnHw"), "ਜਿਨ੍ਹ ਮਨਿ ਭਉ ਤਿਨ੍ਹਾ")
        self.assertEqual(convert_anmol_lipi("sau Elwm@y"), "ਸਉ ਓਲਾਮ੍ਹੇ")
        self.assertEqual(convert_anmol_lipi("sMn@I"), "ਸੰਨ੍ਹੀ")
        # Pairin rara (`R` and `®`) + low aunkar (`ü`)
        self.assertEqual(convert_anmol_lipi("pRwxI"), "ਪ੍ਰਾਣੀ")
        self.assertEqual(convert_anmol_lipi("c`k\u00AE b`k\u00AE"), "ਚੱਕ੍ਰ ਬੱਕ੍ਰ")
        self.assertEqual(convert_anmol_lipi("mMqR\u00FC"), "ਮੰਤ੍ਰੁ")
        self.assertEqual(convert_anmol_lipi("imqR sqR\u00FC"), "ਮਿਤ੍ਰ ਸਤ੍ਰੁ")
        # Pairin vava (`Í`) and pairin yaya (`´`)
        self.assertEqual(convert_anmol_lipi("srb ibs\u00CD ricE"), "ਸਰਬ ਬਿਸ੍ਵ ਰਚਿਓ")
        self.assertEqual(convert_anmol_lipi("Ad\u00CDY"), "ਅਦ੍ਵੈ")
        self.assertEqual(convert_anmol_lipi("D\u00B4wn\u00B5"), "ਧ੍ਯਾਨੰ")

    def test_nukta_nga_nya_digits_and_punctuation(self) -> None:
        # Nukta consonants: S, ^, Z, z, &, L
        self.assertEqual(convert_anmol_lipi("S ^ Z z & L"), "ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼")
        # Nga (`|`) and Nya (`\`)
        self.assertEqual(convert_anmol_lipi("sI| Cqwrw"), "ਸੀਙ ਛਤਾਰਾ")
        self.assertEqual(convert_anmol_lipi("pM|u"), "ਪੰਙੁ")
        self.assertEqual(convert_anmol_lipi("suM\\y Gr kw pwhuxw"), "ਸੁੰਞੇ ਘਰ ਕਾ ਪਾਹੁਣਾ")
        # Digits, dandas, visarga (`Ú`), Ik Onkar (`<>`, `¡Æ`)
        self.assertEqual(convert_anmol_lipi("pMnw 661"), "ਪੰਨਾ 661")
        self.assertEqual(convert_anmol_lipi("m\u00DA 1 ]"), "ਮਃ 1 ॥")
        self.assertEqual(convert_anmol_lipi("[ ] <> \u00A1\u00C6"), "। ॥ ੴ ੴ")
        # Extended AnmolLipi Gurmukhi digit slots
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
        # Sihari before nukta consonants (`fFeko` -> `ਸ਼ਿਕਾਰ`, `f}zdrh` -> `ਜ਼ਿੰਦਗੀ`)
        self.assertEqual(convert_gurm058("f}zdrh"), "ਜ਼ਿੰਦਗੀ")
        self.assertEqual(convert_gurm058("fFeko"), "ਸ਼ਿਕਾਰ")
        self.assertEqual(convert_gurm058("fBFkBhnK"), "ਨਿਸ਼ਾਨੀਆਂ")
        # Sihari before pairin rara (`fsqFBk` -> `ਤ੍ਰਿਸ਼ਨਾ`, `fdqFNKs` -> `ਦ੍ਰਿਸ਼ਟਾਂਤ`)
        self.assertEqual(convert_gurm058("fsqFBk"), "ਤ੍ਰਿਸ਼ਨਾ")
        self.assertEqual(convert_gurm058("fdqFNKs"), "ਦ੍ਰਿਸ਼ਟਾਂਤ")

    def test_pairin_consonants_nu_ligature_and_mark_reordering(self) -> None:
        # Pairin haha (`Q`), rara (`q`), vava (`±`), yaya (`P`), Nya (`R`)
        self.assertEqual(convert_gurm058("fJBQK"), "ਇਨ੍ਹਾਂ")
        self.assertEqual(convert_gurm058("gVQD"), "ਪੜ੍ਹਣ")
        self.assertEqual(convert_gurm058(";±k;K"), "ਸ੍ਵਾਸਾਂ")
        self.assertEqual(convert_gurm058(";±?-t;heoD"), "ਸ੍ਵੈ-ਵਸੀਕਰਣ")
        # Visual-order matra before pairin vava (`d?±F` -> `ਦ੍ਵੈਸ਼`)
        self.assertEqual(convert_gurm058("d?±F"), "ਦ੍ਵੈਸ਼")
        # Visual-order tippi/addak before aunkar/dulainkar
        self.assertEqual(convert_gurm058(";wz[do"), "ਸਮੁੰਦਰ")
        self.assertEqual(convert_gurm058("sz{"), "ਤੂੰ")
        self.assertEqual(convert_gurm058("EZ[e"), "ਥੁੱਕ")
        self.assertEqual(convert_gurm058("eZ[s/"), "ਕੁੱਤੇ")
        self.assertEqual(convert_gurm058("tKrz{"), "ਵਾਂਗੂੰ")
        # `~` -> `ਨੂੰ` ligature and `R` -> `ਞ`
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


class TestMixedHtmlPipelineAndVerifier(unittest.TestCase):
    """Tests for mixed-encoding HTML chapters, Hindi cleaner, and remnant verifier."""

    def test_mixed_encodings_in_single_chapter(self) -> None:
        sample_html = """
        <p class='alignquote'><span class='fontAnmolLipiThickTitle'>jIvn mnorQ</span></p>
        <p class='alignbody'><span class='fontGurm058'>n?t&apos;fbT[FB&nbsp;</span><span class='fontArial'>(Evolution)</span><span class='fontGurm058'>&nbsp;Gkt ftek;.</span></p>
        <p class='alignquote'><span class='fontAnmolLipiThick'>Bjhu guoibMd BUil mq jwhu ]</span><span class='fontGurbaniAkharThick'>1</span><span class='fontAnmolLipiThick'>] rhwau ]</span></p>
        <p class='alignpanna'><span class='fontAnmolLipiThick'>pMnw 1159</span></p>
        <p class='alignbody'><span class='fontAnmolLipiThick'>Bwv ArQ :-&nbsp;</span><span class='fontGurm058'>T[; wkbe ~ Gi.</span></p>
        """
        res = convert_punjabi_html_chapter(sample_html, slug="gdms/ch01", block_id_prefix="ch01")
        self.assertEqual(res.title, "ਜੀਵਨ ਮਨੋਰਥ")
        self.assertEqual(res.first_panna, "ਪੰਨਾ 1159")
        self.assertEqual(res.issues, [])
        self.assertIn("ਐਵੋਲਿਉਸ਼ਨ (Evolution) ਭਾਵ ਵਿਕਾਸ।", res.markdown_body)
        self.assertIn("> ਭਜਹੁ ਗੁੋਬਿੰਦ ਭੂਲਿ ਮਤ ਜਾਹੁ ॥੧॥ ਰਹਾਉ ॥", res.markdown_body)
        self.assertIn("> — *ਪੰਨਾ 1159*", res.markdown_body)
        self.assertIn("**ਭਾਵ ਅਰਥ :-** ਉਸ ਮਾਲਕ ਨੂੰ ਭਜ।", res.markdown_body)
        self.assertEqual(len(res.proofread_blocks), 5)
        self.assertEqual(res.proofread_blocks[2].encoding, "AnmolLipiThick + GurbaniAkharThick")
        self.assertEqual(res.proofread_blocks[4].encoding, "AnmolLipiThick + GURM058")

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
        # Clean Gurmukhi passes with 0 issues
        self.assertEqual(verify_gurmukhi_text("ਜੀਵਨ ਮਨੋਰਥ — ਪੰਨਾ 661 ॥"), [])
        # Unconverted ASCII inside Gurmukhi block is flagged
        ascii_issues = verify_gurmukhi_text("ਜੀਵਨ mnorQ")
        self.assertTrue(any(i.kind == "ascii_remnant" for i in ascii_issues))
        # Stray legacy symbol `[` or `~` is flagged
        sym_issues = verify_gurmukhi_text("ਸਿੱਖਾਂ ~ ਮਨੁੱਖਾ [")
        self.assertEqual(sum(1 for i in sym_issues if i.kind == "legacy_symbol_remnant"), 2)
        # Orphan combining mark at start or after space is flagged
        orphan_issues = verify_gurmukhi_text(" \u0A3Fਸਿੱਖ")
        self.assertTrue(any(i.kind == "orphan_combining_mark" for i in orphan_issues))
        # Uncomposed vowel bearer + matra (`ੳੁ`) is flagged
        uncomp_issues = verify_gurmukhi_text("ੳੁਸ")
        self.assertTrue(any(i.kind == "uncomposed_vowel" for i in uncomp_issues))
        # Misordered tippi before dulainkar (`ਤੰੂ`) is flagged
        misord_issues = verify_gurmukhi_text("ਤੰੂ")
        self.assertTrue(any(i.kind == "misordered_combining_mark" for i in misord_issues))

    def test_hindi_html_cleaner(self) -> None:
        hi_html = """
        <p class='hintitle'>जीवन&nbsp;उद्धेश्य</p>
        <p class='hinquote'>आतमा परातमा एको करै ॥</p>
        <p class='hinpanna'><strong>पन्ना&nbsp;</strong><span>661</span></p>
        <p class='hintext'><strong>भावार्थ :&nbsp;</strong>आत्मा और परमात्मा को एक करे.</p>
        """
        res = clean_hindi_html_chapter(hi_html, slug="gdms/ch01")
        self.assertEqual(res.title, "जीवन उद्धेश्य")
        self.assertEqual(res.first_panna, "पन्ना 661")
        self.assertIn("> आतमा परातमा एको करै ॥", res.markdown_body)
        self.assertIn("> — *पन्ना 661*", res.markdown_body)
        self.assertIn("**भावार्थ :** आत्मा और परमात्मा को एक करे.", res.markdown_body)


class TestGeneratedContentIntegrity(unittest.TestCase):
    """End-to-end checks on generated `src/content/{pa,hi,proofread}` deliverables."""

    def test_required_punjabi_and_hindi_chapters_exist_and_are_clean(self) -> None:
        all_slugs = ["intro"] + [f"gdms/ch{i:02d}" for i in range(1, 19)]
        for slug in all_slugs:
            pa_file = CONTENT_DIR / "pa" / f"{slug}.md"
            hi_file = CONTENT_DIR / "hi" / f"{slug}.md"
            self.assertTrue(pa_file.is_file(), f"Missing {pa_file}")
            self.assertTrue(hi_file.is_file(), f"Missing {hi_file}")

            pa_text = pa_file.read_text(encoding="utf-8")
            hi_text = hi_file.read_text(encoding="utf-8")
            self.assertTrue(pa_text.startswith("---\n"))
            self.assertTrue(hi_text.startswith("---\n"))

            # Strip YAML frontmatter and verify Punjabi Markdown body has zero remnants
            pa_body = pa_text.split("\n---\n", 1)[1]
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

            # Ensure Hindi chapter contains Devanagari script and zero raw HTML tags
            self.assertTrue(any("\u0900" <= c <= "\u097F" for c in hi_text))
            self.assertNotIn("<span", hi_text)
            self.assertNotIn("&nbsp;", hi_text)

    def test_proofread_json_schema_and_zero_warnings(self) -> None:
        # `src/content/proofread/` was removed in Wave 2; verify directory is absent
        # while the in-memory `ProofreadBlockData` serializer remains intact & warning-free.
        self.assertFalse(
            (CONTENT_DIR / "proofread").exists(),
            "src/content/proofread should not exist after Wave 2 cleanup",
        )
        sample_html = (
            "<p class='alignquote'><span class='fontAnmolLipiThickTitle'>jIvn mnorQ</span></p>"
            "<p class='alignbody'><span class='fontGurm058'>r[owfs cowkT[Adh J/ L-</span></p>"
        )
        res = convert_punjabi_html_chapter(sample_html, slug="gdms/ch01", block_id_prefix="ch01")
        self.assertEqual(len(res.proofread_blocks), 2)
        for block_obj in res.proofread_blocks:
            block = block_obj.to_dict()
            self.assertIn("id", block)
            self.assertIn("encoding", block)
            self.assertIn("legacyText", block)
            self.assertIn("unicodeText", block)
            self.assertIn("blockType", block)
            self.assertFalse(block.get("warnings"))


if __name__ == "__main__":
    unittest.main()
