import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "guide");
const PORT = Number(process.env.EXAMQ_GUIDE_PORT || 3107);
const BASE_URL = process.env.EXAMQ_GUIDE_BASE_URL || `http://127.0.0.1:${PORT}`;

async function waitForHealth(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server did not become healthy at ${url} within ${timeoutMs}ms`);
}

async function annotateAndSave(page, items, filename) {
  const resolved = [];
  for (const item of items) {
    const box = await item.locator.boundingBox();
    if (!box) {
      throw new Error(`Missing boundingBox for step ${item.num} in ${filename}`);
    }
    resolved.push({
      num: item.num,
      dx: item.dx ?? 0,
      dy: item.dy ?? -48,
      color: item.color ?? "#059669",
      box,
    });
  }

  await page.evaluate((annotations) => {
    const existing = document.getElementById("examq-guide-overlay");
    if (existing) existing.remove();

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("id", "examq-guide-overlay");
    svg.setAttribute("width", String(window.innerWidth));
    svg.setAttribute("height", String(window.innerHeight));
    svg.style.position = "fixed";
    svg.style.inset = "0";
    svg.style.width = "100vw";
    svg.style.height = "100vh";
    svg.style.pointerEvents = "none";
    svg.style.zIndex = "99999";

    const defs = document.createElementNS(svgNS, "defs");

    const filter = document.createElementNS(svgNS, "filter");
    filter.setAttribute("id", "badge-shadow");
    filter.setAttribute("x", "-30%");
    filter.setAttribute("y", "-30%");
    filter.setAttribute("width", "160%");
    filter.setAttribute("height", "160%");
    const feDrop = document.createElementNS(svgNS, "feDropShadow");
    feDrop.setAttribute("dx", "0");
    feDrop.setAttribute("dy", "2");
    feDrop.setAttribute("stdDeviation", "3");
    feDrop.setAttribute("flood-color", "#0f172a");
    feDrop.setAttribute("flood-opacity", "0.28");
    filter.appendChild(feDrop);
    defs.appendChild(filter);

    const uniqueColors = [...new Set(annotations.map((a) => a.color))];
    for (const color of uniqueColors) {
      const marker = document.createElementNS(svgNS, "marker");
      marker.setAttribute("id", `arrow-${color.replace("#", "")}`);
      marker.setAttribute("viewBox", "0 0 10 10");
      marker.setAttribute("refX", "8");
      marker.setAttribute("refY", "5");
      marker.setAttribute("markerWidth", "6");
      marker.setAttribute("markerHeight", "6");
      marker.setAttribute("orient", "auto-start-reverse");
      const arrowPath = document.createElementNS(svgNS, "path");
      arrowPath.setAttribute("d", "M 0 1.5 L 9 5 L 0 8.5 z");
      arrowPath.setAttribute("fill", color);
      marker.appendChild(arrowPath);
      defs.appendChild(marker);
    }
    svg.appendChild(defs);

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const a of annotations) {
      const { box, num, dx, dy, color } = a;
      const pad = 4;
      const rx = Math.max(2, box.x - pad);
      const ry = Math.max(2, box.y - pad);
      const rw = box.width + pad * 2;
      const rh = box.height + pad * 2;

      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", String(rx));
      rect.setAttribute("y", String(ry));
      rect.setAttribute("width", String(rw));
      rect.setAttribute("height", String(rh));
      rect.setAttribute("rx", "8");
      rect.setAttribute("fill", color);
      rect.setAttribute("fill-opacity", "0.08");
      rect.setAttribute("stroke", color);
      rect.setAttribute("stroke-width", "2.5");
      svg.appendChild(rect);

      const targetCenterX = rx + rw / 2;
      const targetCenterY = ry + rh / 2;

      const badgeR = 15;
      const cx = Math.min(vw - badgeR - 6, Math.max(badgeR + 6, targetCenterX + dx));
      const cy = Math.min(vh - badgeR - 6, Math.max(badgeR + 6, targetCenterY + dy));

      const tx = Math.max(rx, Math.min(cx, rx + rw));
      const ty = Math.max(ry, Math.min(cy, ry + rh));

      const dist = Math.hypot(tx - cx, ty - cy);
      if (dist > badgeR + 4) {
        const ux = (tx - cx) / dist;
        const uy = (ty - cy) / dist;
        const x1 = cx + ux * (badgeR + 2);
        const y1 = cy + uy * (badgeR + 2);
        const x2 = tx - ux * 3;
        const y2 = ty - uy * 3;

        const halo = document.createElementNS(svgNS, "line");
        halo.setAttribute("x1", String(x1));
        halo.setAttribute("y1", String(y1));
        halo.setAttribute("x2", String(x2));
        halo.setAttribute("y2", String(y2));
        halo.setAttribute("stroke", "#ffffff");
        halo.setAttribute("stroke-width", "5.5");
        halo.setAttribute("stroke-linecap", "round");
        halo.setAttribute("stroke-opacity", "0.9");
        svg.appendChild(halo);

        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", String(x1));
        line.setAttribute("y1", String(y1));
        line.setAttribute("x2", String(x2));
        line.setAttribute("y2", String(y2));
        line.setAttribute("stroke", color);
        line.setAttribute("stroke-width", "2.8");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("marker-end", `url(#arrow-${color.replace("#", "")})`);
        svg.appendChild(line);
      }

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", String(cx));
      circle.setAttribute("cy", String(cy));
      circle.setAttribute("r", String(badgeR));
      circle.setAttribute("fill", color);
      circle.setAttribute("stroke", "#ffffff");
      circle.setAttribute("stroke-width", "2.5");
      circle.setAttribute("filter", "url(#badge-shadow)");
      svg.appendChild(circle);

      const text = document.createElementNS(svgNS, "text");
      text.setAttribute("x", String(cx));
      text.setAttribute("y", String(cy + 1));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("dominant-baseline", "central");
      text.setAttribute("fill", "#ffffff");
      text.setAttribute("font-family", "system-ui, -apple-system, sans-serif");
      text.setAttribute("font-size", "13");
      text.setAttribute("font-weight", "700");
      text.textContent = String(num);
      svg.appendChild(text);
    }

    document.body.appendChild(svg);
  }, resolved);

  await page.screenshot({ path: path.join(OUT_DIR, filename) });
  await page.evaluate(() => {
    document.getElementById("examq-guide-overlay")?.remove();
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let serverProc = null;
  let tempDataDir = null;
  if (!process.env.EXAMQ_GUIDE_BASE_URL) {
    tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "examq-guide-shots-"));
    const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
    const env = {
      ...process.env,
      EXAMQ_DATA_DIR: tempDataDir,
      EXAMQ_DISABLE_RATE_LIMIT: "1",
    };
    delete env.VERCEL;
    delete env.UPSTASH_REDIS_REST_URL;
    delete env.UPSTASH_REDIS_REST_TOKEN;
    serverProc = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)], {
      cwd: ROOT,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    serverProc.stderr?.on("data", (d) => process.stderr.write(d));
  }

  let browser;
  try {
    await waitForHealth(BASE_URL);
    browser = await chromium.launch();

    // Seed one sample open room via API so Home shows a populated directory
    const seedRes = await fetch(`${BASE_URL}/api/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ roomName: "Hall 101 · Physiology" }),
    });
    const seeded = await seedRes.json();
    await fetch(`${BASE_URL}/api/sessions/${seeded.sessionId}/config`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-controller-key": seeded.controllerKey,
      },
      body: JSON.stringify({
        startTimeMs: Date.now() - 45 * 60_000,
        durationMinutes: 120,
        firstBlockMinutes: 30,
        lastBlockMinutes: 20,
        roomName: "Hall 101 · Physiology",
      }),
    });

    // 1. Home & Open Rooms Directory
    const homeCtx = await browser.newContext({ viewport: { width: 1080, height: 760 } });
    const homePage = await homeCtx.newPage();
    await homePage.goto(BASE_URL, { waitUntil: "load" });
    await homePage.getByTestId(`open-room-${seeded.roomCode}`).waitFor();
    await homePage.waitForTimeout(250);
    await annotateAndSave(
      homePage,
      [
        { num: 1, locator: homePage.getByTestId("locale-toggle"), dx: -40, dy: 46, color: "#0284c7" },
        { num: 2, locator: homePage.getByTestId("create-room-button"), dx: 45, dy: 52, color: "#059669" },
        { num: 3, locator: homePage.locator("#join-session-input"), dx: -95, dy: 52, color: "#2563eb" },
        { num: 4, locator: homePage.getByTestId(`join-room-${seeded.roomCode}`), dx: -75, dy: 48, color: "#059669" },
      ],
      "01-home.png",
    );

    // 2. Onboarding Wizard Step 1 (Name & Schedule sliders)
    await homePage.getByTestId("create-room-button").click();
    await homePage.waitForURL(/\/s\/[^/?#]+$/);
    const ctrlPage = homePage;
    await ctrlPage.setViewportSize({ width: 1040, height: 960 });
    await ctrlPage.getByTestId("setup-wizard-step-1").waitFor();

    const pastStart = new Date(Date.now() - 45 * 60_000);
    const pad2 = (n) => String(n).padStart(2, "0");
    await ctrlPage.locator("#exam-room-name").fill("Hall 302 · Anatomy");
    await ctrlPage.locator("#exam-date").fill(`${pastStart.getFullYear()}-${pad2(pastStart.getMonth() + 1)}-${pad2(pastStart.getDate())}`);
    await ctrlPage.locator("#exam-start-time").fill(`${pad2(pastStart.getHours())}:${pad2(pastStart.getMinutes())}`);
    await ctrlPage.waitForTimeout(200);

    await annotateAndSave(
      ctrlPage,
      [
        { num: 1, locator: ctrlPage.locator("#exam-room-name"), dx: -175, dy: -36, color: "#0284c7" },
        { num: 2, locator: ctrlPage.locator("#exam-start-time"), dx: 0, dy: -46, color: "#059669" },
        { num: 3, locator: ctrlPage.getByTestId("duration-slider"), dx: -140, dy: 46, color: "#059669" },
        { num: 4, locator: ctrlPage.getByTestId("first-block-slider"), dx: -115, dy: 46, color: "#d97706" },
        { num: 5, locator: ctrlPage.getByRole("button", { name: "Continue" }), dx: 155, dy: -48, color: "#059669" },
      ],
      "02-controller-timer.png",
    );

    // 3. Onboarding Wizard Step 2 (QR + 6-Char Room Code)
    await ctrlPage.getByRole("button", { name: "Continue" }).click();
    await ctrlPage.getByTestId("setup-wizard-step-2").waitFor();
    await ctrlPage.waitForTimeout(200);

    await annotateAndSave(
      ctrlPage,
      [
        { num: 1, locator: ctrlPage.getByTestId("enlarge-qr-button"), dx: -165, dy: 0, color: "#2563eb" },
        { num: 2, locator: ctrlPage.getByTestId("copy-room-code-button"), dx: 115, dy: 0, color: "#059669" },
        { num: 3, locator: ctrlPage.getByTestId("start-monitoring-button"), dx: 120, dy: 46, color: "#7c3aed" },
      ],
      "03-controller-share.png",
    );

    const roomCode = ctrlPage.url().match(/\/s\/([^/?#]+)/)?.[1] ?? "";
    await ctrlPage.getByTestId("start-monitoring-button").click();
    await ctrlPage.getByTestId("dual-queue-summary").waitFor();

    // 4. First-Time Proctor Name Card
    const staffCtx = await browser.newContext({ viewport: { width: 920, height: 640 } });
    const staffPage = await staffCtx.newPage();
    await staffPage.goto(`${BASE_URL}/s/${roomCode}`, { waitUntil: "load" });
    await staffPage.getByTestId("proctor-name-card").waitFor();
    await staffPage.locator("#staff-label-input").fill("Row A");

    await annotateAndSave(
      staffPage,
      [
        { num: 1, locator: staffPage.locator("#staff-label-input"), dx: -175, dy: -42, color: "#2563eb" },
        { num: 2, locator: staffPage.getByRole("button", { name: "Join Room" }), dx: 135, dy: 48, color: "#059669" },
      ],
      "04-staff-join.png",
    );

    await staffPage.getByRole("button", { name: "Join Room" }).click();
    await staffPage.getByTestId("dual-queue-summary").waitFor();

    // 5. Staff Pre-Register & Dual Summary
    await staffPage.locator("#staff-student-number").fill("104");
    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await staffPage.getByText("#104").first().waitFor();
    await staffPage.locator("#staff-student-number").fill("109");
    await staffPage.waitForTimeout(200);

    await annotateAndSave(
      staffPage,
      [
        { num: 1, locator: staffPage.getByTestId("window-status-badge"), dx: 115, dy: -38, color: "#059669" },
        { num: 2, locator: staffPage.locator("#staff-student-number"), dx: -120, dy: 48, color: "#2563eb" },
        { num: 3, locator: staffPage.getByTestId("dual-queue-summary"), dx: -165, dy: 52, color: "#7c3aed" },
      ],
      "05-queue-submit.png",
    );

    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await staffPage.getByText("#109").first().waitFor();
    await staffPage.locator("#staff-student-number").fill("205");
    await staffPage.getByRole("button", { name: "Female", exact: true }).click();
    await staffPage.getByRole("button", { name: "Add Student" }).click();
    await staffPage.getByText("#205").first().waitFor();

    // 6. Live Queue Controls (Go, Back, Edit, Cancel, Reorder)
    await ctrlPage.setViewportSize({ width: 1080, height: 820 });
    await ctrlPage.getByText("#104").first().waitFor();
    await ctrlPage.getByRole("button", { name: "Enter Bathroom #104" }).click();
    await ctrlPage.getByRole("button", { name: "Mark Returned #104" }).waitFor();
    await ctrlPage.waitForTimeout(250);

    await annotateAndSave(
      ctrlPage,
      [
        { num: 1, locator: ctrlPage.getByRole("button", { name: "Enter Bathroom #205" }), dx: -85, dy: 48, color: "#059669" },
        { num: 2, locator: ctrlPage.getByRole("button", { name: "Mark Returned #104" }), dx: -55, dy: -46, color: "#059669" },
        { num: 3, locator: ctrlPage.getByRole("button", { name: "Edit student #109" }), dx: -10, dy: 52, color: "#2563eb" },
        { num: 4, locator: ctrlPage.getByRole("button", { name: "Move Up #109" }), dx: 42, dy: 52, color: "#7c3aed" },
      ],
      "06-controller-queue.png",
    );

    // 7. Mark #104 Returned -> Triggers Next-Up Spotlight + Bell Menu on Staff
    await ctrlPage.getByRole("button", { name: "Mark Returned #104" }).click();
    await staffPage.getByTestId("next-student-alert").waitFor({ timeout: 10000 });
    await staffPage.getByTestId("notification-bell-button").click();
    await staffPage.getByTestId("notification-popover").waitFor();
    await staffPage.waitForTimeout(200);

    await annotateAndSave(
      staffPage,
      [
        { num: 1, locator: staffPage.getByTestId("next-student-alert"), dx: -140, dy: 58, color: "#059669" },
        { num: 2, locator: staffPage.getByTestId("notification-popover"), dx: -165, dy: 0, color: "#2563eb" },
      ],
      "07-alerts-push.png",
    );

    // 8. Undo, Room Rename, Export CSV & Room Controls on Controller
    await ctrlPage.setViewportSize({ width: 1080, height: 920 });
    await ctrlPage.getByTestId("clear-queue-button").click();
    await ctrlPage.getByTestId("confirm-clear-bar").waitFor();
    await ctrlPage.evaluate(() => window.scrollTo(0, 0));
    await ctrlPage.waitForTimeout(200);

    await annotateAndSave(
      ctrlPage,
      [
        { num: 1, locator: ctrlPage.getByTestId("undo-button"), dx: -65, dy: 50, color: "#7c3aed" },
        { num: 2, locator: ctrlPage.getByTestId("edit-room-name-button"), dx: 65, dy: 48, color: "#0284c7" },
        { num: 3, locator: ctrlPage.getByTestId("export-csv-button"), dx: -75, dy: -46, color: "#059669" },
        { num: 4, locator: ctrlPage.getByTestId("confirm-clear-bar"), dx: -120, dy: -48, color: "#dc2626" },
      ],
      "08-reset-sync.png",
    );

    // 9. Returning to Open Rooms & Shared-Device Cleanup on Home
    await ctrlPage.setViewportSize({ width: 1080, height: 760 });
    await ctrlPage.goto(BASE_URL, { waitUntil: "load" });
    await ctrlPage.getByTestId(`open-room-${roomCode}`).waitFor();
    await ctrlPage.waitForTimeout(200);

    await annotateAndSave(
      ctrlPage,
      [
        { num: 1, locator: ctrlPage.getByTestId(`join-room-${roomCode}`), dx: -85, dy: 52, color: "#059669" },
        { num: 2, locator: ctrlPage.getByTestId(`forget-room-${roomCode}`), dx: 48, dy: 52, color: "#dc2626" },
      ],
      "09-resume-session.png",
    );

    await staffCtx.close();
    await homeCtx.close();
    console.log("Successfully generated 9 v0.3.1 guide screenshots in public/guide/");
  } finally {
    if (browser) await browser.close();
    if (serverProc && serverProc.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(serverProc.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        serverProc.kill("SIGTERM");
      }
    }
    if (tempDataDir) {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
