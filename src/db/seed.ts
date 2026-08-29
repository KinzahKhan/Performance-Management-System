 
import { db, sqlite } from "./index";
import {
  employees,
  competencyDefinitions,
  incrementBands,
  bonusBands,
  goalLibrary,
  reviewCycles,
  kpis,
  kpiScores,
  competencyRatings,
  appraisalStages,
  quarterlyScores,
  annualReviews,
  settings,
} from "./schema";
import { hashPassword } from "../lib/password";
import { computeKpiScore, computeCompetencyScore, computeFinalScore } from "../lib/scoring";

async function main() {
  console.log("Seeding database...");

  // Wipe existing data (idempotent local/dev seed)
  for (const tableName of [
    "annual_reviews",
    "quarterly_scores",
    "appraisal_stages",
    "competency_ratings",
    "kpi_scores",
    "kpis",
    "notifications",
    "review_cycles",
    "increment_bands",
    "bonus_bands",
    "goal_library",
    "competency_definitions",
    "settings",
    "audit_logs",
    "employees",
  ]) {
    sqlite.exec(`DELETE FROM ${tableName}`);
  }

  const defaultPassword = await hashPassword("Welcome123!");

  // ---------------------------------------------------------------------
  // Org structure: Founder -> HODs -> Line Managers -> Employees
  // ---------------------------------------------------------------------
  const [founder] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP001",
      name: "Kinzah",
      email: "kinza.khan@numbers.pk",
      passwordHash: defaultPassword,
      title: "PnC Manager",
      department: "Executive",
      role: "FOUNDER",
      joinDate: "2019-01-01",
      mustResetPassword: false,
    })
    .returning();

  const hodDefs = [
    { code: "EMP002", name: "Bilal Ahmed", dept: "Engineering", title: "Head of Engineering" },
    { code: "EMP003", name: "Sana Malik", dept: "Sales & Marketing", title: "Head of Sales & Marketing" },
    { code: "EMP004", name: "Omar Farooq", dept: "Operations", title: "Head of Operations" },
  ];
  const hods: (typeof employees.$inferSelect)[] = [];
  for (const h of hodDefs) {
    const [row] = await db
      .insert(employees)
      .values({
        employeeCode: h.code,
        name: h.name,
        email: `${h.name.toLowerCase().replace(/ /g, ".")}@numbers.pk`,
        passwordHash: defaultPassword,
        title: h.title,
        department: h.dept,
        role: "HOD",
        managerId: founder.id,
        hodId: founder.id,
        joinDate: "2020-01-01",
        mustResetPassword: false,
      })
      .returning();
    hods.push(row);
  }

  const lmDefs = [
    { code: "EMP005", name: "Hassan Raza", dept: "Engineering", title: "Engineering Manager", hod: hods[0] },
    { code: "EMP006", name: "Ayesha Raza", dept: "Engineering", title: "QA Manager", hod: hods[0] },
    { code: "EMP007", name: "Fatima Noor", dept: "Sales & Marketing", title: "Sales Manager", hod: hods[1] },
    { code: "EMP008", name: "Zeeshan Iqbal", dept: "Sales & Marketing", title: "Marketing Manager", hod: hods[1] },
    { code: "EMP009", name: "Usman Tariq", dept: "Operations", title: "Operations Manager", hod: hods[2] },
  ];
  const lms: (typeof employees.$inferSelect)[] = [];
  for (const l of lmDefs) {
    const [row] = await db
      .insert(employees)
      .values({
        employeeCode: l.code,
        name: l.name,
        email: `${l.name.toLowerCase().replace(/ /g, ".")}@numbers.pk`,
        passwordHash: defaultPassword,
        title: l.title,
        department: l.dept,
        role: "LINE_MANAGER",
        managerId: l.hod.id,
        hodId: l.hod.id,
        joinDate: "2021-03-01",
        mustResetPassword: false,
      })
      .returning();
    lms.push(row);
  }

  const staffDefs = [
    { code: "EMP010", name: "Ali Hamza", dept: "Engineering", title: "Software Engineer II", lm: lms[0] },
    { code: "EMP011", name: "Mahnoor Sheikh", dept: "Engineering", title: "Software Engineer I", lm: lms[0] },
    { code: "EMP012", name: "Danish Aziz", dept: "Engineering", title: "QA Engineer", lm: lms[1] },
    { code: "EMP013", name: "Rabia Khalid", dept: "Engineering", title: "QA Engineer", lm: lms[1] },
    { code: "EMP014", name: "Saad Mumtaz", dept: "Sales & Marketing", title: "Sales Executive", lm: lms[2] },
    { code: "EMP015", name: "Hira Yousuf", dept: "Sales & Marketing", title: "Sales Executive", lm: lms[2] },
    { code: "EMP016", name: "Waqas Anjum", dept: "Sales & Marketing", title: "Marketing Executive", lm: lms[3] },
    { code: "EMP017", name: "Nimra Siddiqui", dept: "Operations", title: "Operations Executive", lm: lms[4] },
    { code: "EMP018", name: "Tayyab Ashraf", dept: "Operations", title: "Operations Executive", lm: lms[4] },
  ];
  const staff: (typeof employees.$inferSelect)[] = [];
  for (const s of staffDefs) {
    const [row] = await db
      .insert(employees)
      .values({
        employeeCode: s.code,
        name: s.name,
        email: `${s.name.toLowerCase().replace(/ /g, ".")}@numbers.pk`,
        passwordHash: defaultPassword,
        title: s.title,
        department: s.dept,
        role: "EMPLOYEE",
        managerId: s.lm.id,
        hodId: s.lm.hodId,
        joinDate: "2022-06-15",
        mustResetPassword: false,
      })
      .returning();
    staff.push(row);
  }

  // An HR Admin (helps founder run the control panel day-to-day)
  const [hrAdmin] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP019",
      name: "Mariam Yousuf",
      email: "mariam.yousuf@numbers.pk",
      passwordHash: defaultPassword,
      title: "HR Manager",
      department: "Human Resources",
      role: "HR_ADMIN",
      managerId: founder.id,
      hodId: founder.id,
      joinDate: "2021-01-10",
      mustResetPassword: false,
    })
    .returning();

  // A recently-joined employee, used to demonstrate the eligibility-cutoff
  // feature: they joined after the 2026 Q4 cutoff below, so they'll be
  // excluded from that cycle's goal setting / appraisals / reminders.
  const [newJoiner] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP020",
      name: "Zara Baig",
      email: "zara.baig@numbers.pk",
      passwordHash: defaultPassword,
      title: "Software Engineer I",
      department: "Engineering",
      role: "EMPLOYEE",
      managerId: lms[0].id,
      hodId: lms[0].hodId,
      joinDate: "2026-08-18",
      mustResetPassword: false,
    })
    .returning();

  // Demo: an employee whose line manager and HOD are the SAME person, to
  // exercise the "skip the separate HOD stage" behavior — once the manager
  // assessment is submitted, the HOD stage auto-completes with the same
  // ratings and the quarter is finalized right away.
  const [combinedLmHod] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP021",
      name: "Hamza Sheikh",
      email: "hamza.sheikh@numbers.pk",
      passwordHash: defaultPassword,
      title: "Team Lead — Client Success",
      department: "Operations",
      role: "HOD",
      managerId: founder.id,
      hodId: founder.id,
      joinDate: "2023-02-01",
      mustResetPassword: false,
    })
    .returning();

  const [sadaf] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP022",
      name: "Sadaf Bano",
      email: "sadaf.bano@numbers.pk",
      passwordHash: defaultPassword,
      title: "Client Success Executive",
      department: "Operations",
      role: "EMPLOYEE",
      managerId: combinedLmHod.id,
      hodId: combinedLmHod.id,
      joinDate: "2024-05-01",
      mustResetPassword: false,
    })
    .returning();

  // A dedicated People & Culture user, distinct from the HR Admin above —
  // gets read/comment access to the Founder Summary but cannot set or
  // override the increment/bonus/promotion decision.
  const [pnc] = await db
    .insert(employees)
    .values({
      employeeCode: "EMP023",
      name: "Ayesha Tariq",
      email: "ayesha.tariq@numbers.pk",
      passwordHash: defaultPassword,
      title: "People & Culture Associate",
      department: "Human Resources",
      role: "HR_ADMIN",
      managerId: founder.id,
      hodId: founder.id,
      joinDate: "2024-09-01",
      mustResetPassword: false,
    })
    .returning();

  console.log(`Seeded ${1 + hods.length + lms.length + staff.length + 1 + 1 + 3} employees.`);
  console.log(`  (incl. ${newJoiner.name}, joined ${newJoiner.joinDate} — eligibility demo)`);
  console.log(`  (incl. ${sadaf.name} whose LM & HOD are both ${combinedLmHod.name} — HOD-skip demo)`);
  console.log(`  (incl. ${pnc.name} — People & Culture / HR_ADMIN)`);

  // ---------------------------------------------------------------------
  // Competency definitions (fixed 20% behavioral component)
  // ---------------------------------------------------------------------
  const competencies = [
    "Ownership & Accountability",
    "Collaboration & Teamwork",
    "Communication",
    "Problem Solving & Initiative",
    "Adherence to Company Values",
  ];
  const compRows: (typeof competencyDefinitions.$inferSelect)[] = [];
  for (let i = 0; i < competencies.length; i++) {
    const [row] = await db
      .insert(competencyDefinitions)
      .values({ name: competencies[i], sortOrder: i })
      .returning();
    compRows.push(row);
  }

  // ---------------------------------------------------------------------
  // Increment bands (founder-configurable; sensible defaults)
  // ---------------------------------------------------------------------
  const bandDefs = [
    { label: "Outstanding", min: 90, max: 100, pct: 15 },
    { label: "Exceeds Expectations", min: 80, max: 89.99, pct: 10 },
    { label: "Meets Expectations", min: 65, max: 79.99, pct: 6 },
    { label: "Needs Improvement", min: 50, max: 64.99, pct: 2 },
    { label: "Unsatisfactory", min: 0, max: 49.99, pct: 0 },
  ];
  for (let i = 0; i < bandDefs.length; i++) {
    const b = bandDefs[i];
    await db.insert(incrementBands).values({
      label: b.label,
      minScore: b.min,
      maxScore: b.max,
      incrementPct: b.pct,
      effectiveYear: 2026,
      sortOrder: i,
    });
  }

  // ---------------------------------------------------------------------
  // Bonus bands (founder-configurable; placeholder defaults — the user said
  // these numbers are a rough placeholder and will be tuned later, mirroring
  // the same 0-100 averageScore scale used by increment bands)
  // ---------------------------------------------------------------------
  const bonusBandDefs = [
    { label: "Outstanding", min: 90, max: 100, pct: 200 },
    { label: "Exceeds Expectations", min: 80, max: 89.99, pct: 150 },
    { label: "Meets Expectations", min: 65, max: 79.99, pct: 100 },
    { label: "Needs Improvement", min: 50, max: 64.99, pct: 0 },
    { label: "Unsatisfactory", min: 0, max: 49.99, pct: 0 },
  ];
  for (let i = 0; i < bonusBandDefs.length; i++) {
    const b = bonusBandDefs[i];
    await db.insert(bonusBands).values({
      label: b.label,
      minScore: b.min,
      maxScore: b.max,
      bonusPct: b.pct,
      effectiveYear: 2026,
      sortOrder: i,
    });
  }

  // ---------------------------------------------------------------------
  // Goal library — a starting set of reusable KPI templates so the picker
  // isn't empty on first run. HR/Founder can add, edit, or remove any of
  // these from Control Panel -> Goal Library.
  // ---------------------------------------------------------------------
  const goalLibraryDefs = [
    { title: "Reduce escaped defects by 20%", description: "Cut the number of bugs that reach production this quarter.", weight: 20, dept: "Engineering" },
    { title: "Ship a major feature end-to-end", description: "Own a feature from design through release, including tests.", weight: 20, dept: "Engineering" },
    { title: "Improve test coverage on a core module", description: "Raise automated test coverage on an agreed module.", weight: 15, dept: "Engineering" },
    { title: "Mentor a junior team member", description: "Regular 1:1s and structured feedback for one junior hire.", weight: 10, dept: null },
    { title: "Close X new accounts this quarter", description: "Hit an agreed new-business target.", weight: 20, dept: "Sales & Marketing" },
    { title: "Grow qualified pipeline by 15%", description: "Increase qualified leads handed to sales.", weight: 15, dept: "Sales & Marketing" },
    { title: "Launch a campaign with a measurable CAC target", description: "Plan, run, and report on a marketing campaign.", weight: 15, dept: "Sales & Marketing" },
    { title: "Reduce process turnaround time by 15%", description: "Streamline an existing operational process.", weight: 15, dept: "Operations" },
    { title: "Complete a vendor/cost review", description: "Audit a recurring cost line and propose savings.", weight: 10, dept: "Operations" },
    { title: "Improve a key company process or policy", description: "Identify and fix a cross-team process gap.", weight: 10, dept: null },
    { title: "Complete a professional certification or course", description: "Finish a role-relevant certification this quarter.", weight: 8, dept: null },
  ];
  for (const g of goalLibraryDefs) {
    await db.insert(goalLibrary).values({
      title: g.title,
      description: g.description,
      suggestedWeight: g.weight,
      department: g.dept,
      createdBy: founder.id,
    });
  }

  // ---------------------------------------------------------------------
  // Default settings placeholders (SMTP left blank — configure in Control Panel)
  // ---------------------------------------------------------------------
  await db.insert(settings).values([
    { key: "company_name", value: "Numbers.pk" },
    { key: "smtp_from_name", value: "Numbers.pk Performance System" },
  ]);

  // ---------------------------------------------------------------------
  // Demo history: Ayesha Raza (QA Manager) has 4 finalized 2025 quarters,
  // ready for the Final Review (LM recommendation -> Founder decision) flow.
  // ---------------------------------------------------------------------
  const demoEmp = lms[1]; // Ayesha Raza
  const demoQuarterScores = [72, 78, 81, 85]; // gradual improvement across the year
  let q4ScoreId: number | null = null;
  const scoreIds: number[] = [];

  for (let q = 1; q <= 4; q++) {
    const [cycle] = await db
      .insert(reviewCycles)
      .values({
        year: 2025,
        quarter: q,
        name: `2025 Q${q}`,
        status: "CLOSED",
        goalSettingStart: `2025-${String((q - 1) * 3 + 1).padStart(2, "0")}-01`,
        goalSettingEnd: `2025-${String((q - 1) * 3 + 1).padStart(2, "0")}-10`,
        selfAppraisalStart: `2025-${String(q * 3).padStart(2, "0")}-15`,
        selfAppraisalEnd: `2025-${String(q * 3).padStart(2, "0")}-20`,
        managerAssessmentStart: `2025-${String(q * 3).padStart(2, "0")}-21`,
        managerAssessmentEnd: `2025-${String(q * 3).padStart(2, "0")}-25`,
        hodAssessmentStart: `2025-${String(q * 3).padStart(2, "0")}-26`,
        hodAssessmentEnd: `2025-${String(q * 3).padStart(2, "0")}-28`,
        createdBy: founder.id,
      })
      .returning();

    const targetTotal = demoQuarterScores[q - 1];
    const kpiDefs = [
      { title: "Reduce escaped defects by 20%", weight: 30 },
      { title: "Automate regression suite for core modules", weight: 25 },
      { title: "Mentor 2 junior QA engineers", weight: 25 },
    ];
    const kpiScoreList: { weight: number; finalRating: number }[] = [];
    for (const kd of kpiDefs) {
      const [kpiRow] = await db
        .insert(kpis)
        .values({
          cycleId: cycle.id,
          employeeId: demoEmp.id,
          title: kd.title,
          weight: kd.weight,
          status: "APPROVED",
        })
        .returning();
      const rating = Math.min(100, Math.round(targetTotal + (Math.random() * 10 - 5)));
      await db.insert(kpiScores).values({
        kpiId: kpiRow.id,
        selfRating: rating,
        managerRating: rating,
        hodRating: rating,
        finalRating: rating,
      });
      kpiScoreList.push({ weight: kd.weight, finalRating: rating });
    }

    for (const comp of compRows) {
      await db.insert(competencyRatings).values({
        cycleId: cycle.id,
        employeeId: demoEmp.id,
        competencyId: comp.id,
        managerRating: 4,
        hodRating: 4,
      });
    }

    for (const stage of ["SELF", "MANAGER", "HOD"] as const) {
      await db.insert(appraisalStages).values({
        cycleId: cycle.id,
        employeeId: demoEmp.id,
        stage,
        status: "SUBMITTED",
        submittedAt: `2025-${String(q * 3).padStart(2, "0")}-27`,
        submittedBy: demoEmp.id,
      });
    }

    const kpiScore = computeKpiScore(kpiScoreList, cycle.kpiWeightPool);
    const competencyScore = computeCompetencyScore([4, 4, 4, 4, 4], 20);
    const finalScore = computeFinalScore(kpiScore, competencyScore);

    const [qs] = await db
      .insert(quarterlyScores)
      .values({
        cycleId: cycle.id,
        employeeId: demoEmp.id,
        kpiScore,
        competencyScore,
        finalScore,
        status: "FINALIZED",
        finalizedAt: `2025-${String(q * 3).padStart(2, "0")}-28`,
      })
      .returning();
    scoreIds.push(qs.id);
    if (q === 4) q4ScoreId = qs.id;
  }

  const avg =
    Math.round(
      ((demoQuarterScores.reduce((a, b) => a + b, 0) / 4) * 100)
    ) / 100;

  await db.insert(annualReviews).values({
    year: 2025,
    employeeId: demoEmp.id,
    q1ScoreId: scoreIds[0],
    q2ScoreId: scoreIds[1],
    q3ScoreId: scoreIds[2],
    q4ScoreId: q4ScoreId,
    averageScore: avg,
    systemSuggestedIncrementPct: avg >= 80 ? 10 : avg >= 65 ? 6 : 2,
    status: "PENDING_LM",
  });

  console.log(`Seeded 2025 Q1-Q4 closed cycles + annual review (PENDING_LM) for ${demoEmp.name}, avg=${avg}`);

  // ---------------------------------------------------------------------
  // Active cycle: 2026 Q3 (today's date) in SELF_APPRAISAL stage, with
  // goals already set for a couple of employees so the appraisal screens
  // have something to demo immediately.
  // ---------------------------------------------------------------------
  const [activeCycle] = await db
    .insert(reviewCycles)
    .values({
      year: 2026,
      quarter: 3,
      name: "2026 Q3",
      status: "SELF_APPRAISAL",
      goalSettingStart: "2026-07-01",
      goalSettingEnd: "2026-07-10",
      selfAppraisalStart: "2026-08-15",
      selfAppraisalEnd: "2026-08-25",
      managerAssessmentStart: "2026-08-26",
      managerAssessmentEnd: "2026-09-02",
      hodAssessmentStart: "2026-09-03",
      hodAssessmentEnd: "2026-09-08",
      createdBy: founder.id,
    })
    .returning();

  const demoStaff = staff[0]; // Ali Hamza
  const activeKpis = [
    { title: "Ship v2 API migration", weight: 30 },
    { title: "Reduce P1 bug backlog by 50%", weight: 25 },
    { title: "Onboard new engineer", weight: 25 },
  ];
  for (const kd of activeKpis) {
    await db.insert(kpis).values({
      cycleId: activeCycle.id,
      employeeId: demoStaff.id,
      title: kd.title,
      weight: kd.weight,
      status: "APPROVED",
    });
  }
  await db.insert(appraisalStages).values([
    { cycleId: activeCycle.id, employeeId: demoStaff.id, stage: "SELF", status: "PENDING" },
    { cycleId: activeCycle.id, employeeId: demoStaff.id, stage: "MANAGER", status: "PENDING" },
    { cycleId: activeCycle.id, employeeId: demoStaff.id, stage: "HOD", status: "PENDING" },
  ]);

  // Same setup for Sadaf Bano, to demo the "LM and HOD are the same person ->
  // HOD stage auto-completes" behavior: submit her self-appraisal, then have
  // Hamza Sheikh submit the manager assessment — the HOD stage finalizes
  // automatically, no separate HOD sign-off needed.
  const sadafKpis = [
    { title: "Resolve client escalations within SLA", weight: 40 },
    { title: "Improve client satisfaction score by 10%", weight: 35 },
    { title: "Document client onboarding playbook", weight: 25 },
  ];
  for (const kd of sadafKpis) {
    await db.insert(kpis).values({
      cycleId: activeCycle.id,
      employeeId: sadaf.id,
      title: kd.title,
      weight: kd.weight,
      status: "APPROVED",
    });
  }
  await db.insert(appraisalStages).values([
    { cycleId: activeCycle.id, employeeId: sadaf.id, stage: "SELF", status: "PENDING" },
    { cycleId: activeCycle.id, employeeId: sadaf.id, stage: "MANAGER", status: "PENDING" },
    { cycleId: activeCycle.id, employeeId: sadaf.id, stage: "HOD", status: "PENDING" },
  ]);

  // 2026 Q4 left as DRAFT so the control panel has an "upcoming cycle to configure" demo.
  // Given an eligibility cutoff of 2026-08-15, demonstrating that Zara Baig
  // (joined 2026-08-18) will be excluded from this cycle while everyone else
  // seeded above (joined well before the cutoff) is included.
  await db.insert(reviewCycles).values({
    year: 2026,
    quarter: 4,
    name: "2026 Q4",
    status: "DRAFT",
    eligibilityJoinCutoff: "2026-08-15",
    createdBy: founder.id,
  });

  console.log(
    "Seeded active cycle 2026 Q3 (SELF_APPRAISAL) and draft 2026 Q4 (eligibility cutoff 2026-08-15)."
  );
  console.log("\nAll seeded users share the password: Welcome123!");
  console.log(`Founder login: ${founder.email}`);
  console.log(`HR Admin login: ${hrAdmin.email}`);
  console.log("Done.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
