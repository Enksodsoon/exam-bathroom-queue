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
      "button, a, summary, input:not([type='checkbox'])",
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

test.describe("UI & Accessibility P0/P1 verification (synthetic data)", () => {
  test("P0-4 keyboard focus trap & Escape on Home QR scanner and Enlarge QR modal", async ({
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
    const scanBtn = page.getByRole("button", { name: "Scan QR code" });
    await scanBtn.click();
    const scannerModal = page.getByTestId("qr-scanner-modal");
    await expect(scannerModal).toBeVisible();

    // Tab must stay trapped inside modal (never escape to #join-session-input)
    const closeScannerBtn = page.getByRole("button", { name: "Close scanner" });
    await expect(closeScannerBtn).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeScannerBtn).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(closeScannerBtn).toBeFocused();

    // Escape closes modal and restores focus to opener
    await page.keyboard.press("Escape");
    await expect(scannerModal).toBeHidden();
    await expect(scanBtn).toBeFocused();

    // Create session & verify Enlarge QR modal focus trap, Escape, and focus restore
    await page.getByRole("button", { name: "Create Exam Session" }).click();
    await page.waitForURL(/\/s\/[^/?#]+$/);
    await expect(page).toHaveTitle(/^Session .+ · ExamQ$/);
    await expect(page.locator("h1")).toHaveCount(1);

    await page.getByRole("button", { name: "Share QR Code" }).click();
    const enlargeBtn = page.getByTestId("enlarge-qr-button");
    await enlargeBtn.click();
    const enlargeModal = page.getByTestId("qr-enlarge-modal");
    await expect(enlargeModal).toBeVisible();

    const closeQrBtn = page.getByRole("button", { name: "Close large QR" });
    await expect(closeQrBtn).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeQrBtn).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(enlargeModal).toBeHidden();
    await expect(enlargeBtn).toBeFocused();
  });

  test("P0-1/QA-08 invite rotation recovery, P0-2 Switch Staff guard & invite confidentiality, P0-3 bare link notice, QA-05 FIFO UI, QA-06 Home dismiss credential clear", async ({
    browser,
  }) => {
    const ctrlCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ctrlPage = await ctrlCtx.newPage();

    await ctrlPage.goto("/");
    await ctrlPage.getByRole("button", { name: "Create Exam Session" }).click();
    await ctrlPage.waitForURL(/\/s\/([^/?#]+)$/);
    const sessionId = ctrlPage.url().match(/\/s\/([^/?#]+)/)?.[1] ?? "";
    expect(sessionId).toBeTruthy();

    // Configure ALLOWED window
    await ctrlPage.getByRole("button", { name: "Exam Timer Settings" }).click();
    await ctrlPage.getByRole("button", { name: "Set Start = Now" }).click();
    await ctrlPage.locator("#exam-duration-minutes").fill("120");
    await ctrlPage.locator("#exam-clock-offset").fill("35");
    await ctrlPage.getByRole("button", { name: "Save Exam Config" }).click();
    await expect(ctrlPage.getByText("Timer saved.")).toBeVisible();

    // Grab invite URL
    await ctrlPage.getByRole("button", { name: "Share QR Code" }).click();
    const inviteUrl = await ctrlPage.getByRole("textbox", { name: "Staff Join Link" }).inputValue();
    const inviteCode = new URL(inviteUrl).searchParams.get("invite") ?? "";
    expect(inviteCode.length).toBeGreaterThan(0);

    // Add 2 Male students to test QA-05 FIFO UI
    await ctrlPage.locator("#controller-student-number").fill("SYN-M1");
    await ctrlPage.getByRole("button", { name: "Add Student" }).click();
    await expect(ctrlPage.getByTestId("queue-column-M")).toContainText("#SYN-M1");
    await ctrlPage.locator("#controller-student-number").fill("SYN-M2");
    await ctrlPage.getByRole("button", { name: "Add Student" }).click();
    await expect(ctrlPage.getByTestId("queue-column-M")).toContainText("#SYN-M2");

    // Controller retains full control on both queued rows (matches e457a87 backend)
    const ctrlM1Enter = ctrlPage.getByRole("button", { name: "Enter Bathroom #SYN-M1" });
    const ctrlM2Enter = ctrlPage.getByRole("button", { name: "Enter Bathroom #SYN-M2" });
    await expect(ctrlM1Enter).toBeEnabled();
    await expect(ctrlM2Enter).toBeEnabled();

    // Staff mobile context (375x667)
    const staffCtx = await browser.newContext({ viewport: { width: 375, height: 667 } });
    const staffPage = await staffCtx.newPage();

    // P0-3: Home rejects bare session ID without invite code and guides user to paste full invite link
    await staffPage.goto("/");
    await staffPage.locator("#join-session-input").fill(sessionId);
    await staffPage.getByRole("button", { name: "Join Session" }).click();
    await expect(
      staffPage
        .getByRole("alert")
        .filter({ hasText: "Paste the full staff invite link" }),
    ).toBeVisible();

    // P0-3: Bare /s/<id> without ?invite= shows missing-invite-notice + Home scanner link
    await staffPage.goto(`/s/${sessionId}`);
    await expect(staffPage.getByTestId("missing-invite-notice")).toBeVisible();
    await expect(staffPage.getByTestId("staff-join-home-link")).toBeVisible();

    // Join with real invite link
    await staffPage.goto(inviteUrl);
    await staffPage.locator("#staff-label-input").fill("SYN-Hall-A");
    await staffPage.getByRole("button", { name: "Join Session" }).click();
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible();
    await expect(staffPage.locator("h1")).toHaveCount(1);

    // QA-05 Staff FIFO UI: #1 has Enter Bathroom, #2 does not
    await expect(staffPage.getByRole("button", { name: "Enter Bathroom #SYN-M1" })).toBeVisible();
    await expect(staffPage.getByRole("button", { name: "Enter Bathroom #SYN-M2" })).toHaveCount(0);

    // Invite confidentiality: inviteCode must NEVER be persisted in staff browser storage
    const leakedInviteInStorage = await staffPage.evaluate((code) => {
      const dump = (s: Storage) =>
        Array.from({ length: s.length }, (_, i) => {
          const k = s.key(i);
          return k ? `${k}=${s.getItem(k)}` : "";
        }).join("\n");
      return (
        dump(window.localStorage).includes(code) ||
        dump(window.sessionStorage).includes(code)
      );
    }, inviteCode);
    expect(leakedInviteInStorage).toBe(false);

    // P0-2: Resume without ?invite= -> Switch Staff requires confirmation (prevents accidental lockout)
    await staffPage.goto(`/s/${sessionId}`);
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible();
    await staffPage.getByTitle("Switch Staff").click();
    await expect(staffPage.getByTestId("switch-staff-confirm")).toBeVisible();
    await expect(staffPage.getByTestId("switch-staff-confirm")).toContainText("Needs QR or invite link");
    await staffPage.getByRole("button", { name: "Cancel" }).click();
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible();

    // P0-1 / QA-08: Rotate invite -> revoked staff clears storage and lands on StaffJoinForm with notice
    await ctrlPage.getByRole("button", { name: "Rotate Join Link" }).click();
    await expect(staffPage.locator("#staff-label-input")).toBeVisible({ timeout: 6000 });
    await expect(staffPage.getByTestId("staff-join-notice")).toBeVisible();
    await expect(staffPage.getByTestId("staff-join-home-link")).toBeVisible();

    // QA-06: Home Resume Dismiss clears controllerKey from localStorage and sessionStorage
    await ctrlPage.goto("/");
    await expect(ctrlPage.getByTestId("resume-sessions-card")).toBeVisible();
    await ctrlPage.getByRole("button", { name: "Dismiss saved session" }).click();
    const keysAfterDismiss = await ctrlPage.evaluate((id) => ({
      ls: window.localStorage.getItem(`examq_controller_key_${id}`),
      ss: window.sessionStorage.getItem(`examq_controller_key_${id}`),
    }), sessionId);
    expect(keysAfterDismiss).toEqual({ ls: null, ss: null });

    await staffCtx.close();
    await ctrlCtx.close();
  });

  test("Narrow viewports (320x568 & 375x667), EN/TH bilingual a11y, End Room label, push status pill, and /guide", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();

    await page.goto("/");
    await assertTouchTargetsAndNoOverflow(page);

    // Switch to Thai and verify localized aria-labels + WCAG 2.5.3 Label in Name
    await page.getByTestId("locale-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await expect(page.getByRole("button", { name: "สร้างห้องสอบใหม่" })).toBeVisible();
    const guideAriaTh = await page.getByTestId("guide-link").getAttribute("aria-label");
    expect(guideAriaTh?.startsWith("คู่มือ")).toBe(true);

    // Create session in Thai at 320px narrow viewport
    await page.getByRole("button", { name: "สร้างห้องสอบใหม่" }).click();
    await page.waitForURL(/\/s\/[^/?#]+$/);
    await expect(page.getByTestId("window-status-badge")).toBeVisible();

    // End Room stays visibly labeled (never bare X) and Push pill has visible labeled text
    await expect(page.getByTestId("end-room-button")).toContainText("ปิดห้อง");
    await expect(page.getByTestId("push-pilot-status")).toContainText("แจ้งเตือน:");
    await assertTouchTargetsAndNoOverflow(page);

    // Switch back to EN and verify push-pilot-status + Guide
    await page.getByTestId("locale-toggle").click();
    await expect(page.getByTestId("end-room-button")).toContainText("End Room");
    await expect(page.getByTestId("push-pilot-status")).toContainText(/Push: (Not enabled|Unavailable)/);
    const guideAriaEn = await page.getByTestId("guide-link").getAttribute("aria-label");
    expect(guideAriaEn?.startsWith("Guide")).toBe(true);

    // Navigate to /guide -> unique title, aria-pressed on filters, 44px TOC links, no footer Guide self-link
    await page.getByTestId("guide-link").click();
    await page.waitForURL(/\/guide$/);
    await expect(page).toHaveTitle("User Manual · ExamQ");
    await expect(page.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("author-footer").getByRole("link", { name: "Guide" })).toHaveCount(0);
    await assertTouchTargetsAndNoOverflow(page);

    await ctx.close();
  });
});
