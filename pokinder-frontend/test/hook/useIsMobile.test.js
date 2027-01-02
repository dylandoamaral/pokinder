import { renderHook } from "@testing-library/react";

import useIsMobile from "../../src/hook/useIsMobile";

import { countMediaListeners, resizeScreen } from "../utils/screen";

describe("Test cases for useIsMobile", () => {
  it.each([
    { name: "phone", width: 390, height: 844, expected: true },
    { name: "laptop", width: 1366, height: 650, expected: false },
    { name: "desktop", width: 1920, height: 950, expected: false },
  ])("$name should return $expected", ({ width, height, expected }) => {
    resizeScreen(width, height);

    const { result } = renderHook(useIsMobile);

    expect(result.current).toEqual([expected]);
  });

  it("Resize should update the value with a single listener, removed on unmount", () => {
    resizeScreen(1366, 650);
    const { result, rerender, unmount } = renderHook(useIsMobile);

    rerender();
    expect(countMediaListeners()).toBe(1);

    resizeScreen(390, 650);
    expect(result.current).toEqual([true]);

    unmount();
    expect(countMediaListeners()).toBe(0);
  });
});
