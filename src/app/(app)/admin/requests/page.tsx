import { db } from "@/db";
import { employees, kpis, kpiScores, appraisalStages, quarterlyScores } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getAllCycles } from "@/lib/queries";
import { requirePermission, hasPermission } from "@/lib/permissions";
import type { Step, StepState } from "@/components/request-status-path";
import { AdminRequestRow, type AdminMemberTrail } from "@/components/admin-request-row";
import CyclePicker from "./cycle-picker";
import BulkUploadForm from "./bulk-upload-form";

const STAGE_ORDER = ["GOAL_SETTING", "SELF_APPRAISAL", "MANAGER_ASSESSMENT", "HOD_ASSESSMENT", "COMPLETED"];

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ cycle?: string }>;
}) {
  const session = await requirePermission("view_employee_requests");
  const [canBulkUpload, canOverrideGoals, canOverrideEvaluations] = await Promise.all([
    hasPermission(session.role, "bulk_upload_goals"),
    hasPermission(session.role, "override_goals"),
    hasPermission(session.role, "override_evaluations"),
  ]);
  const allCycles = await getAllCycles();
  const nonDraft = allCycles.filter((c) => c.status !== "DRAFT");
  const { cycle: cycleParam } = await searchParams;
  const currentCycle = [...allCycles].reverse().find((c) => c.status !== "DRAFT" && c.status !== "CLOSED");
  const selectedCycleId = cycleParam ? Number(cycleParam) : currentCycle?.id;
  const cycle = selectedCycleId ? allCycles.find((c) => c.id === selectedCycleId) ?? null : null;
  const openGoalCycle = allCycles.find((c) => c.status === "GOAL_SETTING") ?? null;

  let members: AdminMemberTrail[] = [];
  if (cycle) {
    const allEmployees = (await db.select().from(employees).where(eq(employees.active, true))).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const empIds = allEmployees.map((e) => e.id);
    const [cycleKpis, cycleStages, cycleScores] = await Promise.all([
      empIds.length ? db.select().from(kpis).where(and(eq(kpis.cycleId, cycle.id), inArray(kpis.employeeId, empIds))) : [],
      db.select().from(appraisalStages).where(eq(appraisalStages.cycleId, cycle.id)),
      empIds.length
        ? db.select().from(quarterlyScores).where(and(eq(quarterlyScores.cycleId, cycle.id), inArray(quarterlyScores.employeeId, empIds)))
        : [],
    ]);
    const kpiIds = cycleKpis.map((k) => k.id);
    const cycleKpiScores = kpiIds.length ? await db.select().from(kpiScores).where(inArray(kpiScores.kpiId, kpiIds)) : [];
    const scoresByKpi = new Map(cycleKpiScores.map((s) => [s.kpiId, s]));
    const cycleStageIndex = Math.max(0, STAGE_ORDER.indexOf(cycle.status));

    const CURRENT_LABEL: Record<StepState, string> = {
      done: "Done",
      current: "In progress",
      attention: "Overdue",
      upcoming: "Not started",
    };

    members = allEmployees
      .map((emp): AdminMemberTrail => {
        const memberKpis = cycleKpis.filter((k) => k.employeeId === emp.id);
        const selfStage = cycleStages.find((s) => s.employeeId === emp.id && s.stage === "SELF");
        const mgrStage = cycleStages.find((s) => s.employeeId === emp.id && s.stage === "MANAGER");
        const hodStage = cycleStages.find((s) => s.employeeId === emp.id && s.stage === "HOD");
        const score = cycleScores.find((s) => s.employeeId === emp.id) ?? null;

        const goalsNeedRevision = memberKpis.some((k) => k.status === "REJECTED" || k.status === "REVERTED");
        const goalsSubmitted = memberKpis.length > 0 && memberKpis.some((k) => k.status !== "DRAFT");
        const goalsApproved = memberKpis.length > 0 && memberKpis.every((k) => k.status === "APPROVED");
        const selfDone = selfStage?.status === "SUBMITTED";
        const managerDone = mgrStage?.status === "SUBMITTED";
        const hodDone = hodStage?.status === "SUBMITTED";
        const finalized = score?.status === "FINALIZED";
        const doneFlags = [goalsSubmitted, selfDone, managerDone, hodDone, finalized];

        function stateFor(i: number): StepState {
          if (doneFlags[i]) return "done";
          if (i < cycleStageIndex) return "attention";
          if (i === cycleStageIndex) return "current";
          return "upcoming";
        }

        const steps: Step[] = [
          { key: "goals", label: "Goals", state: goalsNeedRevision ? "attention" : goalsApproved ? "done" : stateFor(0) },
          { key: "self", label: "Self-Appraisal", state: stateFor(1) },
          { key: "manager", label: "Manager Review", state: stateFor(2) },
          { key: "hod", label: "HOD Review", state: stateFor(3) },
          { key: "final", label: "Finalized", state: stateFor(4) },
        ];
        const activeStep =
          steps.find((s) => s.state === "current") ??
          steps.find((s) => s.state === "attention") ??
          [...steps].reverse().find((s) => s.state === "done");
        const currentLabel = activeStep ? `${activeStep.label} — ${CURRENT_LABEL[activeStep.state]}` : "Not started";
        const urgent = steps.some((s) => s.state === "attention");

        return {
          id: emp.id,
          name: emp.name,
          title: emp.title,
          avatarUrl: emp.avatarUrl,
          steps,
          currentLabel,
          urgent,
          goals: memberKpis.map((k) => {
            const ks = scoresByKpi.get(k.id);
            return {
              id: k.id,
              title: k.title,
              description: k.description,
              weight: k.weight,
              status: k.status,
              lifecycleStatus: (k.lifecycleStatus as "ONGOING" | "COMPLETED") ?? "ONGOING",
              lmComment: k.lmComment,
              startDate: k.startDate,
              targetDate: k.targetDate,
              self: ks && (ks.selfRating != null || ks.selfComment) ? { rating: ks.selfRating, comment: ks.selfComment } : null,
              manager: ks && (ks.managerRating != null || ks.managerComment) ? { rating: ks.managerRating, comment: ks.managerComment } : null,
              hod: ks && (ks.hodRating != null || ks.hodComment) ? { rating: ks.hodRating, comment: ks.hodComment } : null,
            };
          }),
          stages: {
            self: selfStage?.status ?? null,
            manager: mgrStage?.status ?? null,
            hod: hodStage?.status ?? null,
          },
          overallRemarks: {
            self: selfStage?.overallComment ?? null,
            manager: mgrStage?.overallComment ?? null,
            hod: hodStage?.overallComment ?? null,
          },
          score: score
            ? {
                kpiScore: score.kpiScore,
                competencyScore: score.competencyScore,
                finalScore: score.finalScore,
                status: score.status,
                published: score.published,
              }
            : null,
        };
      })
      .sort((a, b) => {
        const rank = (m: AdminMemberTrail) => (m.urgent ? 0 : m.steps.some((s) => s.state === "current") ? 1 : 2);
        return rank(a) - rank(b) || a.name.localeCompare(b.name);
      });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Employee Requests</h1>
          <p className="text-slate-500 text-sm mt-1">
            Where every request stands, right down to the goals, comments, and ratings — with full override
            control: rewrite or delete a goal, bulk upload goals, fill in or skip a stage on someone&apos;s
            behalf, revert or reject at any point, or wipe and reinitiate a goal set or evaluation entirely.
          </p>
        </div>
        {nonDraft.length > 0 && <CyclePicker cycles={nonDraft.map((c) => ({ id: c.id, name: c.name }))} selectedId={cycle?.id ?? null} />}
      </div>

      {canBulkUpload && (
        <div className="card">
          <p className="font-medium mb-1">Bulk upload goals</p>
          {openGoalCycle ? (
            <>
              <p className="text-xs text-slate-500 mb-3">
                Targets {openGoalCycle.name} (currently the only cycle in Goal Setting). Columns: employeeEmail,
                title, description, category, weight, startDate, targetDate.
              </p>
              <BulkUploadForm cycleId={openGoalCycle.id} />
            </>
          ) : (
            <p className="text-xs text-slate-500">No cycle is in Goal Setting right now — open one from Cycles first.</p>
          )}
        </div>
      )}

      <div className="card">
        {!cycle ? (
          <p className="text-sm text-slate-500">No cycles yet.</p>
        ) : members.length === 0 ? (
          <p className="text-sm text-slate-500">No active employees found.</p>
        ) : (
          <div className="space-y-2" style={{ maxHeight: 720, overflowY: "auto" }}>
            {members.map((m) => (
              <AdminRequestRow
                key={m.id}
                member={m}
                cycleId={cycle.id}
                canOverrideGoals={canOverrideGoals}
                canOverrideEvaluations={canOverrideEvaluations}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
