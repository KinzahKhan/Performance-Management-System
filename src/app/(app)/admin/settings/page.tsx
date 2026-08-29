import { db } from "@/db";
import { settings, competencyDefinitions } from "@/db/schema";
import SmtpForm from "./smtp-form";
import CompetencyForm from "./competency-form";
import CompetencyToggle from "./competency-toggle";

export default async function SettingsPage() {
  const settingRows = await db.select().from(settings);
  const settingsMap = Object.fromEntries(settingRows.map((s) => [s.key, s.value]));
  const competencies = await db.select().from(competencyDefinitions);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <div className="card max-w-xl">
        <p className="font-medium mb-1">Email (SMTP)</p>
        <p className="text-xs text-slate-500 mb-3">
          Powers all automated cycle notifications and reminders. Works with any SMTP
          provider (Google Workspace, Microsoft 365, SendGrid, Amazon SES, etc.).
        </p>
        <SmtpForm settings={settingsMap} />
      </div>

      <div className="card max-w-xl">
        <p className="font-medium mb-1">Competency Framework (20% of quarterly score)</p>
        <p className="text-xs text-slate-500 mb-3">
          These are rated 0-5 by managers and HODs each quarter alongside KPI achievement.
        </p>
        <ul className="divide-y divide-slate-100 mb-4">
          {competencies.map((c) => (
            <li key={c.id} className="py-2 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`badge ${c.active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                  {c.active ? "Active" : "Inactive"}
                </span>
                <CompetencyToggle id={c.id} />
              </div>
            </li>
          ))}
        </ul>
        <CompetencyForm />
      </div>
    </div>
  );
}
