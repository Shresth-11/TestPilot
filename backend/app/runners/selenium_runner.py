import asyncio
import logging
import os
import time
from typing import Any
from app.runners.base import BaseRunner
from app.schemas import TestExecutionResult

logger = logging.getLogger(__name__)

if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
    SCREENSHOT_DIR = "/tmp/screenshots"
else:
    SCREENSHOT_DIR = os.path.join(os.getcwd(), "screenshots")

try:
    os.makedirs(SCREENSHOT_DIR, exist_ok=True)
except Exception:
    pass


class SeleniumTestRunner(BaseRunner):
    """
    Executes UI automation workflows using Selenium WebDriver (headless Chrome).
    Captures screenshots on failure and isolates UI testing from HTTP runner.
    """

    async def run(self, test_case: Any, base_url: str) -> TestExecutionResult:
        # Selenium's API is blocking; running it on the event loop froze every other request
        # (including the dashboard's polling) for the whole browser session.
        return await asyncio.to_thread(self._run_sync, test_case, base_url)

    def _run_sync(self, test_case: Any, base_url: str) -> TestExecutionResult:
        test_id = getattr(test_case, "id", "ui_test")
        workflow = getattr(test_case, "body", {}) or {}
        steps = workflow.get("steps", []) if isinstance(workflow, dict) else []

        if not steps:
            return TestExecutionResult(
                test_id=test_id,
                status="skipped",
                expected_status_code=200,
                error="No UI steps specified in workflow payload.",
            )

        start_time = time.perf_counter()
        driver = None
        screenshot_path = None
        error_msg = None
        assertions_passed = 0
        assertions_failed = 0

        try:
            from selenium import webdriver
            from selenium.webdriver.common.by import By
            from selenium.webdriver.chrome.options import Options

            options = Options()
            options.add_argument("--headless=new")
            options.add_argument("--no-sandbox")
            options.add_argument("--disable-dev-shm-usage")
            options.add_argument("--disable-gpu")

            try:
                driver = webdriver.Chrome(options=options)
            except Exception as err:
                logger.warning(f"Selenium ChromeDriver launch failed: {err}. Falling back to simulated UI execution.")
                return self._simulate_ui_run(test_id, steps, base_url)

            # Execute steps
            for idx, step in enumerate(steps):
                action = step.get("action")
                url = step.get("url")
                selector = step.get("selector")
                value = step.get("value")
                expected = step.get("expected")

                if action == "navigate":
                    if not url:
                        raise ValueError(f"Step {idx+1}: 'navigate' needs a url.")
                    target_url = url if url.startswith("http") else base_url.rstrip("/") + "/" + url.lstrip("/")
                    driver.get(target_url)
                elif action == "input" and selector:
                    elem = driver.find_element(By.CSS_SELECTOR, selector)
                    elem.clear()
                    elem.send_keys(value or "")
                elif action == "click" and selector:
                    elem = driver.find_element(By.CSS_SELECTOR, selector)
                    elem.click()
                elif action == "assert_text" and selector:
                    elem = driver.find_element(By.CSS_SELECTOR, selector)
                    actual_text = elem.text
                    if str(expected or "") in actual_text:
                        assertions_passed += 1
                    else:
                        assertions_failed += 1
                        raise AssertionError(f"Step {idx+1}: Expected text '{expected}' in selector '{selector}', got '{actual_text}'")
                else:
                    raise ValueError(f"Step {idx+1}: unsupported action '{action}' or missing selector.")

            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return TestExecutionResult(
                test_id=test_id,
                status="passed",
                actual_status_code=200,
                expected_status_code=200,
                response_time_ms=elapsed_ms,
                assertions_passed=assertions_passed or 1,
                assertions_failed=0,
            )

        except Exception as err:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            error_msg = f"Selenium UI execution error: {str(err)}"
            assertions_failed += 1

            if driver:
                try:
                    filename = f"screenshot_{test_id}_{int(time.time())}.png"
                    screenshot_path = os.path.join(SCREENSHOT_DIR, filename)
                    driver.save_screenshot(screenshot_path)
                except Exception as shot_err:
                    logger.warning(f"Could not capture screenshot: {shot_err}")

            return TestExecutionResult(
                test_id=test_id,
                status="failed",
                actual_status_code=500,
                expected_status_code=200,
                response_time_ms=elapsed_ms,
                assertions_passed=assertions_passed,
                assertions_failed=assertions_failed,
                error=error_msg,
                screenshot_path=screenshot_path,
            )
        finally:
            if driver:
                try:
                    driver.quit()
                except Exception:
                    pass

    def _simulate_ui_run(self, test_id: str, steps: list[dict], base_url: str) -> TestExecutionResult:
        """No Chrome on this host: report the UI test as skipped.

        This used to return a hard-coded "passed" result, so UI tests always looked green
        on any server without Chrome (including the hosted demo) even though nothing ran.
        """
        return TestExecutionResult(
            test_id=test_id,
            status="skipped",
            expected_status_code=200,
            response_time_ms=0.0,
            assertions_passed=0,
            assertions_failed=0,
            error="Skipped: headless Chrome is not available on this server, so the UI steps were not executed.",
        )
