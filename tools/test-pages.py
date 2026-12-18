"""Check the GitHub Pages landing page, playable game and local file entry."""

from __future__ import annotations

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EXE_URL = (
    "https://cdn.gh-proxy.org/https://github.com/GangMenJin/ThanosRun/"
    "releases/latest/download/ThanosRun.exe"
)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format_string, *args):
        pass

    def send_head(self):
        # GitHub Pages serves extensionless links such as /game from game.html.
        request = urlsplit(self.path)
        target = Path(self.translate_path(self.path))
        if not request.path.endswith("/") and not target.suffix and not target.exists():
            html_target = target.with_suffix(".html")
            if html_target.is_file():
                self.path = request._replace(path=request.path + ".html").geturl()
        return super().send_head()


def launch_browser(playwright):
    try:
        return playwright.chromium.launch()
    except Exception:
        candidates = (
            Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
            Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
            Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
            Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
        )
        for candidate in candidates:
            if candidate.is_file():
                return playwright.chromium.launch(executable_path=str(candidate))
        raise


def check_site_and_game(page, base_url: str, *, mobile: bool, name: str):
    problems: list[str] = []
    page.on("pageerror", lambda error: problems.append(f"pageerror: {error}"))
    page.on(
        "console",
        lambda message: problems.append(f"console: {message.text}") if message.type == "error" else None,
    )
    page.on(
        "response",
        lambda response: problems.append(f"HTTP {response.status}: {response.url}") if response.status >= 400 else None,
    )

    page.goto(f"{base_url}/")
    expect(page.locator("#title")).to_contain_text("灭霸")
    expect(page.locator("#title")).to_contain_text("快跑")
    expect(page.locator("#play-link")).to_have_attribute("href", "game")
    expect(page.locator("#windows-title")).to_be_visible()
    expect(page.locator("#windows-title")).to_contain_text("单窗口")
    assert "多窗口" not in page.content()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    download_links = page.locator("a[download]")
    assert download_links.count() >= 1
    expect(download_links.first).to_have_attribute("href", EXE_URL)

    art_dir = Path(os.environ["THANOS_RUN_TEST_ARTIFACTS"]) if os.environ.get("THANOS_RUN_TEST_ARTIFACTS") else None
    if art_dir:
        art_dir.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(art_dir / f"site-{name}.png"), full_page=True)

    with page.expect_response(f"{base_url}/game") as navigation:
        page.locator("#play-link").click()
    assert navigation.value.status == 200 and navigation.value.request.redirected_from is None
    assert page.url == f"{base_url}/game"
    expect(page.locator("#screenMenu")).to_be_visible()
    expect(page.locator(".char-card")).to_have_count(2)
    assert page.locator("#btnGod").count() == 0
    loaded_scripts = page.evaluate("""() => performance.getEntriesByType('resource')
        .map(entry => entry.name)
        .filter(name => name.includes('/play/js/'))""")
    assert len(loaded_scripts) == 1 and "game.bundle.js" in loaded_scripts[0], loaded_scripts
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    selected_index = 1 if mobile else 0
    page.locator(f'.char-card[data-char="{"aomenjin" if selected_index else "thanos"}"]').click()
    page.locator("#btnStart").click()
    expect(page.locator("#screenMenu")).to_be_hidden()
    page.wait_for_function("window.__THANOS_RUN?.game.mode === 'playing'")
    expected_char = "aomenjin" if selected_index else "thanos"
    assert page.evaluate("window.__THANOS_RUN.game.player.charId") == expected_char
    expect(page.locator("#skillName")).to_contain_text("螺旋屁冲" if selected_index else "无限响指")

    page.wait_for_timeout(260)
    assert page.evaluate("window.__THANOS_RUN.game.skillCasts === 0 && window.__THANOS_RUN.game.energy === 0")
    charge_state = page.evaluate("""() => {
        const api = window.__THANOS_RUN;
        const game = api.game;
        game.spawnAhead = function () {};
        game.entities.length = 0;
        for (let i = 0; i < 5; i++) {
            game.addPickup('gem', game.player.lane, game.dist + api.CFG.playerZ);
            api.tick(1 / 60);
        }
        game.entities.length = 0;
        window.ui.sync(true);
        const ring = document.querySelector('#skillRing');
        return {
            energy: game.energy,
            casts: game.skillCasts,
            label: document.querySelector('#energyText').textContent,
            width: document.querySelector('#energyFill').style.width,
            badge: document.querySelector('#skillBadge').textContent,
            ringOffset: parseFloat(ring.style.strokeDashoffset),
            ringLen: window.ui.ringLen
        };
    }""")
    assert charge_state["energy"] == 25 and charge_state["casts"] == 0, charge_state
    assert charge_state["label"] == "25%" and charge_state["width"] == "25%", charge_state
    assert charge_state["badge"] == "充能", charge_state
    assert abs(charge_state["ringOffset"] - charge_state["ringLen"] * 0.75) <= 1, charge_state

    full_state = page.evaluate("""() => {
        const api = window.__THANOS_RUN;
        const game = api.game;
        for (let i = 0; i < 14; i++) {
            game.addPickup('gem', game.player.lane, game.dist + api.CFG.playerZ);
            api.tick(1 / 60);
        }
        const beforeFull = { energy: game.energy, casts: game.skillCasts };
        game.entities.length = 0;
        game.addPickup('gem', game.player.lane, game.dist + api.CFG.playerZ);
        api.tick(1 / 60);
        game.entities.length = 0;
        window.ui.sync(true);
        return {
            beforeFull,
            energy: game.energy,
            casts: game.skillCasts,
            label: document.querySelector('#energyText').textContent,
            width: document.querySelector('#energyFill').style.width
        };
    }""")
    assert full_state["beforeFull"] == {"energy": 95, "casts": 0}, full_state
    assert full_state["energy"] == 0 and full_state["casts"] == 1, full_state
    assert full_state["label"] == "0%" and full_state["width"] == "0%", full_state
    page.wait_for_timeout(700)
    assert page.evaluate("window.__THANOS_RUN.game.skillCasts === 1 && window.__THANOS_RUN.game.energy === 0")

    casts_before_cheat = page.evaluate("window.__THANOS_RUN.game.skillCasts")
    for _ in range(5):
        page.locator("#score").click()
    page.wait_for_function("window.__THANOS_RUN.game.cheat === true")
    expect(page.locator("#cheatChip")).to_be_visible()
    expect(page.locator("#cheatChip")).to_contain_text("无敌")
    expect(page.locator("#skillName")).to_contain_text("作弊 5/s")
    page.wait_for_function(
        f"window.__THANOS_RUN.game.skillCasts >= {casts_before_cheat + 2}"
    )
    for _ in range(5):
        page.locator("#score").click()
    page.wait_for_timeout(180)
    assert page.evaluate("window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()")
    page.keyboard.press("g")
    page.wait_for_timeout(120)
    assert page.evaluate("window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()")
    expect(page.locator("#cheatChip")).to_be_visible()

    assert page.evaluate("""() => {
        const canvas = document.querySelector('#stage').getBoundingClientRect();
        return canvas.width > 120 && canvas.height > 180 &&
            document.documentElement.scrollWidth <= innerWidth + 1 &&
            document.documentElement.scrollHeight <= innerHeight + 1;
    }""")

    if art_dir:
        page.wait_for_timeout(700)
        page.wait_for_timeout(900)
        page.screenshot(path=str(art_dir / f"game-{name}.png"), full_page=True)

    before_char = page.evaluate("window.__THANOS_RUN.game.player.charId")
    page.locator("#abilitySwap").click()
    page.wait_for_function(f"window.__THANOS_RUN.game.player.charId !== {before_char!r}")

    page.locator("#btnPause").click()
    expect(page.locator("#screenPause")).to_be_visible()
    page.wait_for_function("window.__THANOS_RUN.game.mode === 'paused'")
    page.keyboard.press("g")
    page.wait_for_timeout(120)
    assert page.evaluate("window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()")
    frozen_state = page.evaluate("""() => ({
        dist: window.__THANOS_RUN.game.dist,
        score: window.__THANOS_RUN.game.score,
        danger: window.__THANOS_RUN.game.chaser.danger
    })""")
    page.wait_for_timeout(260)
    assert page.evaluate("""() => ({
        dist: window.__THANOS_RUN.game.dist,
        score: window.__THANOS_RUN.game.score,
        danger: window.__THANOS_RUN.game.chaser.danger
    })""") == frozen_state
    page.locator("#btnResume").click()
    expect(page.locator("#screenPause")).to_be_hidden()
    page.wait_for_function("window.__THANOS_RUN.game.mode === 'playing'")

    page.locator("#btnPause").click()
    page.locator("#btnMenu2").click()
    expect(page.locator("#screenMenu")).to_be_visible()
    page.wait_for_function("window.__THANOS_RUN.game.mode === 'menu'")
    assert page.evaluate("window.__THANOS_RUN.game.score === 0")
    page.keyboard.press("g")
    page.wait_for_function("window.__THANOS_RUN.game.cheat === false")
    expect(page.locator("#cheatChip")).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    assert not problems, problems


