type StepState = "done" | "current" | "attention" | "upcoming";

type Step = {
  key: string;
  label: string;
  sub?: string;
  state: StepState;
};

const DOT_COLOR: Record<StepState, { bg: string; fg: string; ring?: string }> = {
  done: { bg: "#0138f0", fg: "#ffffff" },
  current: { bg: "#0138f0", fg: "#ffffff", ring: "rgba(1,56,240,.15)" },
  attention: { bg: "#f59e0b", fg: "#ffffff", ring: "rgba(245,158,11,.15)" },
  upcoming: { bg: "#f1f5f9", fg: "#94a3b8" },
};

const LABEL_COLOR: Record<StepState, string> = {
  done: "#0a0a0f",
  current: "#0a0a0f",
  attention: "#b45309",
  upcoming: "#94a3b8",
};

const LINE_COLOR: Record<StepState, string> = {
  done: "#0138f0",
  current: "#e2e8f0",
  attention: "#e2e8f0",
  upcoming: "#e2e8f0",
};

/**
 * A "where is my request" progress path for the employee's own current-cycle
 * submission — goal setting through self/manager/HOD review to finalization.
 * Each step shows who it's currently sitting with. Laid out on a CSS grid
 * (fixed equal columns, wraps on narrow screens) and styled entirely with
 * inline styles rather than Tailwind's arbitrary-value classes, so it can't
 * silently lose its colors to a stale or partial CSS build.
 */
export function RequestStatusPath({ cycleName, steps }: { cycleName: string; steps: Step[] }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-5">
        <div>
          <p className="font-semibold text-base">My Requests</p>
          <p className="text-xs text-slate-500 mt-0.5">Where your request stands this cycle</p>
        </div>
        <span className="text-xs text-slate-500 shrink-0 ml-3">{cycleName}</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${steps.length}, minmax(84px, 1fr))`,
          gap: "4px",
        }}
      >
        {steps.map((step, i) => {
          const dot = DOT_COLOR[step.state] ?? DOT_COLOR.upcoming;
          return (
            <div key={step.key} style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", width: "100%" }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 600,
                    flexShrink: 0,
                    background: dot.bg,
                    color: dot.fg,
                    boxShadow: dot.ring ? `0 0 0 4px ${dot.ring}` : undefined,
                    border: step.state === "upcoming" ? "1px solid #e2e8f0" : undefined,
                  }}
                >
                  {step.state === "done" ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path
                        d="M2.5 7.5L5.5 10.5L11.5 3.5"
                        stroke={dot.fg}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </div>
                {i < steps.length - 1 && (
                  <div style={{ flex: 1, height: 2, marginLeft: 4, background: LINE_COLOR[step.state] ?? "#e2e8f0" }} />
                )}
              </div>
              <p
                style={{
                  fontSize: 12,
                  marginTop: 8,
                  lineHeight: 1.25,
                  fontWeight: step.state === "current" || step.state === "attention" ? 600 : 400,
                  color: LABEL_COLOR[step.state] ?? "#94a3b8",
                }}
              >
                {step.label}
              </p>
              {step.sub && (
                <p style={{ fontSize: 11, marginTop: 2, lineHeight: 1.25, color: "#64748b" }}>{step.sub}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type { Step, StepState };
