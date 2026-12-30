import fs from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function assertNoOverflowAndTargets(page: Page) {
  const result = await page.evaluate(() => {
    const overflow =
      document.documentElement.scrollWidth > window.innerWidth
        ? {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }
        : null;
    const clipped: Array<{ label: string; left: number; right: number }> = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      "button, a, input:not([type='hidden'])",
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.top < -20 || rect.bottom < 0) continue;
      if (rect.left < -1.5 || rect.right > window.innerWidth + 1.5) {
        clipped.push({
          label: (el.innerText || el.getAttribute("aria-label") || el.id || el.tagName)
            .trim()
            .slice(0, 40),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        });
      }
    }
    return { overflow, clipped };
  });
  expect(result.overflow).toBeNull();
  expect(result.clipped).toEqual([]);
}

test.describe("ExamQ v0.3 Full UX/UI Redesign E2E (synthetic)", () => {
  test("Setup wizard (sliders & synced End Time) -> Share (QR + 6-char code, no raw URL) -> Member auto-join -> Pre-register -> Edit -> Confirm Go -> Back -> Repeat x2 -> Cancel -> Controller reorder", async ({
    browser,
  }) => {
    const ctrlCtx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const ctrlPage = await ctrlCtx.newPage();

    // 1. Create room from Home
    await ctrlPage.goto("/");
    await assertNoOverflowAndTargets(ctrlPage);
    await ctrlPage.getByTestId("create-room-button").click();
    await ctrlPage.waitForURL(/\/s\/([A-Z0-9]{6})$/);
    const roomCode = ctrlPage.url().match(/\/s\/([A-Z0-9]{6})/)?.[1] ?? "";
    expect(roomCode).toHaveLength(6);

    // 2. Onboarding Wizard Step 1 (separate from Monitoring!)
    await expect(ctrlPage.getByTestId("setup-wizard-step-1")).toBeVisible();
    await expect(ctrlPage.getByTestId("queue-column-M")).toHaveCount(0);
    await expect(ctrlPage.locator('input[type="datetime-local"]')).toHaveCount(0);

    // Room Name + Separate Date/Start/End
    await ctrlPage.locator("#exam-room-name").fill("SYN Hall 302");
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60_000);
    const pad2 = (n: number) => String(n).padStart(2, "0");
    await ctrlPage
      .locator("#exam-date")
      .fill(
        `${fiveMinAgo.getFullYear()}-${pad2(fiveMinAgo.getMonth() + 1)}-${pad2(fiveMinAgo.getDate())}`,
      );
    await ctrlPage
      .locator("#exam-start-time")
      .fill(`${pad2(fiveMinAgo.getHours())}:${pad2(fiveMinAgo.getMinutes())}`);

    // Synced Duration <-> End Time check
    const endBefore = await ctrlPage.locator("#exam-end-time").inputValue();
    await ctrlPage.getByRole("button", { name: "180m" }).click();
    const endAfter = await ctrlPage.locator("#exam-end-time").inputValue();
    expect(endAfter).not.toBe(endBefore);

    // Live ExamTimelineBar adjusts immediately when No-Toilet Start slider moves
    const timeline = ctrlPage.getByTestId("exam-timeline-bar");
    const startPctBefore = await timeline.getAttribute("data-start-pct");
    await ctrlPage.getByTestId("first-block-slider").fill("45");
    await ctrlPage.getByTestId("first-block-slider").dispatchEvent("input");
    const startPctAfter = await timeline.getAttribute("data-start-pct");
    expect(Number(startPctAfter)).toBeGreaterThan(Number(startPctBefore));

    // Continue -> Step 2 (Share)
    await ctrlPage.getByRole("button", { name: "Continue" }).click();
    await expect(ctrlPage.getByTestId("setup-wizard-step-2")).toBeVisible();
    await expect(ctrlPage.getByTestId("share-room-code")).toContainText(
      `${roomCode.slice(0, 3)} · ${roomCode.slice(3)}`,
    );
    // Verify NO raw URL link is shown on the Share screen!
    await expect(ctrlPage.getByTestId("setup-wizard-step-2")).not.toContainText("http://");
    await expect(ctrlPage.getByTestId("setup-wizard-step-2")).not.toContainText("/s/");
    await expect(ctrlPage.getByTestId("copy-room-code-button")).toBeVisible();

    // Enlarge QR modal Escape + focus restoration
    const enlargeBtn = ctrlPage.getByTestId("enlarge-qr-button");
    await enlargeBtn.click();
    await expect(ctrlPage.getByTestId("qr-enlarge-modal")).toBeVisible();
    await ctrlPage.keyboard.press("Escape");
    await expect(ctrlPage.getByTestId("qr-enlarge-modal")).toBeHidden();
    await expect(enlargeBtn).toBeFocused();

    // Start Monitoring
    await ctrlPage.getByTestId("start-monitoring-button").click();
    await expect(ctrlPage.getByTestId("dual-queue-summary")).toBeVisible();
    await expect(ctrlPage.getByTestId("room-title-heading")).toHaveText("SYN Hall 302");

    // Verify Wake Lock is completely removed and Bell popover works
    await expect(ctrlPage.getByText(/Keep Awake|Screen Awake/i)).toHaveCount(0);
    await ctrlPage.getByTestId("notification-bell-button").click();
    await expect(ctrlPage.getByTestId("notification-popover")).toBeVisible();
    await expect(ctrlPage.getByTestId("toggle-mute-button")).toHaveAttribute("aria-checked", "true");
    await expect(ctrlPage.getByTestId("toggle-sound-button")).toHaveAttribute("aria-checked", "false");
    await ctrlPage.keyboard.press("Escape");
    await expect(ctrlPage.getByTestId("notification-popover")).toBeHidden();

    // Inline room rename
    await ctrlPage.getByTestId("edit-room-name-button").click();
    await ctrlPage.getByTestId("edit-room-name-form").locator("input").fill("SYN Hall 302B");
    await ctrlPage.getByTestId("edit-room-name-form").getByRole("button", { name: "Save" }).click();
    await expect(ctrlPage.getByTestId("room-title-heading")).toHaveText("SYN Hall 302B");

    // 3. Member joins via Home Open Rooms list (mobile 375px)
    const staffCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const staffPage = await staffCtx.newPage();
    await staffPage.goto("/");
    await assertNoOverflowAndTargets(staffPage);
    await expect(staffPage.getByTestId(`open-room-${roomCode}`)).toContainText("SYN Hall 302B");
    await staffPage.getByTestId(`join-room-${roomCode}`).click();
    await staffPage.waitForURL(new RegExp(`/s/${roomCode}$`));

    // First visit ever: asks name once and creates EXACTLY 1 staff member (no duplicate POST /join race)
    await expect(staffPage.getByTestId("proctor-name-card")).toBeVisible();
    await staffPage.locator("#staff-label-input").fill("SYN-Proctor-1");
    await staffPage.getByRole("button", { name: "Join Room" }).click();
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible();

    // Verify controller sees exactly 1 joined member, not 2
    await expect(ctrlPage.getByRole("button", { name: "Room Members" })).toContainText("1", {
      timeout: 6000,
    });

    // In-place proctor rename preserves staffId/staffToken and keeps member count at 1
    const tokenBeforeRename = await staffPage.evaluate((code) => {
      const raw = window.localStorage.getItem(`examq_staff_${code}`);
      return raw ? (JSON.parse(raw) as { staffToken?: string }).staffToken : null;
    }, roomCode);
    await staffPage.getByTestId("edit-proctor-name-button").click();
    await staffPage.getByTestId("edit-proctor-name-form").locator("input").fill("SYN-Proctor-Renamed");
    await staffPage.getByTestId("edit-proctor-name-form").getByRole("button", { name: "Save" }).click();
    await expect(staffPage.getByTestId("edit-proctor-name-button")).toContainText("SYN-Proctor-Renamed");
    const tokenAfterRename = await staffPage.evaluate((code) => {
      const raw = window.localStorage.getItem(`examq_staff_${code}`);
      return raw ? (JSON.parse(raw) as { staffToken?: string }).staffToken : null;
    }, roomCode);
    expect(tokenAfterRename).toBe(tokenBeforeRename);
    await expect(ctrlPage.getByRole("button", { name: "Room Members" })).toContainText("1", {
      timeout: 6000,
    });

    // Reload & reopen: remembered forever (auto-joins without asking name again!)
    await staffPage.reload();
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible();
    await expect(staffPage.getByTestId("proctor-name-card")).toHaveCount(0);

    // Clear per-room staff storage (simulate iPhone reopen / new room) -> STILL auto-joins with remembered name!
    await staffPage.evaluate((code) => {
      window.localStorage.removeItem(`examq_staff_${code}`);
      window.sessionStorage.removeItem(`examq_staff_${code}`);
      document.cookie = `eq_s_${code}=; Path=/; Max-Age=0`;
    }, roomCode);
    await staffPage.reload();
    await expect(staffPage.getByTestId("dual-queue-summary")).toBeVisible({ timeout: 8000 });
    await expect(staffPage.getByTestId("proctor-name-card")).toHaveCount(0);

    // Returning proctor enters a brand-new 2nd room -> auto-joins cleanly without hanging on "Joining as..."
    const room2Res = await ctrlPage.request.post("/api/sessions");
    expect(room2Res.status()).toBe(201);
    const room2 = (await room2Res.json()) as {
      sessionId: string;
      controllerKey: string;
    };
    const staffPage2 = await staffCtx.newPage();
    await staffPage2.goto(`/s/${room2.sessionId}`);
    await expect(staffPage2.getByTestId("dual-queue-summary")).toBeVisible({ timeout: 8000 });
    await expect(staffPage2.getByTestId("auto-joining-status")).toHaveCount(0);
    await expect(staffPage2.getByTestId("proctor-name-card")).toHaveCount(0);
    // Verify exactly 1 member joined room2 (no phantom duplicates)
    const room2Get = await ctrlPage.request.get(`/api/sessions/${room2.sessionId}`, {
      headers: { "X-Controller-Key": room2.controllerKey },
    });
    const room2Snap = (await room2Get.json()) as { snapshot: { staff: unknown[] } };
    expect(room2Snap.snapshot.staff).toHaveLength(1);
    await staffPage2.close();
    await ctrlPage.request.delete(`/api/sessions/${room2.sessionId}`, {
      headers: { "X-Controller-Key": room2.controllerKey },
    });

    // 4. Pre-register during no-toilet time (FIRST_30_MIN since started 5m ago with 45m start band!)
    await expect(staffPage.getByTestId("window-status-badge")).toHaveAttribute(
      "data-window-status",
      "FIRST_30_MIN",
    );
    await staffPage.locator("#staff-student-number").fill("SYN-101");
    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await expect(staffPage.getByTestId("staff-preregister-notice")).toBeVisible();
    await expect(staffPage.getByTestId("queue-column-M")).toContainText("#SYN-101");

    await staffPage.locator("#staff-student-number").fill("SYN-102");
    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await expect(staffPage.getByTestId("queue-column-M")).toContainText("#SYN-102");

    // Member does NOT see Reorder arrows; Controller DOES
    await expect(staffPage.getByRole("button", { name: /Move Up/i })).toHaveCount(0);
    await expect(ctrlPage.getByRole("button", { name: "Move Up #SYN-102" })).toBeVisible({ timeout: 6000 });

    // Member edits SYN-101 -> SYN-101X (and back to SYN-101)
    await staffPage.getByRole("button", { name: "Edit student #SYN-101" }).click();
    const editInput = staffPage.locator('form[data-testid^="edit-entry-form-"] input');
    await editInput.fill("SYN-101X");
    await staffPage.locator('form[data-testid^="edit-entry-form-"]').getByRole("button", { name: "Save" }).click();
    await expect(staffPage.getByTestId("queue-column-M")).toContainText("#SYN-101X");

    // Member taps Go outside window -> confirmation prompt -> Confirm Go -> enters bathroom!
    await staffPage.getByRole("button", { name: "Enter Bathroom #SYN-101X" }).click();
    await expect(staffPage.locator('[data-testid^="confirm-go-prompt-"]')).toBeVisible();
    await staffPage.locator('[data-testid^="confirm-go-button-"]').click();
    await expect(staffPage.getByTestId("occupancy-M")).toContainText("#SYN-101X");

    // Member marks Back
    await staffPage.getByRole("button", { name: "Mark Returned #SYN-101X" }).click();
    await expect(staffPage.getByTestId("occupancy-M")).toHaveAttribute("data-occupancy", "vacant");

    // Unlimited repeat visit: SYN-101X joins a 2nd time -> shows ×2 badge!
    await staffPage.locator("#staff-student-number").fill("SYN-101X");
    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await expect(staffPage.getByTestId("queue-column-M").getByTestId("repeat-visit-badge")).toContainText("×2");

    // Member cancels SYN-102
    await staffPage.getByRole("button", { name: "Cancel entry #SYN-102" }).click();
    await expect(staffPage.getByTestId("queue-column-M")).not.toContainText("#SYN-102");

    // Controller modal focus traps (Schedule, Share, Members) keep initial & Tab focus inside modal
    for (const [btnName, modalTestId] of [
      ["Exam Schedule", "schedule-modal"],
      ["Share Room Code & QR", "share-modal"],
      ["Room Members", "members-modal"],
    ] as const) {
      const trigger = ctrlPage.getByRole("button", { name: btnName });
      await trigger.click();
      const modal = ctrlPage.getByTestId(modalTestId);
      await expect(modal).toBeVisible();
      const startsInside = await modal.evaluate((el) => el.contains(document.activeElement));
      expect(startsInside).toBe(true);
      for (let i = 0; i < 12; i += 1) {
        await ctrlPage.keyboard.press("Tab");
        const stillInside = await modal.evaluate((el) => el.contains(document.activeElement));
        expect(stillInside).toBe(true);
      }
      await ctrlPage.keyboard.press("Shift+Tab");
      const insideAfterShiftTab = await modal.evaluate((el) => el.contains(document.activeElement));
      expect(insideAfterShiftTab).toBe(true);
      await ctrlPage.keyboard.press("Escape");
      await expect(modal).toBeHidden();
      await expect(trigger).toBeFocused();
    }

    // Controller & Staff both download valid บส. 06 Excel (.xlsx) and raw CSV
    const [ctrlDl] = await Promise.all([
      ctrlPage.waitForEvent("download"),
      ctrlPage.getByTestId("export-xlsx-button").click(),
    ]);
    expect(ctrlDl.suggestedFilename()).toMatch(
      new RegExp(`^examq-bs06-${roomCode}-.*\\.xlsx$`),
    );
    const ctrlDlPath = await ctrlDl.path();
    expect(ctrlDlPath).toBeTruthy();
    const ctrlBytes = await fs.readFile(ctrlDlPath!);
    // Verify valid ZIP/XLSX magic bytes PK\x03\x04
    expect(ctrlBytes[0]).toBe(0x50);
    expect(ctrlBytes[1]).toBe(0x4b);
    expect(ctrlBytes[2]).toBe(0x03);
    expect(ctrlBytes[3]).toBe(0x04);

    const [staffDl] = await Promise.all([
      staffPage.waitForEvent("download"),
      staffPage.getByTestId("export-xlsx-button").click(),
    ]);
    expect(staffDl.suggestedFilename()).toMatch(
      new RegExp(`^examq-bs06-${roomCode}-.*\\.xlsx$`),
    );

    const [staffCsvDl] = await Promise.all([
      staffPage.waitForEvent("download"),
      staffPage.getByTestId("export-csv-button").click(),
    ]);
    expect(staffCsvDl.suggestedFilename()).toMatch(
      new RegExp(`^examq-log-${roomCode}-.*\\.csv$`),
    );

    // Export failure is visibly handled via export-error-banner (never silent)
    await staffPage.route(`**/api/sessions/${roomCode}/export*`, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Export error test", code: "INTERNAL_ERROR" }),
      });
    });
    await staffPage.getByTestId("export-xlsx-button").click();
    await expect(staffPage.getByTestId("export-error-banner")).toBeVisible();
    await staffPage.unroute(`**/api/sessions/${roomCode}/export*`);

    // Open room deletion: Staff deletes room via 6-char room code even without controller key
    await staffPage.getByTestId("staff-delete-room-button").click();
    const confirmStaffDel = staffPage.getByTestId("confirm-staff-delete-room-button");
    await expect(confirmStaffDel).toBeDisabled();
    await staffPage.getByTestId("staff-delete-code-input").fill(roomCode.toLowerCase());
    await expect(confirmStaffDel).toBeEnabled();
    await confirmStaffDel.click();
    await staffPage.waitForURL(/\/$/);

    // Open room deletion from Home by an anonymous visitor (no controller key stored)
    const orphanRes = await ctrlPage.request.post("/api/sessions", {
      data: { roomName: "SYN Orphaned Room" },
    });
    expect(orphanRes.status()).toBe(201);
    const orphan = (await orphanRes.json()) as { sessionId: string };
    const visitorCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const visitorPage = await visitorCtx.newPage();
    await visitorPage.goto("/");
    await expect(visitorPage.getByTestId(`open-room-${orphan.sessionId}`)).toBeVisible();
    await visitorPage.getByTestId(`delete-room-${orphan.sessionId}`).click();
    const confirmHomeDel = visitorPage.getByTestId(`confirm-delete-room-${orphan.sessionId}`);
    await expect(confirmHomeDel).toBeDisabled();
    await visitorPage.getByTestId(`delete-room-code-input-${orphan.sessionId}`).fill(orphan.sessionId);
    await expect(confirmHomeDel).toBeEnabled();
    await confirmHomeDel.click();
    await expect(visitorPage.getByTestId(`open-room-${orphan.sessionId}`)).toHaveCount(0);
    await visitorCtx.close();

    await staffCtx.close();
    await ctrlCtx.close();
  });

  test("Responsive zero-overflow & zero-clipping across 7 viewports (portrait, short landscape, tablet, desktop) + Home 500 error/retry", async ({
    browser,
  }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 568, height: 320 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 844, height: 390 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();

      await page.goto("/");
      await assertNoOverflowAndTargets(page);

      // Switch to Thai + Dark
      await page.getByTestId("locale-toggle").click();
      await page.getByTestId("theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("lang", "th");
      await expect(page.locator("html")).toHaveClass(/dark/);
      await assertNoOverflowAndTargets(page);

      // Check /guide at this viewport in TH Dark
      await page.goto("/guide");
      await expect(page.getByTestId("guide-verified-version")).toContainText("v0.3.2");
      await assertNoOverflowAndTargets(page);

      await ctx.close();
    }

    // Home directory error/retry state never disguises 500 as empty rooms
    const errCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const errPage = await errCtx.newPage();
    let failRooms = true;
    await errPage.route("**/api/sessions", async (route) => {
      if (route.request().method() === "GET" && failRooms) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Simulated outage", code: "INTERNAL_ERROR" }),
        });
        return;
      }
      await route.continue();
    });
    await errPage.goto("/");
    await expect(errPage.getByTestId("rooms-error-banner")).toBeVisible();
    await expect(errPage.getByTestId("empty-open-rooms")).toHaveCount(0);
    failRooms = false;
    await errPage.getByTestId("rooms-retry-button").click();
    await expect(errPage.getByTestId("rooms-error-banner")).toHaveCount(0);
    await errCtx.close();
  });
});
