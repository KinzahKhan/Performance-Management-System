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

  // ---- Roster shows email column ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/roster`);
    const text = await page.textContent("body");
    log("Roster table shows employee emails", text.includes("kinza.khan@numbers.pk") && text.includes("bilal.ahmed@numbers.pk"));
    await page.close();
  }

  // ---- Increment bands inline edit ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/increment-bands`);

    const row = page.locator("tr", { hasText: "Outstanding" }).first();
    const editBtn = row.locator('button:has-text("Edit")');
    log("Increment band row has an Edit button", (await editBtn.count()) > 0);
    await editBtn.click();

    const incrementInput = page.locator('input[type="number"]').nth(2); // label(text) skipped; min,max,increment,year in edit row
    // Find the increment % input specifically within the editing row (bg-slate-50)
    const editingRow = page.locator("tr.bg-slate-50");
    const pctInput = editingRow.locator("td").nth(2).locator("input");
    await pctInput.fill("22");
    await editingRow.locator('button:has-text("Save")').click();
    await page.locator('td:has-text("22%")').first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    const afterSave = await page.textContent("body");
    log("Increment band edit persisted (22%)", afterSave.includes("22%"));

    // revert back to 15% for cleanliness
    const row2 = page.locator("tr", { hasText: "Outstanding" }).first();
    await row2.locator('button:has-text("Edit")').click();
    const editingRow2 = page.locator("tr.bg-slate-50");
    await editingRow2.locator("td").nth(2).locator("input").fill("15");
    await editingRow2.locator('button:has-text("Save")').click();
    await page.locator('td:has-text("15%")').first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});

    await page.close();
  }

  // ---- Bonus bands inline edit ----
  {
    const page = await browser.newPage();
    await login(page, "kinza.khan@numbers.pk");
    await page.goto(`${BASE}/admin/bonus-bands`);

    const row = page.locator("tr", { hasText: "Outstanding" }).first();
    const editBtn = row.locator('button:has-text("Edit")');
    log("Bonus band row has an Edit button", (await editBtn.count()) > 0);
    await editBtn.click();

    const editingRow = page.locator("tr.bg-slate-50");
    await editingRow.locator("td").nth(2).locator("input").fill("250");
    await editingRow.locator('button:has-text("Save")').click();
    await page.locator('td:has-text("250%")').first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    const afterSave = await page.textContent("body");
    log("Bonus band edit persisted (250%)", afterSave.includes("250%"));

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
