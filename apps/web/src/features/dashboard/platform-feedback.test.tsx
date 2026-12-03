import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlatformFeedback } from "./platform-feedback";

const request = vi.hoisted(() => vi.fn());
vi.mock("./use-api", () => ({ useAuthenticatedApi: () => request }));

afterEach(() => { cleanup(); request.mockReset(); });

describe("Task Poster feedback", () => {
  it("expands and sends selected areas without written feedback", async () => {
    request.mockResolvedValue(undefined);
    render(<PlatformFeedback />);
    fireEvent.click(screen.getByRole("button", { name: /Share feedback/ }));
    fireEvent.click(screen.getByRole("button", { name: "Safety & Trust" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Feedback" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request.mock.calls[0][0]).toBe("/api/v1/feedback");
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ areas: ["SAFETY_TRUST"], thoughts: null });
    expect(await screen.findByText("Thank you! Your feedback helps us improve UniWorkSL.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Share feedback/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("accepts text alone and retains it after a network error", async () => {
    request.mockRejectedValue(new Error("Network unavailable"));
    render(<PlatformFeedback />);
    fireEvent.click(screen.getByRole("button", { name: /Share feedback/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Your Thoughts/ }), { target: { value: "  Better search please  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send Feedback" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Network unavailable");
    expect(screen.getByRole("textbox", { name: /Your Thoughts/ })).toHaveValue("  Better search please  ");
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ areas: [], thoughts: "Better search please" });
  });

  it("requires content and keeps the 200 word limit", () => {
    render(<PlatformFeedback />);
    fireEvent.click(screen.getByRole("button", { name: /Share feedback/ }));
    fireEvent.click(screen.getByRole("button", { name: "Send Feedback" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Select an improvement area");
    fireEvent.change(screen.getByRole("textbox", { name: /Your Thoughts/ }), { target: { value: "word ".repeat(200) } });
    expect(screen.getByText(/200 \/ 200 words/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: /Your Thoughts/ }), { target: { value: "word ".repeat(201) } });
    expect(screen.getByRole("textbox", { name: /Your Thoughts/ })).toHaveValue("word ".repeat(200));
    expect(request).not.toHaveBeenCalled();
  });

  it("does not post twice while a submission is pending", async () => {
    let finish!: () => void;
    request.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    render(<PlatformFeedback />);
    fireEvent.click(screen.getByRole("button", { name: /Share feedback/ }));
    fireEvent.click(screen.getByRole("button", { name: "Other" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Feedback" }));
    fireEvent.click(screen.getByRole("button", { name: "Sending…" }));
    expect(request).toHaveBeenCalledTimes(1);
    finish();
    expect(await screen.findByText("Thank you! Your feedback helps us improve UniWorkSL.")).toBeInTheDocument();
  });
});
