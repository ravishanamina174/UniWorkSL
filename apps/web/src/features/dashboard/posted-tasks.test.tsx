import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { PostedTasksPage } from "./dashboard-pages";

const request = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("./use-api", () => ({ useAuthenticatedApi: () => request }));
afterEach(() => { cleanup(); request.mockReset(); vi.useRealTimers(); });

it("prioritizes live and nearest upcoming work across pages and separates history", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T06:30:00Z"));
  const task = (title: string, status: string, hour: number) => ({
    taskId: title, title, status, taskDateTime: `2026-12-12T${hour}:00:00`,
    amountLkr: 1000, requiredSkills: [], locationAddress: "Colombo",
  });
  request.mockResolvedValue({eligible:true,republishedTaskId:null,reason:"New task"});
  request.mockResolvedValueOnce({ totalPages: 2, content: [
    task("Done", "COMPLETED", 11), task("Later", "PUBLISHED", 16), task("Past", "ACCEPTED", 11),
  ] }).mockResolvedValueOnce({ totalPages: 2, content: [
    task("Next", "ACCEPTED", 13), task("Live", "ONGOING", 10), task("Cancelled job", "CANCELLED", 14),
  ] });
  render(<PostedTasksPage />);
  const schedule = await screen.findByRole("region", { name: "Ongoing & upcoming" });
  expect(within(schedule).getAllByRole("link").map(link => link.getAttribute("href")))
    .toEqual(["/dashboard/tasks/Live", "/dashboard/tasks/Next", "/dashboard/tasks/Later"]);
  expect(screen.getByRole("region", { name: "Past scheduled time" })).toHaveTextContent("Past");
  const history = within(screen.getByRole("region", { name: "Task history" }));
  expect(history.getAllByRole("link")).toHaveLength(2);
  expect(history.getByText("Done")).toBeInTheDocument();
  expect(history.getByRole("link", { name: /Cancelled job/ })).toBeInTheDocument();
  expect(await history.findByRole("button",{name:"Republish"})).toBeInTheDocument();
  expect(history.getByRole("button",{name:"Edit & Republish"})).toBeInTheDocument();
});
