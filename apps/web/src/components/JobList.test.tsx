import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { jobsUrl, type JobQuery, type JobRow } from "../api";
import { JobList } from "./JobList";

afterEach(cleanup);

const rows: JobRow[] = [
  {
    id: "AE-00001",
    status: "scheduled",
    customer: "Synergy Produce",
    vehicle: "Volvo FH 6X4T",
    vins: ["YV5RP80D6MD212462"],
    location: "Wetherill Park NSW",
    inspectionDate: "2026-12-15",
    partBConfirmedPct: 70,
    measurementsEnteredPct: 90,
    openFlags: 0,
  },
  {
    id: "AE-00002",
    status: "new",
    customer: null,
    vehicle: "",
    vins: [],
    location: null,
    inspectionDate: null,
    partBConfirmedPct: 0,
    measurementsEnteredPct: 0,
    openFlags: 2,
  },
];

describe("job list", () => {
  it("shows every column", async () => {
    render(<JobList load={async () => rows} debounceMs={0} />);
    for (const h of ["Job ID", "Customer", "Vehicle", "Location", "Date", "Status", "Part B fields confirmed", "Measurements entered"]) {
      expect(screen.getByRole("columnheader", { name: new RegExp(h) })).toBeTruthy();
    }
    await screen.findByText("AE-00001");
    expect(screen.getByText("YV5RP80D6MD212462")).toBeTruthy();
    expect(screen.getByLabelText("Part B fields confirmed 70%")).toBeTruthy();
    expect(screen.getByLabelText("Measurements entered 90%")).toBeTruthy();
    expect(screen.getByText("Customer to confirm")).toBeTruthy();
    expect(screen.getByText("Address to confirm")).toBeTruthy();
  });

  it("starts with closed jobs hidden and sends filter, search and toggle to the server", async () => {
    const load = vi.fn(async (_q: JobQuery) => rows);
    render(<JobList load={load} debounceMs={0} />);
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(load.mock.calls.at(-1)![0]).toMatchObject({ showClosed: false, status: "", q: "" });

    // Closed can't be picked as a filter until the toggle is on.
    expect(screen.queryByRole("option", { name: "Closed" })).toBeNull();
    await act(async () => fireEvent.click(screen.getByLabelText("Show closed jobs")));
    expect(screen.getByRole("option", { name: "Closed" })).toBeTruthy();

    await act(async () => fireEvent.change(screen.getByLabelText("Status filter"), { target: { value: "scheduled" } }));
    await act(async () => fireEvent.change(screen.getByLabelText("Search jobs"), { target: { value: "438512" } }));
    await waitFor(() => expect(load.mock.calls.at(-1)![0]).toMatchObject({ showClosed: true, status: "scheduled", q: "438512" }));
  });

  it("sorts by job ID when its header is pressed, and reverses on a second press", async () => {
    const load = vi.fn(async (_q: JobQuery) => rows);
    render(<JobList load={load} debounceMs={0} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Job ID/ })));
    await waitFor(() => expect(load.mock.calls.at(-1)![0]).toMatchObject({ sort: "id", dir: "asc" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Job ID/ })));
    await waitFor(() => expect(load.mock.calls.at(-1)![0]).toMatchObject({ sort: "id", dir: "desc" }));
  });
});

describe("jobsUrl", () => {
  it("builds the API query", () => {
    expect(jobsUrl({ status: "", q: " volvo ", showClosed: false, sort: "date", dir: "asc" })).toBe("/api/jobs?q=volvo&sort=date&dir=asc");
    expect(jobsUrl({ status: "closed", q: "", showClosed: true, sort: "id", dir: "desc" })).toBe(
      "/api/jobs?status=closed&showClosed=true&sort=id&dir=desc",
    );
  });
});
