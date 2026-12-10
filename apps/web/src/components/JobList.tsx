import { STATUS_LABELS, STATUSES, type JobStatus } from "@ae/rules";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_QUERY, type JobQuery, type JobRow } from "../api";

export function formatDate(iso: string | null): string {
  if (!iso) return "Not set";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function Pct({ value, label }: { value: number; label: string }) {
  return (
    <span className="pct" aria-label={`${label} ${value}%`}>
      <span className="pct-bar">
        <i style={{ width: `${value}%` }} />
      </span>
      <span className="pct-num">{value}%</span>
    </span>
  );
}

export function StatusPill({ status }: { status: JobStatus }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABELS[status]}</span>;
}

interface Props {
  load: (q: JobQuery) => Promise<JobRow[]>;
  debounceMs?: number;
}

export function JobList({ load, debounceMs = 250 }: Props) {
  const [query, setQuery] = useState<JobQuery>(DEFAULT_QUERY);
  const [rows, setRows] = useState<JobRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      load(query)
        .then((r) => live && (setRows(r), setError(null)))
        .catch((e: Error) => live && setError(e.message));
    }, debounceMs);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, load, debounceMs]);

  const set = <K extends keyof JobQuery>(k: K, v: JobQuery[K]) => setQuery((q) => ({ ...q, [k]: v }));
  const statusOptions = useMemo(() => STATUSES.filter((s) => s !== "closed" || query.showClosed), [query.showClosed]);
  const toggleSort = (sort: "date" | "id") =>
    setQuery((q) => ({ ...q, sort, dir: q.sort === sort && q.dir === "asc" ? "desc" : "asc" }));
  const arrow = (sort: "date" | "id") => (query.sort === sort ? (query.dir === "asc" ? " ▲" : " ▼") : "");

  return (
    <section className="jobs">
      <div className="controls" role="search">
        <input
          type="search"
          placeholder="Search job ID, customer, VIN, rego, make, model, address, notes, email…"
          aria-label="Search jobs"
          value={query.q}
          onChange={(e) => set("q", e.target.value)}
        />
        <select aria-label="Status filter" value={query.status} onChange={(e) => set("status", e.target.value as JobStatus | "")}>
          <option value="">All statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <label className="toggle">
          <input
            type="checkbox"
            checked={query.showClosed}
            onChange={(e) =>
              setQuery((q) => ({ ...q, showClosed: e.target.checked, status: !e.target.checked && q.status === "closed" ? "" : q.status }))
            }
          />
          Show closed jobs
        </label>
      </div>

      {error && <p className="error">Couldn’t load jobs: {error}</p>}
      {rows && <p className="count">{rows.length === 1 ? "1 job" : `${rows.length} jobs`}</p>}

      <table className="job-table">
        <thead>
          <tr>
            <th>
              <button type="button" onClick={() => toggleSort("id")}>Job ID{arrow("id")}</button>
            </th>
            <th>Customer</th>
            <th>Vehicle</th>
            <th>Location</th>
            <th>
              <button type="button" onClick={() => toggleSort("date")}>Date{arrow("date")}</button>
            </th>
            <th>Status</th>
            <th>Part B fields confirmed</th>
            <th>Measurements entered</th>
          </tr>
        </thead>
        <tbody>
          {rows?.map((j) => (
            <tr key={j.id}>
              <td data-label="Job ID" className="mono">
                <span>
                  {j.id}
                  {j.openFlags > 0 && (
                    <span className="flags" title={`${j.openFlags} flag(s) to review`}>
                      {" "}⚑ {j.openFlags}
                    </span>
                  )}
                </span>
              </td>
              <td data-label="Customer">{j.customer ?? <em className="muted">Customer to confirm</em>}</td>
              <td data-label="Vehicle">
                <span>
                  {j.vehicle || <em className="muted">Not read yet</em>}
                  {j.vins.map((v) => (
                    <span key={v} className="mono small block">
                      {v}
                    </span>
                  ))}
                </span>
              </td>
              <td data-label="Location">{j.location ?? <em className="muted">Address to confirm</em>}</td>
              <td data-label="Date">{formatDate(j.inspectionDate)}</td>
              <td data-label="Status">
                <StatusPill status={j.status} />
              </td>
              <td data-label="Part B confirmed">
                <Pct value={j.partBConfirmedPct} label="Part B fields confirmed" />
              </td>
              <td data-label="Measurements">
                <Pct value={j.measurementsEnteredPct} label="Measurements entered" />
              </td>
            </tr>
          ))}
          {rows?.length === 0 && (
            <tr>
              <td colSpan={8} className="empty">
                No jobs match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
