import { act, fireEvent, render, screen } from "@testing-library/react";

import Picture from "../../../../src/component/atom/Picture/Picture";

const RETRIES = 3;
const LONGEST_RETRY_DELAY = 10000;

function failToLoad() {
  fireEvent.error(screen.getByAltText("Fusion sprite"));
}

function waitForRetry() {
  act(() => vi.advanceTimersByTime(LONGEST_RETRY_DELAY));
}

function failEveryAttempt() {
  for (let retry = 0; retry < RETRIES; retry++) {
    failToLoad();
    waitForRetry();
  }
  failToLoad();
}

describe("Test cases for Picture", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("Image failing to load should be requested again after a delay", () => {
    render(<Picture src="slow.webp" alt="Fusion sprite" />);
    const failedImage = screen.getByAltText("Fusion sprite");

    failToLoad();
    expect(screen.queryByAltText("Fusion sprite")).toBeNull();

    waitForRetry();
    const image = screen.getByAltText("Fusion sprite");
    expect(image.getAttribute("src")).toBe("slow.webp");
    expect(image).not.toBe(failedImage);
  });

  it("Image failing every attempt should be replaced by a placeholder with the same name", () => {
    render(<Picture src="missing.webp" alt="Fusion sprite" />);

    failEveryAttempt();

    expect(screen.queryByAltText("Fusion sprite")).toBeNull();
    expect(screen.getByRole("img", { name: "Fusion sprite" }).tagName).toBe("svg");
  });

  it("New source should be loaded after a failure", () => {
    const { rerender } = render(<Picture src="missing.webp" alt="Fusion sprite" />);
    failEveryAttempt();

    rerender(<Picture src="other.webp" alt="Fusion sprite" />);

    expect(screen.getByAltText("Fusion sprite").getAttribute("src")).toBe("other.webp");
  });

  it("New source should be loaded immediately while waiting to retry", () => {
    const { rerender } = render(<Picture src="slow.webp" alt="Fusion sprite" />);
    failToLoad();

    rerender(<Picture src="other.webp" alt="Fusion sprite" />);

    expect(screen.getByAltText("Fusion sprite").getAttribute("src")).toBe("other.webp");
  });
});
