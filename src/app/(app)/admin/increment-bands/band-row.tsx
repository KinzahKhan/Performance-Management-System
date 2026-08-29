"use client";

import { useState, useTransition } from "react";
import { updateBandAction, deleteBandAction } from "@/actions/increment-bands";

type Band = {
  id: number;
  label: string;
  minScore: number;
  maxScore: number;
  incrementPct: number;
  effectiveYear: number;
};

function toFormState(band: Band) {
  return {
    label: band.label,
    minScore: String(band.minScore),
    maxScore: String(band.maxScore),
    incrementPct: String(band.incrementPct),
    effectiveYear: String(band.effectiveYear),
  };
}

export default function BandRow({ band, isFounder }: { band: Band; isFounder: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(toFormState(band));

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await updateBandAction(band.id, {
        label: form.label,
        minScore: Number(form.minScore),
        maxScore: Number(form.maxScore),
        incrementPct: Number(form.incrementPct),
        effectiveYear: Number(form.effectiveYear),
      });
      if (res.error) setError(res.error);
      else setEditing(false);
    });
  }

  function cancel() {
    setForm(toFormState(band));
    setError(null);
    setEditing(false);
  }

  if (editing) {
    return (
      <tr className="border-b border-slate-50 last:border-0 bg-slate-50 align-top">
        <td className="py-2 pr-2">
          <input
            className="input"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          />
        </td>
        <td className="py-2 pr-2">
          <div className="flex items-center gap-1">
            <input
              className="input w-20"
              type="number"
              step="0.01"
              value={form.minScore}
              onChange={(e) => setForm({ ...form, minScore: e.target.value })}
            />
            <span className="text-slate-400">–</span>
            <input
              className="input w-20"
              type="number"
              step="0.01"
              value={form.maxScore}
              onChange={(e) => setForm({ ...form, maxScore: e.target.value })}
            />
          </div>
        </td>
        <td className="py-2 pr-2">
          <input
            className="input w-20"
            type="number"
            step="0.1"
            value={form.incrementPct}
            onChange={(e) => setForm({ ...form, incrementPct: e.target.value })}
          />
        </td>
        <td className="py-2 pr-2">
          <input
            className="input w-20"
            type="number"
            value={form.effectiveYear}
            onChange={(e) => setForm({ ...form, effectiveYear: e.target.value })}
          />
        </td>
        <td className="py-2.5 text-right whitespace-nowrap">
          <button className="text-xs text-green-700 underline mr-3" disabled={pending} onClick={save}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button className="text-xs text-slate-500 underline" disabled={pending} onClick={cancel}>
            Cancel
          </button>
          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-slate-50 last:border-0">
      <td className="py-2.5 font-medium">{band.label}</td>
      <td className="py-2.5">
        {band.minScore} – {band.maxScore}
      </td>
      <td className="py-2.5">{band.incrementPct}%</td>
      <td className="py-2.5">{band.effectiveYear}</td>
      <td className="py-2.5 text-right whitespace-nowrap">
        {isFounder && (
          <>
            <button className="text-xs text-blue-700 underline mr-3" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              className="text-xs text-red-600 underline"
              disabled={pending}
              onClick={() => startTransition(() => deleteBandAction(band.id))}
            >
              Remove
            </button>
          </>
        )}
      </td>
    </tr>
  );
}
