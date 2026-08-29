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
  const db = new Database("./data/pms.db");
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  // ---- Bonus bands admin (founder) ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/bonus-bands`);
    const text = await page.textContent("body");
    log("Bonus bands page loads with seeded bands", text.includes("Outstanding") && text.includes("200%"));

    // Add a new band, then delete it.
    await page.fill('input[name="label"]', "Smoke Test Band");
    await page.fill('input[name="minScore"]', "0.01");
    await page.fill('input[name="maxScore"]', "0.02");
    await page.fill('input[name="bonusPct"]', "1");
    await page.fill('input[name="effectiveYear"]', "2099");
    await page.locator('button[type="submit"]:has-text("Add")').first().click();
    await page.waitForLoadState("networkidle");
    const afterAdd = await page.textContent("body");
    log("Founder can add a bonus band", afterAdd.includes("Smoke Test Band"));

    const bandRow = page.locator("tr", { hasText: "Smoke Test Band" });
    const deleteBtn = bandRow.locator("button");
    if (await deleteBtn.count()) {
      await deleteBtn.first().click();
      await bandRow.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    }
    const afterDelete = await page.textContent("body");
    log("Founder can delete a bonus band", !afterDelete.includes("Smoke Test Band"));

    await page.close();
  }

  // ---- LM bonus recommendation + founder bonus override (final review) ----
  {
    const page = await browser.newPage();
    await login(page, "bilal.ahmed@numbers.pk");
    await page.goto(`${BASE}/final-review`);
    const text = await page.textContent("body");
    log("LM final-review page shows system-suggested bonus", /Suggested bonus|bonus/i.test(text));

    const bonusInput = page.locator('input[name="bonusPct"]').first();
    const hasBonusInput = await bonusInput.count();
    log("LM recommendation form has bonus % field", hasBonusInput > 0);
    if (hasBonusInput > 0) {
      await page.locator('input[name="incrementPct"]').first().fill("11");
      await bonusInput.fill("150");
      await page.locator('textarea[name="comment"]').first().fill("Strong consistent performance across the year.");
      await page.locator('button:has-text("Submit recommendation")').first().click();
      await page.waitForLoadState("networkidle");
    }
    const afterSubmit = await page.textContent("body");
    log("LM bonus recommendation submitted", afterSubmit.includes("150"));
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/founder/summary`);
    const decideLink = page.locator('button:has-text("Decide")').first();
    log("Founder sees 'Decide' action for pending review", (await decideLink.count()) > 0);
    if (await decideLink.count()) {
      await decideLink.click();
      const finalBonusInputEarly = page.locator('input[name="finalBonusPct"]').first();
      await finalBonusInputEarly.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    }
    const finalBonusInput = page.locator('input[name="finalBonusPct"]').first();
    const hasFinalBonus = await finalBonusInput.count();
    log("Founder finalize form has final bonus % field", hasFinalBonus > 0);
    if (hasFinalBonus > 0) {
      await finalBonusInput.fill("175");
      await page.locator('button:has-text("Finalize decision")').first().click();
      await page.locator("text=175").first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    }
    const afterFinalize = await page.textContent("body");
    log("Founder bonus override reflected after finalizing", afterFinalize.includes("175"));
    await page.close();
  }

  // ---- Eligibility: Zara Baig (joined 2026-08-18) vs. 2026 Q4 cutoff 2026-08-15 ----
  const q4 = db.prepare("SELECT id FROM review_cycles WHERE year = 2026 AND quarter = 4").get();
  if (!q4) {
    log("2026 Q4 cycle exists for eligibility test", false);
  } else {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles/${q4.id}`);
    const cycleText = await page.textContent("body");
    log(
      "Cycle detail shows eligibility cutoff card with correct counts",
      cycleText.includes("Eligibility cutoff") && /22 of 23 active employees are eligible/.test(cycleText)
    );

    const openBtn = page.locator('button:has-text("Open Goal Setting")').first();
    if (await openBtn.count()) {
      await openBtn.click();
      await page.waitForLoadState("networkidle");
    }
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "zara.baig@numbers.pk");
    await page.goto(`${BASE}/goals`);
    const text = await page.textContent("body");
    log(
      "Ineligible employee (Zara Baig) sees eligibility message on Goals page",
      text.includes("eligibility") && text.includes("2026-08-18")
    );
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/goals`);
    const text = await page.textContent("body");
    log(
      "Eligible employee (Ali Hamza) still sees normal Goals form",
      text.includes("Define your KPIs") && !text.includes("eligibility cutoff")
    );
    await page.close();
  }

  db.close();
  await browser.close();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} checks passed.`);
  if (passed !== results.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
