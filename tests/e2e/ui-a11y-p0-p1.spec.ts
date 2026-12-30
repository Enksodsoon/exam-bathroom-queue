import { expect, test, type Page } from "@playwright/test";

async function assertTouchTargetsAndNoOverflow(page: Page) {
  const result = await page.evaluate(() => {
    const overflow =
      document.documentElement.scrollWidth > window.innerWidth
        ? {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }
        : null;
    const small: Array<{ tag: string; label: string; w: number; h: number }> = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      "button, a, summary, input:not([type='checkbox']):not([type='range'])",
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.top < -20) continue; // offscreen skip link until focused
      if (rect.height < 43.5 || rect.width < 43.5) {
        small.push({
          tag: el.tagName.toLowerCase(),
          label: (el.innerText || el.getAttribute("aria-label") || el.id || "")
            .trim()
            .slice(0, 40),
          w: Math.round(rect.width * 10) / 10,
          h: Math.round(rect.height * 10) / 10,
        });
      }
    }
    return { overflow, small };
  });
  expect(result.overflow).toBeNull();
  expect(result.small).toEqual([]);
}

test.describe("UI & Accessibility v0.3 verification (synthetic data)", () => {
  test("Keyboard focus trap & Escape on Home QR scanner and Enlarge QR modal", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          throw new DOMException("Denied locally", "NotAllowedError");
        },
      });
    });

    await page.goto("/");
    const scanBtn = page.getByTestId("home-qr-scan-button");
    await scanBtn.click();
    const scannerModal = page.getByTestId("qr-scanner-modal");
    await expect(scannerModal).toBeVisible();

    const closeScannerBtn = page.getByRole("button", { name: "Close scanner" });
    await expect(closeScannerBtn).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeScannerBtn).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(closeScannerBtn).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(scannerModal).toBeHidden();
    await expect(scanBtn).toBeFocused();

    // Create room -> Step 1 -> Step 2 -> Enlarge QR focus trap
    await page.getByTestId("create-room-button").click();
    await page.waitForURL(/\/s\/[A-Z0-9]{6}$/);
    await expect(page.locator("h1")).toHaveCount(1);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByTestId("setup-wizard-step-2")).toBeVisible();

    const enlargeBtn = page.getByTestId("enlarge-qr-button");
    await enlargeBtn.click();
    const enlargeModal = page.getByTestId("qr-enlarge-modal");
    await expect(enlargeModal).toBeVisible();

    const closeQrBtn = page.getByRole("button", { name: "Close QR" });
    await expect(closeQrBtn).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeQrBtn).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(enlargeModal).toBeHidden();
    await expect(enlargeBtn).toBeFocused();
  });

  test("Home 6-char room code auto-uppercase & Forget saved access clears credentials", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    await page.goto("/");
    await page.getByTestId("create-room-button").click();
    await page.waitForURL(/\/s\/([A-Z0-9]{6})$/);
    const roomCode = page.url().match(/\/s\/([A-Z0-9]{6})/)?.[1] ?? "";

    await page.goto("/");
    await expect(page.getByTestId(`open-room-${roomCode}`)).toBeVisible();
    await page.getByTestId(`forget-room-${roomCode}`).click();

    const keysAfterForget = await page.evaluate((id) => ({
      ls: window.localStorage.getItem(`examq_controller_key_${id}`),
      ss: window.sessionStorage.getItem(`examq_controller_key_${id}`),
    }), roomCode);
    expect(keysAfterForget).toEqual({ ls: null, ss: null });

    // Typing lowercase 6-char room code auto-uppercases and navigates
    await page.locator("#join-session-input").fill(roomCode.toLowerCase());
    await expect(page.locator("#join-session-input")).toHaveValue(roomCode);
    await page.getByRole("button", { name: "Join Room" }).click();
    await page.waitForURL(new RegExp(`/s/${roomCode}$`));

    await ctx.close();
  });

  test("Narrow viewports (320x568), EN/TH bilingual a11y, touch targets, and /guide", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();

    await page.goto("/");
    await assertTouchTargetsAndNoOverflow(page);

    // Switch to Thai
    await page.getByTestId("locale-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await expect(page.getByTestId("create-room-button")).toContainText("สร้างห้อง");
    const guideAriaTh = await page.getByTestId("guide-link").getAttribute("aria-label");
    expect(guideAriaTh?.startsWith("คู่มือ")).toBe(true);

    // Create room -> Step 1 -> Step 2 -> Monitoring in Thai at 320px
    await page.getByTestId("create-room-button").click();
    await page.waitForURL(/\/s\/[A-Z0-9]{6}$/);
    await expect(page.getByTestId("setup-wizard-step-1")).toBeVisible();
    await assertTouchTargetsAndNoOverflow(page);
    await page.getByRole("button", { name: "ถัดไป" }).click();
    await expect(page.getByTestId("setup-wizard-step-2")).toBeVisible();
    await assertTouchTargetsAndNoOverflow(page);
    await page.getByTestId("start-monitoring-button").click();
    await expect(page.getByTestId("window-status-badge")).toBeVisible();
    await expect(page.getByTestId("end-room-button")).toContainText("ปิดห้อง");
    await assertTouchTargetsAndNoOverflow(page);

    // Switch back to EN and check /guide
    await page.getByTestId("locale-toggle").click();
    await expect(page.getByTestId("end-room-button")).toContainText("End Room");
    await page.getByTestId("guide-link").click();
    await page.waitForURL(/\/guide$/);
    await expect(page).toHaveTitle("User Manual · ExamQ");
    await expect(page.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("author-footer").getByRole("link", { name: "Guide" })).toHaveCount(0);
    await assertTouchTargetsAndNoOverflow(page);

    await ctx.close();
  });
});
