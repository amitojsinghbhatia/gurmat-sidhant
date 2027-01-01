#!/usr/bin/env python3
"""Release verification gate for Gurmat Sidhant v2 (staging & production).

Zero external dependencies (Python 3 stdlib only). Inspects the built Astro
static output directory (`dist/`) and repository secret hygiene before a
Firebase Hosting release.
"""

from __future__ import annotations

import argparse
import html
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

# Split sensitive markers so this script itself never triggers secret scans.
FIREBASE_KEY_PREFIX = "AIza" + "Sy"
PRIVATE_KEY_MARKER = "PRIVATE " + "KEY"

MIN_HTML_PAGES = 750

DEFAULT_SITE_URLS = {
    "staging": "https://gurmat-sidhant-dev.web.app",
    "prod": "https://www.gurmatsidhant.com",
}

DEFAULT_LEGACY_URLS = {
    "staging": "https://www.gurmatsidhant.com",
    "prod": "https://legacy.gurmatsidhant.com",
}

DEFAULT_MEDIA_URL = "https://d1hz62o2wouaxg.cloudfront.net"

BINARY_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".avif",
    ".ico",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".mp3",
    ".wav",
    ".ogg",
    ".pdf",
    ".zip",
    ".gz",
    ".br",
    ".wasm",
    ".pyc",
}

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "dist",
    ".astro",
    ".firebase",
    "__pycache__",
    ".pytest_cache",
    "playwright-report",
    "test-results",
}


@dataclass
class CheckResult:
    name: str
    passed: bool
    detail: str


def read_text(path: Path) -> str | None:
    if not path.is_file():
        return None
    return path.read_text(encoding="utf-8", errors="replace")


