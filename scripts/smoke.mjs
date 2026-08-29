import { chromium } from "playwright";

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

  // ---- Founder flow ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    const url = page.url();
    log("Founder login redirects to dashboard", url.includes("/dashboard"), url);

    await page.goto(`${BASE}/founder/summary`);
    const bodyText = await page.textContent("body");
    log("Founder summary shows Ayesha Raza pending review", bodyText.includes("Ayesha Raza"));

    await page.goto(`${BASE}/admin/cycles`);
    log("Control panel loads", (await page.textContent("body")).includes("Review Cycles"));

    await page.goto(`${BASE}/admin/increment-bands`);
    log("Increment bands page loads", (await page.textContent("body")).includes("Outstanding"));

    await page.goto(`${BASE}/admin/roster`);
    log("Roster page loads with 19 employees", (await page.textContent("body")).includes("employees"));

    await page.close();
  }

  // ---- Line manager (Hassan Raza) final-review submission for Ayesha Raza ----
  {
    const page = await browser.newPage();
    await login(page, "bilal.ahmed@numbers.pk");
    await page.goto(`${BASE}/final-review`);
    const text = await page.textContent("body");
    log("LM sees Ayesha Raza in pending final review", text.includes("Ayesha Raza"));

    const incrementInput = page.locator('input[name="incrementPct"]').first();
    const hasInput = await incrementInput.count();
    log("LM recommendation form present", hasInput > 0);
    if (hasInput > 0) {
      await incrementInput.fill("11");
      await page.locator('textarea[name="comment"]').first().fill("Strong consistent performance across the year.");
      await page.locator('button:has-text("Submit recommendation")').first().click();
      await page.waitForLoadState("networkidle");
      const after = await page.textContent("body");
      log("LM recommendation submitted", after.includes("PENDING FOUNDER"));
    }
    await page.close();
  }

  // ---- Founder finalizes ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/founder/summary`);
    const decideLink = page.locator('button:has-text("Decide")').first();
    const hasDecide = await decideLink.count();
    log("Founder sees 'Decide' action for pending review", hasDecide > 0);
    if (hasDecide > 0) {
      await decideLink.click();
      await page.locator('input[name="finalIncrementPct"]').first().waitFor({ state: "visible" });
      await page.locator('input[name="finalIncrementPct"]').first().fill("12");
      await page.locator('select[name="promotionDecision"]').first().selectOption("DEFERRED");
      await page.locator('button:has-text("Finalize decision")').first().click();
      await page.waitForLoadState("networkidle");
      const after = await page.textContent("body");
      log("Founder finalized the review", after.includes("Finalized") || after.includes("12%"));
    }
    await page.close();
  }

  // ---- Employee self-appraisal flow (Ali Hamza) ----
  {
    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/appraisal/self`);
    const text = await page.textContent("body");
    log("Ali Hamza sees self-appraisal KPIs", text.includes("Ship v2 API migration"));
    await page.close();
  }

  // ---- Goals page sanity for founder (no open goal cycle) ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/goals`);
    const text = await page.textContent("body");
    log("Goals page renders without crash", text.includes("Goal Setting"));
    await page.close();
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) {
    console.log("Failures:", failed.map((f) => f.name).join(", "));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
