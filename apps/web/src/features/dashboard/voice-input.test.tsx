import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { VoiceInput } from "./voice-input";
import { acceptsWordEdit, appendWithinLimits, countWords } from "./word-limits";

class RecognitionMock {
  static instances: RecognitionMock[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { RecognitionMock.instances.push(this); }
  emit(text: string) { this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text } }] }); }
  end() { this.onend?.(); }
}

function Field({ label = "Title", maxWords = 20 }: { label?: string; maxWords?: number }) {
  const [value, setValue] = useState("Existing text");
  return <><input aria-label={label} value={value} onChange={(event) => setValue(event.target.value)} /><VoiceInput field={label} value={value} onChange={setValue} maxWords={maxWords} maxLength={120} /></>;
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); RecognitionMock.instances = []; });

describe("voice input", () => {
  it("starts in the chosen language, appends once, and stops on a second click", () => {
    vi.stubGlobal("SpeechRecognition", RecognitionMock);
    render(<Field />);
    fireEvent.change(screen.getByRole("combobox", { name: "Title voice language" }), { target: { value: "si-LK" } });
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    const session = RecognitionMock.instances[0];
    expect(session.lang).toBe("si-LK");
    expect(session.start).toHaveBeenCalledOnce();
    act(() => { session.emit("සිංහල වැඩ"); session.emit("සිංහල වැඩ"); });
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Existing text සිංහල වැඩ");
    fireEvent.click(screen.getByRole("button", { name: "Stop voice input for Title" }));
    expect(session.stop).toHaveBeenCalledOnce();
    act(() => session.end());
    expect(screen.getByText(/Completed\. Recognized text added/)).toBeInTheDocument();
  });

  it("shows permission errors and no-speech feedback", () => {
    vi.stubGlobal("webkitSpeechRecognition", RecognitionMock);
    render(<Field />);
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    act(() => { RecognitionMock.instances[0].onerror?.({ error: "not-allowed" }); RecognitionMock.instances[0].end(); });
    expect(screen.getByText(/Microphone access was denied/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    act(() => RecognitionMock.instances[1].end());
    expect(screen.getByText(/No speech was detected/)).toBeInTheDocument();
  });

  it("aborts an earlier field and cleans up on unmount", () => {
    vi.stubGlobal("SpeechRecognition", RecognitionMock);
    const { unmount } = render(<><Field label="Title" /><Field label="Description" /></>);
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Description" }));
    expect(RecognitionMock.instances[0].abort).toHaveBeenCalledOnce();
    unmount();
    expect(RecognitionMock.instances[1].abort).toHaveBeenCalledOnce();
  });

  it("keeps existing text when a transcript exceeds the word limit", () => {
    vi.stubGlobal("SpeechRecognition", RecognitionMock);
    render(<Field maxWords={2} />);
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    act(() => { RecognitionMock.instances[0].emit("one more"); RecognitionMock.instances[0].end(); });
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Existing text");
    expect(screen.getByText(/No text was added/)).toBeInTheDocument();
  });

  it("reports unsupported browsers without starting a session", () => {
    render(<Field />);
    fireEvent.click(screen.getByRole("button", { name: "Start voice input for Title" }));
    expect(screen.getByText(/Voice input is unavailable/)).toBeInTheDocument();
  });
});

describe("word limits", () => {
  it("counts English and Sinhala words, preserving existing text at the limit", () => {
    expect(countWords("  one   දෙක  three ")).toBe(3);
    expect(appendWithinLimits("one two", "three", 3, 30)).toBe("one two three");
    expect(appendWithinLimits("one two", "three four", 3, 30)).toBeNull();
    expect(acceptsWordEdit("one two three", "one two three four", 3, 30)).toBe(false);
    expect(acceptsWordEdit("one two three", "one two", 3, 30)).toBe(true);
  });
});