def check_local_files(browser):
    page = browser.new_page(viewport={"width": 1100, "height": 800})
    problems: list[str] = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.goto((ROOT / "docs" / "index.html").as_uri() + "?entry=local#windows")
    expect(page.locator("#windows-title")).to_be_visible()
    expect(page.locator("#play-link")).to_have_attribute("href", "game.html")
    page.locator("#play-link").click()
    assert page.url.endswith("/docs/game.html")
    expect(page.locator("#screenMenu")).to_be_visible()
    expect(page.locator(".char-card")).to_have_count(2)
    assert page.evaluate("Boolean(document.querySelector('#stage').getContext('2d'))")
    assert not problems, problems
    page.close()


def check_aspect_ratios(browser, base_url: str):
    viewports = (
        ("ultrawide", 2560, 1080, False),
        ("wide", 1920, 1080, False),
        ("tablet-landscape", 1024, 768, True),
        ("tablet-portrait", 768, 1024, True),
        ("square", 900, 900, False),
        ("small-phone", 320, 568, True),
        ("landscape-phone", 844, 390, True),
        ("short-window", 1280, 440, False),
    )
    for name, width, height, mobile in viewports:
        context = browser.new_context(
            viewport={"width": width, "height": height},
            has_touch=mobile,
            is_mobile=mobile,
        )
        page = context.new_page()
        problems: list[str] = []
        page.on("pageerror", lambda error: problems.append(f"pageerror: {error}"))
        page.on("console", lambda message: problems.append(f"console: {message.text}") if message.type == "error" else None)
        page.goto(f"{base_url}/game")
        expect(page.locator("#screenMenu")).to_be_visible()
        expect(page.locator(".char-card")).to_have_count(2)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.locator("#btnStart").click()
        page.wait_for_function("window.__THANOS_RUN?.game.mode === 'playing'")
        metrics = page.evaluate("""() => {
            const box = (selector) => {
                const rect = document.querySelector(selector).getBoundingClientRect();
                return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
            };
            const canvas = box('#stage');
            const proj = window.Proj;
            return {
                innerWidth, innerHeight,
                scrollWidth: document.documentElement.scrollWidth,
                scrollHeight: document.documentElement.scrollHeight,
                canvas,
                pause: box('#btnPause'),
                danger: box('.danger-wrap'),
                swap: box('#abilitySwap'),
                fittedRatio: proj.w / proj.h,
                screenRatio: innerWidth / innerHeight,
                playerVis: window.__THANOS_RUN.CFG.playerVis
            };
        }""")
        assert metrics["scrollWidth"] <= width + 1, (name, metrics)
        assert metrics["scrollHeight"] <= height + 1, (name, metrics)
        assert abs(metrics["canvas"]["width"] - width) <= 1.5 and abs(metrics["canvas"]["height"] - height) <= 1.5, (name, metrics)
        assert abs(metrics["fittedRatio"] - metrics["screenRatio"]) <= 0.02, (name, metrics)
        for key in ("pause", "danger", "swap"):
            rect = metrics[key]
            assert rect["left"] >= -1 and rect["top"] >= -1, (name, key, rect)
            assert rect["right"] <= width + 1 and rect["bottom"] <= height + 1, (name, key, rect)
        assert 0.6 <= metrics["playerVis"] <= 0.95, (name, metrics)
        assert not problems, (name, problems)
        context.close()


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base_url = f"http://127.0.0.1:{server.server_port}/docs"
        try:
            with sync_playwright() as playwright:
                browser = launch_browser(playwright)
                try:
                    for name, width, height, mobile in (
                        ("desktop", 1440, 900, False),
                        ("mobile", 390, 844, True),
                        ("narrow", 320, 640, True),
                    ):
                        context = browser.new_context(
                            viewport={"width": width, "height": height},
                            has_touch=mobile,
                            is_mobile=mobile,
                        )
                        page = context.new_page()
                        check_site_and_game(page, base_url, mobile=mobile, name=name)
                        context.close()
                    check_aspect_ratios(browser, base_url)
                    check_local_files(browser)
                finally:
                    browser.close()
        finally:
            server.shutdown()
    print("Landing site, responsive game, all aspect ratios, local file entry and download link passed.")


if __name__ == "__main__":
    main()
