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

  // ---- HOD-skip: Sadaf's LM and HOD are both Hamza Sheikh ----
  {
    const page = await browser.newPage();
    await login(page, "sadaf.bano@numbers.pk");
    await page.goto(`${BASE}/appraisal/self`);
    await page.waitForLoadState("networkidle");
    const submitBtn = page.locator('button:has-text("Submit self-appraisal")');
    log("Sadaf sees self-appraisal submit button", (await submitBtn.count()) > 0);
    if (await submitBtn.count()) {
      await submitBtn.click();
      await page.waitForTimeout(1000);
    }
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "hamza.sheikh@numbers.pk");
    await page.goto(`${BASE}/appraisal/team`);
    await page.waitForLoadState("networkidle");
    const assessLink = page.locator('a:has-text("Assess")').first();
    const hasAssess = (await assessLink.count()) > 0;
    log("Hamza (LM=HOD) sees 'Assess' link for Sadaf", hasAssess);
    if (hasAssess) {
      await assessLink.click();
      await page.waitForLoadState("networkidle");
      const submitBtn = page.locator('button:has-text("Submit manager assessment")');
      await submitBtn.waitFor({ state: "visible" });
      await submitBtn.click();
      await page.waitForTimeout(1000);
      const after = await page.textContent("body");
      log(
        "Manager assessment submission auto-completes HOD stage",
        after.includes("auto-completed") || after.includes("Final score")
      );
    }

    // Hamza's HOD queue should show Sadaf's HOD stage as already SUBMITTED
    // (auto-completed), not a pending "Sign off" action.
    await page.goto(`${BASE}/appraisal/hod`);
    await page.waitForLoadState("networkidle");
    const sadafRow = page.locator("tr", { hasText: "Sadaf Bano" });
    const rowText = await sadafRow.textContent().catch(() => "");
    log(
      "Sadaf's HOD stage shows SUBMITTED (no phantom pending sign-off) for Hamza",
      rowText.includes("SUBMITTED") && !rowText.includes("Sign off")
    );
    await page.close();
  }

  {
    // Sadaf's quarter was finalized without a separate HOD action, but scores
    // stay hidden from her until published.
    const page = await browser.newPage();
    await login(page, "sadaf.bano@numbers.pk");
    await page.goto(`${BASE}/my/history`);
    await page.waitForLoadState("networkidle");
    const text = await page.textContent("body");
    log("Sadaf's history shows the score awaiting publication (not yet visible)", text.includes("Awaiting publication"));
    await page.close();
  }

  {
    // Founder publishes the cycle's scores, then Sadaf should see her actual score.
    const db = new Database("./data/pms.db");
    const q3 = db.prepare("SELECT id FROM review_cycles WHERE year = 2026 AND quarter = 3").get();
    db.close();

    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles/${q3.id}`);
    await page.waitForLoadState("networkidle");
    const publishBtn = page.locator('button:has-text("Publish")').first();
    const hasPublish = (await publishBtn.count()) > 0;
    log("Cycle detail shows a Publish button for unpublished scores", hasPublish);
    if (hasPublish) {
      await publishBtn.click();
      await page.waitForTimeout(1000);
    }
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "sadaf.bano@numbers.pk");
    await page.goto(`${BASE}/my/history`);
    await page.waitForLoadState("networkidle");
    const text = await page.textContent("body");
    log("Sadaf sees her FINALIZED score after publishing", text.includes("FINALIZED") && !text.includes("Awaiting publication"));
    await page.close();
  }

  // ---- PnC comment on Founder Summary ----
  let reviewMoved = false;
  {
    // Move the seeded Ayesha Raza annual review from PENDING_LM to PENDING_FOUNDER
    // by having her manager (Bilal Ahmed) submit an LM recommendation.
    const page = await browser.newPage();
    await login(page, "bilal.ahmed@numbers.pk");
    await page.goto(`${BASE}/final-review`);
    await page.waitForLoadState("networkidle");
    const incInput = page.locator('input[name="incrementPct"]').first();
    if (await incInput.count()) {
      await incInput.fill("8");
      await page.click('button:has-text("Submit recommendation")');
      await page.waitForTimeout(1000);
      reviewMoved = true;
    }
    log("LM recommendation submitted for Ayesha Raza's annual review", reviewMoved);
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "ayesha.tariq@numbers.pk");
    await page.goto(`${BASE}/founder/summary`);
    const status = new URL(page.url());
    log("PnC (HR_ADMIN) can access Founder Summary", status.pathname === "/founder/summary");

    const text = await page.textContent("body");
    const reviewRow = page.locator("tr", { hasText: "Ayesha Raza" });
    const decideBtn = reviewRow.locator('button:has-text("Review")').first();
    if ((await decideBtn.count()) === 0) {
      log("Founder Summary shows a row for Ayesha Raza", false);
    } else {
      log("Founder Summary shows a row for Ayesha Raza", true);
      await decideBtn.click();
      const commentBox = page.locator('textarea[name="pncComment"]').first();
      await commentBox.waitFor({ state: "visible", timeout: 3000 });
      await commentBox.fill("Flagging strong Q4 performance — supports the LM's recommendation.");
      await page.click('button:has-text("Save comment")');
      await page.waitForTimeout(1000);
      const after = await page.textContent("body");
      log("PnC comment saved", after.includes("Comment saved"));

      const finalIncrementInput = page.locator('input[name="finalIncrementPct"]').first();
      const isDisabled = await finalIncrementInput.isDisabled().catch(() => null);
      log("PnC cannot edit the final increment field (founder-exclusive)", isDisabled === true);
    }
    await page.close();
  }

  {
    // Founder should see the PnC comment too, and can still finalize.
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/founder/summary`);
    const reviewRow = page.locator("tr", { hasText: "Ayesha Raza" });
    const decideBtn = reviewRow.locator('button:has-text("Decide")').first();
    if (await decideBtn.count()) {
      await decideBtn.click();
      const text = await page.textContent("body");
      log("Founder sees PnC's comment on the row", text.includes("Flagging strong Q4 performance"));
      const finalIncrementInput = page.locator('input[name="finalIncrementPct"]').first();
      const isDisabled = await finalIncrementInput.isDisabled().catch(() => null);
      log("Founder's final increment field stays editable", isDisabled === false);
    } else {
      log("Founder sees PnC's comment on the row", false);
      log("Founder's final increment field stays editable", false);
    }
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
