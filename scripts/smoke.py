#!/usr/bin/env python3
"""Headless browser smoke check for index.html.

Loads the page at laptop and phone widths, runs a draw and one private reveal,
saves screenshots, and exits non-zero if the page throws a script error or
scrolls sideways.

Requires: pip install playwright && python3 -m playwright install chromium
Usage:    python3 scripts/smoke.py [--out screenshots]
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Literal, TypedDict

from playwright.async_api import ConsoleMessage, Error, Page, async_playwright

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "index.html"
# Fonts come from Google; sandboxed networks block it. Not a page defect.
IGNORED_CONSOLE = (
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "ERR_TUNNEL_CONNECTION_FAILED",
)

log = logging.getLogger("smoke")


class Viewport(TypedDict):
    """One device size to check."""

    name: str
    width: int
    height: int
    scheme: Literal["light", "dark"]


class Result(TypedDict):
    """Outcome for one viewport."""

    name: str
    errors: list[str]
    scroll_width: int
    width: int
    status: str


def collect_page_error(errors: list[str]) -> Callable[[Error], None]:
    """Return a pageerror handler that appends to `errors`."""

    def handler(err: Error) -> None:
        errors.append(f"pageerror: {err}")

    return handler


def collect_console_error(errors: list[str]) -> Callable[[ConsoleMessage], None]:
    """Return a console handler that appends real console errors to `errors`."""

    def handler(msg: ConsoleMessage) -> None:
        if msg.type == "error" and not any(s in msg.text for s in IGNORED_CONSOLE):
            errors.append(f"console.error: {msg.text}")

    return handler


async def check_organizer(page: Page) -> list[str]:
    """Exercise the hidden organizer settings; return failures (empty when all good).

    Leaves a saved pick of Maya -> Theo so the caller's draw can confirm it applies.
    """
    fails: list[str] = []
    text = await page.evaluate("document.body.innerText")
    if "Organizer" in text or "PIN" in text:
        fails.append("organizer settings are visible on the page before being opened")
    await page.keyboard.press("Alt+Shift+KeyS")
    await page.fill("#pin1", "2468")
    await page.fill("#pin2", "2468")
    await page.click("#pinForm button[type=submit]")
    await page.wait_for_selector("#fxSave")
    theo = await page.evaluate(
        "JSON.parse(localStorage.getItem('secret-santa-v1')).names.indexOf('Theo')"
    )
    await page.select_option('select[data-g="0"]', str(theo))
    await page.click("#fxSave")
    msg = (await page.text_content("#fxMsg")) or ""
    if not msg.startswith("Saved."):
        fails.append(f"saving a pick failed: {msg!r}")
    await page.keyboard.press("Escape")
    for _ in range(5):
        await page.click(".star", force=True)
    if not await page.is_visible("#pin1"):
        fails.append("five taps on the star did not open the PIN prompt")
    else:
        await page.fill("#pin1", "0000")
        await page.click("#pinForm button[type=submit]")
        await page.wait_for_timeout(200)
        if "isn't right" not in ((await page.text_content("#pinErr")) or ""):
            fails.append("a wrong PIN was not rejected")
        await page.keyboard.press("Escape")
    return fails


VIEWPORTS: list[Viewport] = [
    {"name": "laptop", "width": 1280, "height": 800, "scheme": "light"},
    {"name": "phone", "width": 390, "height": 844, "scheme": "dark"},
]


async def check(out: Path) -> list[Result]:
    """Run every viewport and return the results."""
    results: list[Result] = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        try:
            for vp in VIEWPORTS:
                errors: list[str] = []
                ctx = await browser.new_context(
                    viewport={"width": vp["width"], "height": vp["height"]},
                    color_scheme=vp["scheme"],
                )
                page = await ctx.new_page()
                page.on("pageerror", collect_page_error(errors))
                page.on("console", collect_console_error(errors))
                await page.goto(PAGE.as_uri(), wait_until="load")
                await page.wait_for_timeout(500)
                await page.screenshot(path=str(out / f"{vp['name']}-1-start.png"))
                if vp["name"] == "laptop":
                    errors.extend(await check_organizer(page))
                await page.click("#drawBtn")
                await page.wait_for_timeout(1400)
                if vp["name"] == "laptop":
                    maya = await page.evaluate(
                        "JSON.parse(localStorage.getItem('secret-santa-v1')).draw.Maya"
                    )
                    if maya != "Theo":
                        errors.append(f"organizer pick ignored: Maya drew {maya!r}")
                await page.screenshot(path=str(out / f"{vp['name']}-2-drawn.png"))
                await page.mouse.wheel(0, 700)
                await page.wait_for_timeout(900)
                await page.screenshot(path=str(out / f"{vp['name']}-3-scrolled.png"))
                await page.click('[data-r="0"]')
                await page.click("#mShow")
                await page.wait_for_timeout(900)
                await page.screenshot(path=str(out / f"{vp['name']}-4-reveal.png"))
                results.append(
                    {
                        "name": vp["name"],
                        "errors": errors,
                        "scroll_width": await page.evaluate(
                            "document.documentElement.scrollWidth"
                        ),
                        "width": vp["width"],
                        "status": (await page.text_content("#status")) or "",
                    }
                )
                await ctx.close()
        finally:
            await browser.close()
    return results


def main() -> int:
    """Parse arguments, run the check, report, and return an exit code."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--out", type=Path, default=ROOT / "screenshots", help="screenshot folder"
    )
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    out: Path = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)

    failed = False
    for r in asyncio.run(check(out)):
        for err in r["errors"]:
            log.error("[%s] %s", r["name"], err)
            failed = True
        if r["scroll_width"] > r["width"]:
            log.error(
                "[%s] page scrolls sideways: %dpx > %dpx",
                r["name"],
                r["scroll_width"],
                r["width"],
            )
            failed = True
        log.info("[%s] status: %s", r["name"], r["status"])
    log.info("screenshots in %s", out)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
