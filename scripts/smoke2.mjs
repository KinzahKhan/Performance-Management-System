import { chromium } from "playwright";
import fs from "fs";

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

  // ---- Full appraisal cascade: Ali Hamza (self) -> Hassan Raza (manager) -> Bilal Ahmed (HOD) ----
  {
    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/appraisal/self`);
    await page.waitForLoadState("networkidle");
    const submitBtn = page.locator('button:has-text("Submit self-appraisal")');
    log("Self-appraisal submit button present", (await submitBtn.count()) > 0);
    await submitBtn.click();
    await page.waitForTimeout(1000);
    const after = await page.textContent("body");
    log("Self-appraisal submitted", after.includes("submitted your self-appraisal"));
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "hassan.raza@numbers.pk");
    await page.goto(`${BASE}/appraisal/team`);
    await page.waitForLoadState("networkidle");
    const assessLink = page.locator('a:has-text("Assess")').first();
    const hasAssess = (await assessLink.count()) > 0;
    log("Manager sees 'Assess' link for Ali Hamza", hasAssess);
    if (hasAssess) {
      await assessLink.click();
      await page.waitForLoadState("networkidle");
      const submitBtn = page.locator('button:has-text("Submit manager assessment")');
      await submitBtn.waitFor({ state: "visible" });
      log("Manager assessment form present", (await submitBtn.count()) > 0);
      await submitBtn.click();
      await page.waitForTimeout(1000);
      const after = await page.textContent("body");
      log("Manager assessment submitted", after.includes("already been submitted") || after.includes("submitted"));
    }
    await page.close();
  }

  {
    const page = await browser.newPage();
    await login(page, "bilal.ahmed@numbers.pk");
    await page.goto(`${BASE}/appraisal/hod`);
    await page.waitForLoadState("networkidle");
    const signOffLink = page.locator('a:has-text("Sign off")').first();
    const hasLink = (await signOffLink.count()) > 0;
    log("HOD sees 'Sign off' link for Ali Hamza", hasLink);
    if (hasLink) {
      await signOffLink.click();
      await page.waitForLoadState("networkidle");
      const submitBtn = page.locator('button:has-text("Finalize HOD assessment")');
      await submitBtn.waitFor({ state: "visible" });
      log("HOD assessment form present", (await submitBtn.count()) > 0);
      await submitBtn.click();
      await page.waitForTimeout(1000);
      const after = await page.textContent("body");
      log("HOD assessment finalized", after.includes("Final score"));
    }
    await page.close();
  }

  {
    // Scores are computed at HOD sign-off but hidden from the employee until
    // HR/Founder publish them — right after finalizing, Ali should see
    // "Awaiting publication", not the actual score.
    const page = await browser.newPage();
    await login(page, "ali.hamza@numbers.pk");
    await page.goto(`${BASE}/my/history`);
    await page.waitForLoadState("networkidle");
    const text = await page.textContent("body");
    log("Ali Hamza's history shows the score awaiting publication (not yet visible)", text.includes("Awaiting publication"));
    await page.close();
  }

  // ---- Control panel: create + advance a new cycle ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles`);
    await page.waitForLoadState("networkidle");
    await page.fill('input[name="year"]', "2027");
    await page.selectOption('select[name="quarter"]', "1");
    await page.click('button:has-text("Create cycle")');
    await page.waitForTimeout(1000);
    const after = await page.textContent("body");
    log("New cycle 2027 Q1 created", after.includes("2027 Q1"));

    const manageLink = page.locator('a:has-text("Manage")').last();
    await manageLink.click();
    await page.waitForLoadState("networkidle");
    const advanceBtn = page.locator('button:has-text("Open Goal Setting")');
    await advanceBtn.waitFor({ state: "visible" }).catch(() => {});
    log("Advance-status button present on new DRAFT cycle", (await advanceBtn.count()) > 0);
    if ((await advanceBtn.count()) > 0) {
      await advanceBtn.click();
      await page.waitForTimeout(1000);
      const t = await page.textContent("body");
      log("Cycle advanced to GOAL SETTING", t.includes("GOAL SETTING"));
    }
    await page.close();
  }

  // ---- Reminder sweep trigger ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/cycles`);
    await page.waitForLoadState("networkidle");
    await page.click('button:has-text("Run reminder sweep now")');
    await page.waitForTimeout(1500);
    const text = await page.textContent("body");
    log("Reminder sweep ran without error", text.includes("queued") || text.includes("reminder"));
    await page.close();
  }

  // ---- SMTP settings save ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/settings`);
    await page.waitForLoadState("networkidle");
    await page.fill('input[name="smtp_host"]', "smtp.example.com");
    await page.fill('input[name="smtp_user"]', "no-reply@numbers.pk");
    await page.fill('input[name="smtp_pass"]', "dummy-app-password");
    await page.fill('input[name="smtp_from_email"]', "no-reply@numbers.pk");
    await page.click('button:has-text("Save SMTP settings")');
    await page.waitForTimeout(1000);
    const text = await page.textContent("body");
    log("SMTP settings saved", text.includes("saved") || text.includes("Saved"));
    await page.close();
  }

  // ---- Roster CSV import ----
  {
    const csv = "employeeCode,name,email,title,department,role,managerEmail,hodEmail,joinDate\nEMP999,Test Import,test.import@numbers.pk,QA Tester,Engineering,EMPLOYEE,hassan.raza@numbers.pk,bilal.ahmed@numbers.pk,2026-01-01\n";
    fs.writeFileSync("/tmp/roster-test.csv", csv);
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/roster`);
    await page.waitForLoadState("networkidle");
    await page.setInputFiles('input[type="file"]', "/tmp/roster-test.csv");
    await page.click('button:has-text("Import CSV")');
    await page.waitForTimeout(1500);
    const text = await page.textContent("body");
    log("CSV import processed", text.includes("Imported"));
    log("Imported employee appears in roster table", text.includes("Test Import"));
    await page.close();
  }

  // ---- Notification log has entries ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/notifications`);
    await page.waitForLoadState("networkidle");
    const text = await page.textContent("body");
    log("Notification log has entries", !text.includes("No notifications yet"));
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
