"""End-to-end test Rozpis.html v headless Firefoxu (přes Marionette).

Potřebuje: Firefox, pip install marionette_driver
Spuštění z kořene projektu:  python tests/e2e_firefox.py [složka_pro_screenshoty]

Používá dočasný profil tests/tmp-ffprofile (po testu se smaže), v němž je povoleno
čtení souborů z file:// (security.fileuri.strict_origin_policy = false).
"""
import pathlib
import shutil
import subprocess
import sys
import time

from marionette_driver.marionette import Marionette

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROFILE = ROOT / "tests" / "tmp-ffprofile"
PREFS = """
user_pref("security.fileuri.strict_origin_policy", false);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("datareporting.policy.dataSubmissionEnabled", false);
user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("print.always_print_silent", true);
"""


def wait_result(m, name, timeout=120):
    return m.execute_async_script(f"""
        const done = arguments[arguments.length - 1], t0 = Date.now();
        (function w() {{
            const W = window.wrappedJSObject || window;
            if (W.{name}) done(String(W.{name}));
            else if (Date.now() - t0 > {timeout * 1000}) done('TIMEOUT');
            else setTimeout(w, 200);
        }})();
    """, script_timeout=(timeout + 10) * 1000)


def main(shots_dir=None):
    PROFILE.mkdir(parents=True, exist_ok=True)
    (PROFILE / "user.js").write_text(PREFS)
    proc = subprocess.Popen(["firefox", "--headless", "--no-remote", "--marionette", "--profile", str(PROFILE)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    m = None
    try:
        for _ in range(60):
            try:
                m = Marionette(host="127.0.0.1", port=2828)
                m.start_session()
                break
            except Exception:
                m = None
                time.sleep(1)
        if m is None:
            raise SystemExit("Firefox/Marionette se nespustil")
        m.set_window_rect(width=1500, height=1000)
        url = (ROOT / "Rozpis.html").as_uri()
        m.navigate(url)
        # vymazat data; zákaz zápisu, aby je stránka při odchodu znovu neuložila (test 1. spuštění)
        m.execute_script("""
            const s = document.createElement('script');
            s.textContent = 'Storage.prototype.setItem = function () {}; localStorage.clear();';
            document.body.appendChild(s);
        """)
        m.navigate(url)
        m.execute_script("""
            const s = document.createElement('script');
            s.src = 'tests/e2e.js';
            document.body.appendChild(s);
        """)
        result = wait_result(m, "__E2E__")
        print(result)
        failed = "FAIL" in result or result == "TIMEOUT"
        if shots_dir:
            out = pathlib.Path(shots_dir)
            out.mkdir(parents=True, exist_ok=True)
            for tab in ["abs", "svc", "roster", "stats", "settings"]:
                m.execute_script(f"window.wrappedJSObject.RozpisApp.setTab('{tab}');")
                time.sleep(0.3)
                (out / f"{tab}.png").write_bytes(m.screenshot(format="binary", full=True))
            print("screenshoty:", out)
        return 1 if failed else 0
    finally:
        if m is not None:
            try:
                m.delete_session()
            except Exception:
                pass
        proc.kill()
        proc.wait()
        shutil.rmtree(PROFILE, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else None))
