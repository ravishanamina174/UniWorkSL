import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Task } from "@uniwork/api-contracts";
import { TaskForm } from "./task-form";

const api = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("./use-api", () => ({ useAuthenticatedApi: () => api }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./google-map-picker", () => ({ GoogleMapPicker: ({ onChange }: { onChange: (value: { latitude: number; longitude: number }) => void }) =>
  <button type="button" onClick={() => onChange({ latitude: 6.927, longitude: 79.861 })}>Pick location</button>,
}));

const task: Task = {
  taskId: "task-1", posterId: "poster-1", status: "DRAFT", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
  title: "Move boxes", description: "Move some boxes", amountLkr: 2500, taskDateTime: "2026-12-10T14:30:00",
  locationAddress: "Colombo", latitude: 6.927, longitude: 79.861, requiredSkills: ["lifting"], category: "MOVING_PACKING",
};

afterEach(() => { cleanup(); api.mockReset(); router.push.mockReset(); router.refresh.mockReset(); });

describe("Task form", () => {
  it("removes AI enhancement and keeps existing edit values and save behavior", async () => {
    api.mockResolvedValue(task);
    render(<TaskForm initial={task} taskId={task.taskId} />);
    expect(screen.queryByText("Enhance with AI")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Move boxes");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("Move some boxes");
    expect(screen.getByRole("button", { name: "Start voice input for Title" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start voice input for Description" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("/api/v1/poster/tasks/task-1", expect.objectContaining({ method: "PUT" })));
    expect(router.push).toHaveBeenCalledWith("/dashboard/tasks/task-1");
  });

  it("keeps the title at 20 words and creates a task with normal form data", async () => {
    api.mockResolvedValue(task);
    render(<TaskForm />);
    const title = screen.getByRole("textbox", { name: "Title" });
    const atLimit = Array.from({ length: 20 }, () => "work").join(" ");
    fireEvent.change(title, { target: { value: atLimit } });
    expect(screen.getByText(/20 \/ 20 words · Limit reached/)).toBeInTheDocument();
    fireEvent.change(title, { target: { value: `${atLimit} extra` } });
    expect(title).toHaveValue(atLimit);
    expect(screen.getByText(/Title is limited to 20 words/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Move some boxes" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Amount (LKR)" }), { target: { value: "2500" } });
    fireEvent.change(screen.getByLabelText("Task date and time (Sri Lanka)"), { target: { value: "2026-12-10T14:30" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Required skills/ }), { target: { value: "lifting" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Task category" }), { target: { value: "MOVING_PACKING" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Location / address" }), { target: { value: "Colombo" } });
    fireEvent.click(screen.getByRole("button", { name: "Pick location" }));
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("/api/v1/poster/tasks", expect.objectContaining({ method: "POST" })));
    const request = api.mock.calls.find(([path]) => path === "/api/v1/poster/tasks");
    expect(JSON.parse(request?.[1]?.body)).toMatchObject({ title: atLimit, description: "Move some boxes", latitude: 6.927 });
  });
});
