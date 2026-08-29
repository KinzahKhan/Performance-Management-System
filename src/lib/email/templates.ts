export type EmailTemplateInput = {
  employeeName: string;
  cycleName?: string;
  deadline?: string;
  daysLeft?: number;
  extra?: Record<string, string | number>;
};

function wrap(title: string, bodyHtml: string) {
  return `
  <div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; color:#1a1a1a;">
    <div style="background:#0f172a; padding:20px 24px; border-radius:8px 8px 0 0;">
      <h2 style="color:#ffffff; margin:0; font-size:18px;">${title}</h2>
    </div>
    <div style="border:1px solid #e2e8f0; border-top:none; padding:24px; border-radius:0 0 8px 8px;">
      ${bodyHtml}
      <p style="margin-top:32px; font-size:12px; color:#64748b;">This is an automated message from the Performance Management System.</p>
    </div>
  </div>`;
}

export const templates = {
  CYCLE_GOAL_SETTING_OPEN: (i: EmailTemplateInput) => ({
    subject: `Goal Setting is now open — ${i.cycleName}`,
    body: wrap(
      "Goal Setting Window Open",
      `<p>Hi ${i.employeeName},</p>
       <p>The goal setting window for <strong>${i.cycleName}</strong> is now open. Please log in and set your KPIs (weights totalling 80) before <strong>${i.deadline}</strong>.</p>`
    ),
  }),
  CYCLE_SELF_APPRAISAL_OPEN: (i: EmailTemplateInput) => ({
    subject: `Self-appraisal is now open — ${i.cycleName}`,
    body: wrap(
      "Self-Appraisal Window Open",
      `<p>Hi ${i.employeeName},</p>
       <p>Please complete your self-appraisal for <strong>${i.cycleName}</strong> before <strong>${i.deadline}</strong>.</p>`
    ),
  }),
  STAGE_READY_MANAGER: (i: EmailTemplateInput) => ({
    subject: `Manager assessment pending — ${i.cycleName}`,
    body: wrap(
      "Manager Assessment Pending",
      `<p>Hi ${i.employeeName},</p>
       <p>A self-appraisal is awaiting your manager assessment for <strong>${i.cycleName}</strong>. Please complete it before <strong>${i.deadline}</strong>.</p>`
    ),
  }),
  STAGE_READY_HOD: (i: EmailTemplateInput) => ({
    subject: `HOD assessment pending — ${i.cycleName}`,
    body: wrap(
      "HOD Assessment Pending",
      `<p>Hi ${i.employeeName},</p>
       <p>A manager assessment is awaiting your HOD sign-off for <strong>${i.cycleName}</strong>. Please complete it before <strong>${i.deadline}</strong>.</p>`
    ),
  }),
  DEADLINE_REMINDER: (i: EmailTemplateInput) => ({
    subject: `Reminder: ${i.daysLeft} day(s) left — ${i.cycleName}`,
    body: wrap(
      "Deadline Reminder",
      `<p>Hi ${i.employeeName},</p>
       <p>You have a pending action for <strong>${i.cycleName}</strong>. The deadline is <strong>${i.deadline}</strong> (${i.daysLeft} day(s) left). Please complete it as soon as possible.</p>`
    ),
  }),
  DEADLINE_OVERDUE: (i: EmailTemplateInput) => ({
    subject: `Overdue action — ${i.cycleName}`,
    body: wrap(
      "Action Overdue",
      `<p>Hi ${i.employeeName},</p>
       <p>Your pending action for <strong>${i.cycleName}</strong> is now <strong>overdue</strong> (deadline was ${i.deadline}). Please complete it immediately.</p>`
    ),
  }),
  QUARTER_FINALIZED: (i: EmailTemplateInput) => ({
    subject: `Your ${i.cycleName} review is complete`,
    body: wrap(
      "Quarterly Review Complete",
      `<p>Hi ${i.employeeName},</p>
       <p>Your performance review for <strong>${i.cycleName}</strong> has been completed by your manager and HOD. Scores are not visible yet — you'll be notified as soon as they're published.</p>`
    ),
  }),
  QUARTER_SCORE_PUBLISHED: (i: EmailTemplateInput) => ({
    subject: `Your ${i.cycleName} score is published`,
    body: wrap(
      "Quarterly Score Published",
      `<p>Hi ${i.employeeName},</p>
       <p>Your performance score for <strong>${i.cycleName}</strong> is now available. Final score: <strong>${i.extra?.finalScore}/100</strong>. Log in to view the details.</p>`
    ),
  }),
  FINAL_REVIEW_READY_LM: (i: EmailTemplateInput) => ({
    subject: `Final annual review ready for your recommendation — ${i.employeeName}`,
    body: wrap(
      "Final Review: Increment/Bonus/Promotion Recommendation Needed",
      `<p>Hi,</p>
       <p><strong>${i.employeeName}</strong> has completed all 4 quarterly reviews for ${i.extra?.year}. Their average score is <strong>${i.extra?.averageScore}/100</strong>. Please submit your increment %, bonus %, and promotion recommendation.</p>`
    ),
  }),
  FINAL_REVIEW_READY_FOUNDER: (i: EmailTemplateInput) => ({
    subject: `Final review awaiting your decision — ${i.employeeName}`,
    body: wrap(
      "Final Review: Founder Decision Needed",
      `<p>Hi,</p>
       <p><strong>${i.employeeName}</strong>'s annual review is ready for final sign-off.</p>
       <p>System-suggested increment: <strong>${i.extra?.suggested}%</strong> · Line manager recommended: <strong>${i.extra?.lmRecommended}%</strong><br/>
       System-suggested bonus: <strong>${i.extra?.suggestedBonus}%</strong> · Line manager recommended: <strong>${i.extra?.lmRecommendedBonus}%</strong></p>`
    ),
  }),
  FINAL_DECISION_NOTICE: (i: EmailTemplateInput) => ({
    subject: `Your annual review outcome — ${i.extra?.year}`,
    body: wrap(
      "Annual Review Outcome",
      `<p>Hi ${i.employeeName},</p>
       <p>Your annual performance review for ${i.extra?.year} has been finalized.</p>
       <p>Increment: <strong>${i.extra?.finalIncrementPct}%</strong><br/>
       Bonus: <strong>${i.extra?.finalBonusPct}%</strong><br/>
       Promotion decision: <strong>${i.extra?.promotionDecision}</strong></p>`
    ),
  }),
};

export type TemplateKey = keyof typeof templates;
