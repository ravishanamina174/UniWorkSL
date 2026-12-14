import { expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { Reliability } from "./reliability";

vi.mock("./use-api", () => ({ useAuthenticatedApi: vi.fn() }));

it("shows both scenarios, hides the prior and suppresses stale values", () => {
  const view = render(<Reliability value={{ status: "RANGE", low: 75, high: 90 }} expanded />);
  expect(view.container).toHaveTextContent("75–90");
  expect(view.container).toHaveTextContent("not a guarantee");
  view.rerender(<Reliability value={{ status: "BUILDING", low: 50, high: 50 }} />);
  expect(view.container).toHaveTextContent("insufficient commitment history");
  expect(view.container).not.toHaveTextContent("50");
  view.rerender(<Reliability value={{ status: "UPDATING", low: 75, high: 90 }} />);
  expect(view.container).not.toHaveTextContent("75");
  view.rerender(<Reliability value={{ status: "DISABLED" }} />);
  expect(view.container).toBeEmptyDOMElement();
});
