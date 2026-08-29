import { chromium } from "playwright";
import Database from "better-sqlite3";

const BASE = "http://localhost:3100";
const results = [];

function log(name, ok, extra = "") {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
}

async function login(page, email, password = "Welcome123!") {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForLoadState("networkidle");
}

async function main() {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  // ---- Nav dropdown opens and closes on outside click ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/dashboard`);
    const myWorkBtn = page.locator('button:has-text("My Work")').first();
    await myWorkBtn.click();
    const goalsLink = page.locator('a:has-text("Goals")').first();
    await goalsLink.waitFor({ state: "visible", timeout: 3000 });
    log("My Work dropdown opens", await goalsLink.isVisible());

    // click far outside the menu
    await page.mouse.click(700, 500);
    await goalsLink.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
    log("My Work dropdown closes on outside click", !(await goalsLink.isVisible().catch(() => false)));
    await page.close();
  }

  // ---- Dashboard shows updated title + renders chart area without crash ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/dashboard`);
    const text = await page.textContent("body");
    log("Dashboard shows founder's updated title (PnC Manager)", text.includes("PnC Manager"));
    log("Dashboard renders quarterly score trend card", text.includes("My quarterly score trend"));
    await page.close();
  }

  // ---- Goal library: admin page + picker on Goals page ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/goal-library`);
    const text = await page.textContent("body");
    log("Goal Library admin page shows seeded goals", text.includes("Reduce escaped defects by 20%"));
    await page.close();
  }

  // ---- Open goal setting on the 2027 Q1 draft cycle (created by smoke2) then verify picker ----
  const cycleCheck = await (async () => {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles`);
    const row = page.locator("tr", { hasText: "2026 Q4" });
    const hasQ4 = (await row.count()) > 0;
    await page.close();
    return hasQ4;
  })();
  log("2026 Q4 cycle exists in Cycles list", cycleCheck);

  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles`);
    await page.locator("tr", { hasText: "2026 Q4" }).locator('a:has-text("Manage")').click();
    await page.waitForLoadState("networkidle");
    const openBtn = page.locator('button:has-text("Open Goal Setting")').first();
    if (await openBtn.count()) {
      await openBtn.click();
      await page.waitForLoadState("networkidle");
    }
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/goals`);
    const libraryToggle = page.locator('button:has-text("Goal library")').first();
    log("Goals page shows the goal library toggle", (await libraryToggle.count()) > 0);
    if (await libraryToggle.count()) {
      await libraryToggle.click();
      const useBtn = page.locator('button:has-text("Use this")').first();
      await useBtn.waitFor({ state: "visible", timeout: 3000 }).catch(() => {});
      log("Goal library shows pickable items", (await useBtn.count()) > 0);
      if (await useBtn.count()) {
        await useBtn.click();
        const titleInput = page.locator('input[name="title"]').first();
        const val = await titleInput.inputValue();
        log("Picking a library goal pre-fills the title field", val.length > 0);
      }
    }
    await page.close();
  }

  // ---- Deadline enforcement: force 2026 Q4's goal-setting end date into the
  // past, then confirm a non-founder employee gets blocked from adding a KPI. ----
  {
    const db = new Database("./data/pms.db");
    const q4 = db.prepare("SELECT id FROM review_cycles WHERE year = 2026 AND quarter = 4").get();
    db.prepare("UPDATE review_cycles SET goal_setting_end = '2020-01-01' WHERE id = ?").run(q4.id);
    db.close();

    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/goals`);
    const text = await page.textContent("body");
    log("Goals page shows closed-deadline banner once past the end date", text.includes("deadline has passed"));
    await page.close();
  }

  await browser.close();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} checks passed.`);
  if (passed !== results.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