def has_noindex_meta(html_text: str) -> bool:
    for match in re.finditer(r"<meta\b[^>]*>", html_text, re.IGNORECASE):
        tag = match.group(0)
        name_m = re.search(r"""\bname\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        if not name_m or name_m.group(1).strip().lower() != "robots":
            continue
        content_m = re.search(r"""\bcontent\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        if content_m and "noindex" in content_m.group(1).lower():
            return True
    return False


def extract_canonical(html_text: str) -> str | None:
    for match in re.finditer(r"<link\b[^>]*>", html_text, re.IGNORECASE):
        tag = match.group(0)
        rel_m = re.search(r"""\brel\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        if not rel_m or "canonical" not in rel_m.group(1).lower().split():
            continue
        href_m = re.search(r"""\bhref\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        if href_m:
            return html.unescape(href_m.group(1).strip())
    return None


def extract_anchor_by_testid(html_text: str, testid: str) -> tuple[str | None, bool, bool]:
    """Return (href, has_target_blank, found) for an <a> tag with data-testid."""
    pattern = re.compile(r"<a\b[^>]*>", re.IGNORECASE)
    for match in pattern.finditer(html_text):
        tag = match.group(0)
        tid_m = re.search(r"""\bdata-testid\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        if not tid_m or tid_m.group(1) != testid:
            continue
        href_m = re.search(r"""\bhref\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        href = html.unescape(href_m.group(1).strip()) if href_m else None
        target_m = re.search(r"""\btarget\s*=\s*["']([^"']+)["']""", tag, re.IGNORECASE)
        has_blank = bool(target_m and target_m.group(1).strip().lower() == "_blank")
        return href, has_blank, True
    return None, False, False


def has_testid(html_text: str, testid: str) -> bool:
    return bool(
        re.search(
            rf"""\bdata-testid\s*=\s*["']{re.escape(testid)}["']""",
            html_text,
            re.IGNORECASE,
        )
    )


def check_page_count(dist_dir: Path) -> CheckResult:
    html_files = list(dist_dir.rglob("*.html"))
    count = len(html_files)
    ok = count >= MIN_HTML_PAGES
    return CheckResult(
        name="Page count",
        passed=ok,
        detail=f"{count} HTML files in {dist_dir} (required >= {MIN_HTML_PAGES})",
    )


def check_robots_txt(dist_dir: Path, env: str, site_url: str) -> CheckResult:
    robots_path = dist_dir / "robots.txt"
    content = read_text(robots_path)
    if content is None:
        return CheckResult("robots.txt", False, f"Missing {robots_path}")

    lines = [line.strip() for line in content.splitlines() if line.strip()]
    errors: list[str] = []

    if env == "staging":
        if "Disallow: /" not in lines:
            errors.append("missing 'Disallow: /'")
        if any(line.lower().startswith("sitemap:") for line in lines):
            errors.append("unexpected 'Sitemap:' directive on staging")
    else:
        required_lines = [
            "Allow: /",
            "Disallow: /admin/",
            "Disallow: /pa/account",
            "Disallow: /hi/account",
            f"Sitemap: {site_url}/sitemap-index.xml",
        ]
        for req in required_lines:
            if req not in lines:
                errors.append(f"missing '{req}'")

    if errors:
        return CheckResult("robots.txt", False, "; ".join(errors))
    return CheckResult("robots.txt", True, f"Verified {env} directives in {robots_path}")


def check_sitemap(dist_dir: Path, env: str, site_url: str) -> CheckResult:
    sitemap_index = dist_dir / "sitemap-index.xml"
    if env == "staging":
        if sitemap_index.exists():
            return CheckResult(
                "sitemap-index.xml",
                False,
                f"Expected absent on staging, but found {sitemap_index}",
            )
        return CheckResult("sitemap-index.xml", True, "Absent on staging as expected")

    index_text = read_text(sitemap_index)
    if index_text is None:
        return CheckResult("sitemap-index.xml", False, f"Missing {sitemap_index} on prod")
    if "sitemap-0.xml" not in index_text:
        return CheckResult(
            "sitemap-index.xml",
            False,
            "sitemap-index.xml does not reference sitemap-0.xml",
        )

    sitemap_0 = dist_dir / "sitemap-0.xml"
    s0_text = read_text(sitemap_0)
    if s0_text is None:
        return CheckResult("sitemap-index.xml", False, f"Missing {sitemap_0}")
    expected_prefix = f"{site_url}/pa/"
    if expected_prefix not in s0_text:
        return CheckResult(
            "sitemap-index.xml",
            False,
            f"sitemap-0.xml does not contain '{expected_prefix}'",
        )
    return CheckResult(
        "sitemap-index.xml",
        True,
        f"Present and references sitemap-0.xml with '{expected_prefix}'",
    )


def check_noindex_meta(dist_dir: Path, env: str) -> CheckResult:
    errors: list[str] = []

    always_noindex = [
        "admin/index.html",
        "pa/account/index.html",
        "hi/account/index.html",
    ]
    for rel in always_noindex:
        text = read_text(dist_dir / rel)
        if text is None:
            errors.append(f"missing {rel}")
        elif not has_noindex_meta(text):
            errors.append(f"{rel} missing noindex meta")

    if env == "staging":
        rel = "pa/index.html"
        text = read_text(dist_dir / rel)
        if text is None:
            errors.append(f"missing {rel}")
        elif not has_noindex_meta(text):
            errors.append(f"{rel} missing noindex meta on staging")
    else:
        public_pages = [
            "pa/index.html",
            "pa/books/gdms/ch01/index.html",
            "pa/kirtan/index.html",
        ]
        for rel in public_pages:
            text = read_text(dist_dir / rel)
            if text is None:
                errors.append(f"missing {rel}")
            elif has_noindex_meta(text):
                errors.append(f"{rel} unexpectedly has noindex meta on prod")

    if errors:
        return CheckResult("Meta robots noindex", False, "; ".join(errors))
    return CheckResult("Meta robots noindex", True, f"All {env} public & private pages verified")


def check_canonicals(dist_dir: Path, site_url: str) -> CheckResult:
    pages = ["pa/index.html", "pa/books/gdms/ch03/index.html"]
    prefix = f"{site_url}/"
    errors: list[str] = []
    for rel in pages:
        text = read_text(dist_dir / rel)
        if text is None:
            errors.append(f"missing {rel}")
            continue
        canonical = extract_canonical(text)
        if not canonical:
            errors.append(f"{rel} missing canonical link")
        elif not canonical.startswith(prefix):
            errors.append(f"{rel} canonical '{canonical}' does not start with '{prefix}'")

    if errors:
        return CheckResult("Canonical URLs", False, "; ".join(errors))
    return CheckResult("Canonical URLs", True, f"Verified canonicals start with '{prefix}'")


def check_media_url(dist_dir: Path, media_url: str) -> CheckResult:
    if not media_url:
        return CheckResult("Media base URL", True, "Skipped (--media-url is empty)")

    rel = "pa/kirtan/gurmat-vichar-dr-kartar-singh-ji/index.html"
    text = read_text(dist_dir / rel)
    if text is None:
        return CheckResult("Media base URL", False, f"Missing {rel}")
    if media_url not in text:
        return CheckResult("Media base URL", False, f"'{media_url}' not found in {rel}")
    return CheckResult("Media base URL", True, f"Found '{media_url}' in {rel}")


def check_legacy_footer_links(dist_dir: Path, legacy_url: str) -> CheckResult:
    if not legacy_url:
        rel = "pa/index.html"
        text = read_text(dist_dir / rel)
        if text is None:
            return CheckResult("Footer legacy link", False, f"Missing {rel}")
        _, _, found = extract_anchor_by_testid(text, "footer-legacy-link")
        if found:
            return CheckResult(
                "Footer legacy link",
                False,
                "Expected footer-legacy-link omitted when --legacy-url is empty",
            )
        return CheckResult("Footer legacy link", True, "Omitted cleanly (--legacy-url is empty)")

    expected_map = {
        "pa/index.html": f"{legacy_url}/home?l=pb",
        "pa/books/gdms/ch03/index.html": f"{legacy_url}/home?p=gdms/ch03&l=pb",
        "hi/kirtan/index.html": f"{legacy_url}/kirtan?l=hn",
        "pa/books/index.html": f"{legacy_url}/books?l=pb",
    }

    errors: list[str] = []
    for rel, expected_href in expected_map.items():
        text = read_text(dist_dir / rel)
        if text is None:
            errors.append(f"missing {rel}")
            continue
        href, has_blank, found = extract_anchor_by_testid(text, "footer-legacy-link")
        if not found:
            errors.append(f"{rel} missing footer-legacy-link")
            continue
        if href != expected_href:
            errors.append(f"{rel} href='{href}' (expected '{expected_href}')")
        if has_blank:
            errors.append(f"{rel} has forbidden target=\"_blank\"")

    if errors:
        return CheckResult("Footer legacy link", False, "; ".join(errors))
    return CheckResult(
        "Footer legacy link",
        True,
        f"Verified 4 mapped routes -> {legacy_url} (same-tab)",
    )


def check_google_only_signin(dist_dir: Path) -> CheckResult:
    rel = "pa/account/index.html"
    text = read_text(dist_dir / rel)
    if text is None:
        return CheckResult("Google-only sign-in", False, f"Missing {rel}")

    errors: list[str] = []
    if not has_testid(text, "account-google-btn"):
        errors.append("missing data-testid='account-google-btn'")
    if has_testid(text, "account-email-input"):
        errors.append("unexpected data-testid='account-email-input' present")

    if errors:
        return CheckResult("Google-only sign-in", False, "; ".join(errors))
    return CheckResult(
        "Google-only sign-in",
        True,
        "account-google-btn present, account-email-input absent",
    )


def check_firebase_isolation(dist_dir: Path, expect_firebase: bool) -> CheckResult:
    leaks: list[str] = []

    for html_file in dist_dir.rglob("*.html"):
        text = read_text(html_file) or ""
        if FIREBASE_KEY_PREFIX in text:
            leaks.append(str(html_file.relative_to(dist_dir)))

    astro_dir = dist_dir / "_astro"
    forbidden_patterns = ("BaseLayout*.js", "trackListController*.js", "player*.js")
    if astro_dir.is_dir():
        for pattern in forbidden_patterns:
            for js_file in astro_dir.glob(pattern):
                text = read_text(js_file) or ""
                if FIREBASE_KEY_PREFIX in text:
                    leaks.append(str(js_file.relative_to(dist_dir)))

    if leaks:
        sample = ", ".join(leaks[:5])
        suffix = f" (+{len(leaks) - 5} more)" if len(leaks) > 5 else ""
        return CheckResult(
            "Firebase chunk isolation",
            False,
            f"Firebase key leaked into: {sample}{suffix}",
        )

    if expect_firebase:
        found_in_auth: list[str] = []
        if astro_dir.is_dir():
            for js_file in astro_dir.glob("*.js"):
                name_lower = js_file.name.lower()
                if any(tok in name_lower for tok in ("auth", "firebase", "account")):
                    text = read_text(js_file) or ""
                    if FIREBASE_KEY_PREFIX in text:
                        found_in_auth.append(js_file.name)
        if not found_in_auth:
            return CheckResult(
                "Firebase chunk isolation",
                False,
                "--expect-firebase set, but no Firebase key found in auth/firebase/account chunks",
            )
        return CheckResult(
            "Firebase chunk isolation",
            True,
            f"Isolated to {', '.join(sorted(found_in_auth))}; zero leaks in HTML/base chunks",
        )

    return CheckResult(
        "Firebase chunk isolation",
        True,
        "Zero Firebase keys in HTML, BaseLayout, trackListController, or player chunks",
    )


def check_ga4_id(dist_dir: Path, ga4_id: str | None) -> CheckResult | None:
    if not ga4_id:
        return None
    astro_dir = dist_dir / "_astro"
    base_chunks = list(astro_dir.glob("BaseLayout*.js")) if astro_dir.is_dir() else []
    if not base_chunks:
        return CheckResult("GA4 Measurement ID", False, f"No BaseLayout*.js found in {astro_dir}")

    matched = [f.name for f in base_chunks if ga4_id in (read_text(f) or "")]
    if not matched:
        return CheckResult(
            "GA4 Measurement ID",
            False,
            f"'{ga4_id}' not found in {[f.name for f in base_chunks]}",
        )
    return CheckResult(
        "GA4 Measurement ID",
        True,
        f"Found '{ga4_id}' in {', '.join(sorted(matched))}",
    )


def iter_repo_files(repo_root: Path, dirs: Iterable[str]) -> Iterable[Path]:
    for d in dirs:
        base = repo_root / d
        if not base.exists():
            continue
        for root, dirnames, filenames in os.walk(base):
            dirnames[:] = [dn for dn in dirnames if dn not in IGNORED_DIRS]
            for fn in filenames:
                p = Path(root) / fn
                if p.suffix.lower() in BINARY_EXTENSIONS:
                    continue
                yield p


def check_repo_secret_hygiene(repo_root: Path) -> CheckResult:
    findings: list[str] = []

    scan_dirs = ("src", "tests", "scripts", "infra", ".github")
    for path in iter_repo_files(repo_root, scan_dirs):
        text = read_text(path) or ""
        rel = str(path.relative_to(repo_root))
        if FIREBASE_KEY_PREFIX in text:
            findings.append(f"{rel} contains Firebase API key pattern")
        if PRIVATE_KEY_MARKER in text:
            findings.append(f"{rel} contains private key marker")

    # Check tracked & untracked .env* files (allowing only .env.example).
    env_files: set[str] = set()
    for root, dirnames, filenames in os.walk(repo_root):
        dirnames[:] = [dn for dn in dirnames if dn not in IGNORED_DIRS]
        for fn in filenames:
            if fn == ".env" or (fn.startswith(".env.") and fn != ".env.example"):
                rel = str((Path(root) / fn).relative_to(repo_root))
                env_files.add(rel)

    try:
        proc = subprocess.run(
            ["git", "ls-files"],
            cwd=repo_root,
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0:
            for line in proc.stdout.splitlines():
                name = Path(line).name
                if name == ".env" or (name.startswith(".env.") and name != ".env.example"):
                    env_files.add(line)
    except OSError:
        pass

    for ef in sorted(env_files):
        findings.append(f"forbidden env file present: {ef}")

    if findings:
        sample = "; ".join(findings[:5])
        suffix = f" (+{len(findings) - 5} more)" if len(findings) > 5 else ""
        return CheckResult("Repo secret hygiene", False, f"{sample}{suffix}")
    return CheckResult(
        "Repo secret hygiene",
        True,
        "No API keys, private keys, or .env files in repo",
    )


def print_table(results: list[CheckResult]) -> None:
    idx_w = 3
    status_w = 6
    name_w = max(len("Check"), *(len(r.name) for r in results))

    header = f"{'#':<{idx_w}} | {'Status':<{status_w}} | {'Check':<{name_w}} | Details"
    sep = f"{'-' * idx_w}-+-{'-' * status_w}-+-{'-' * name_w}-+-{'-' * 40}"
    print(header)
    print(sep)
    for i, res in enumerate(results, start=1):
        status = "PASS" if res.passed else "FAIL"
        print(f"{i:<{idx_w}} | {status:<{status_w}} | {res.name:<{name_w}} | {res.detail}")
    print(sep)
    passed_count = sum(1 for r in results if r.passed)
    print(f"Summary: {passed_count}/{len(results)} checks passed")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Verify Gurmat Sidhant v2 build output and repo hygiene before release."
    )
    parser.add_argument(
        "--env",
        required=True,
        choices=("staging", "prod"),
        help="Target release environment.",
    )
    parser.add_argument(
        "--dist",
        default="dist",
        help="Path to Astro static output directory (default: dist).",
    )
    parser.add_argument(
        "--site-url",
        default=None,
        help="Expected public site origin (defaults by --env).",
    )
    parser.add_argument(
        "--legacy-url",
        default=None,
        help="Expected legacy site base URL for footer link (defaults by --env; pass '' to require omitted).",
    )
    parser.add_argument(
        "--media-url",
        default=DEFAULT_MEDIA_URL,
        help=f"Expected CloudFront media base URL (default: {DEFAULT_MEDIA_URL}; pass '' to skip).",
    )
    parser.add_argument(
        "--ga4-id",
        default=None,
        help="Optional GA4 Measurement ID; if provided, verifies presence in BaseLayout*.js.",
    )
    parser.add_argument(
        "--expect-firebase",
        action="store_true",
        help="Require Firebase API key in lazy auth/firebase chunk (still forbids leaks in HTML/base chunks).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    repo_root = Path(__file__).resolve().parent.parent
    dist_dir = Path(args.dist)
    if not dist_dir.is_absolute():
        dist_dir = (Path.cwd() / dist_dir).resolve()

    site_url = (
        args.site_url if args.site_url is not None else DEFAULT_SITE_URLS[args.env]
    ).rstrip("/")
    legacy_url = (
        args.legacy_url if args.legacy_url is not None else DEFAULT_LEGACY_URLS[args.env]
    ).rstrip("/")
    media_url = (args.media_url or "").rstrip("/")

    if not dist_dir.is_dir():
        print(f"ERROR: dist directory not found: {dist_dir}", file=sys.stderr)
        return 1

    results: list[CheckResult] = [
        check_page_count(dist_dir),
        check_robots_txt(dist_dir, args.env, site_url),
        check_sitemap(dist_dir, args.env, site_url),
        check_noindex_meta(dist_dir, args.env),
        check_canonicals(dist_dir, site_url),
        check_media_url(dist_dir, media_url),
        check_legacy_footer_links(dist_dir, legacy_url),
        check_google_only_signin(dist_dir),
        check_firebase_isolation(dist_dir, args.expect_firebase),
    ]

    ga4_res = check_ga4_id(dist_dir, args.ga4_id)
    if ga4_res is not None:
        results.append(ga4_res)

    results.append(check_repo_secret_hygiene(repo_root))

    print_table(results)
    return 0 if all(r.passed for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
