import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react';
import { TaskCalendarPage } from './task-calendar';
const request = vi.hoisted(() => vi.fn());
vi.mock('./use-api', () => ({ useAuthenticatedApi: () => request }));
afterEach(() => { cleanup(); request.mockReset(); vi.useRealTimers(); });

it("rolls over at Colombo midnight, navigates across years and handles Today twice", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T18:29:59Z"));
  request.mockResolvedValue([]);
  const { container } = render(<TaskCalendarPage />);
  const today = () => container.querySelector('[aria-current="date"]');
  expect(today()).toHaveAttribute("datetime", "2026-12-31");
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(today()).toHaveAttribute("datetime", "2027-01-01");
  expect(request).toHaveBeenLastCalledWith("/api/v1/poster/calendar?year=2027&month=1");
  const click = async (name: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  await click("Previous month");
  expect(today()).toBeNull();
  expect(request).toHaveBeenLastCalledWith("/api/v1/poster/calendar?year=2026&month=12");
  await click("Next month");
  expect(screen.getByText("January 2027")).toBeVisible();
  await click("Next month");
  await click("Today");
  await click("Today");
  expect(container.querySelectorAll('[aria-current="date"]')).toHaveLength(1);
  expect(today()).toHaveAttribute("datetime", "2027-01-01");
  expect(screen.queryByRole("status")).toBeNull();
});

it("groups same-day events in Colombo and keeps status tones and both destinations", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
  request.mockResolvedValue(["COMPLETED", "CANCELLED", "ONGOING", "SENT"].map(status => ({
    taskId: status === "SENT" ? null : status, directTaskId: status, direct: true,
    title: status, status, scheduledAt: "2026-11-30T18:30:00Z",
  })));
  render(<TaskCalendarPage />);
  const links = await screen.findAllByRole("link");
  expect(links.map(link => link.dataset.tone)).toEqual(["completed", "cancelled", "ongoing", "direct"]);
  expect(links[0]).toHaveAttribute("href", "/dashboard/tasks/COMPLETED");
  expect(links[3]).toHaveAttribute("href", "/dashboard/student-categories?quote=SENT#sent-quotes");
  expect(links[0].closest(".calendar-day")?.querySelectorAll("a")).toHaveLength(4);
});
