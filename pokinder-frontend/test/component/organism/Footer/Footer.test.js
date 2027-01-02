import { fireEvent, render, screen } from "@testing-library/react";

import { resizeScreen } from "../../../utils/screen";

import Footer from "../../../../src/component/organism/Footer/Footer";

import { initInternationalization } from "../../../../src/context/internationalization";
import { ThemeProvider } from "../../../../src/context/theme";

beforeAll(() => initInternationalization());

describe("Test cases for Footer", () => {
  it.each([
    { name: "phone", width: 390, height: 844, expected: false },
    { name: "short laptop", width: 1366, height: 650, expected: false },
    { name: "laptop", width: 1440, height: 789, expected: true },
    { name: "desktop", width: 1920, height: 950, expected: true },
  ])("Footer visibility on $name should be $expected", ({ width, height, expected }) => {
    resizeScreen(width, height);

    render(
      <ThemeProvider>
        <Footer />
      </ThemeProvider>,
    );

    expect(screen.queryByText("Github") !== null).toBe(expected);
  });

  it("Theme should be chosen with buttons", () => {
    resizeScreen(1920, 950);
    render(
      <ThemeProvider>
        <Footer />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Theme" }));
    fireEvent.click(screen.getByRole("button", { name: "superball" }));

    expect(screen.getByRole("button", { name: "superball", pressed: true })).toBeTruthy();
    expect(document.documentElement.getAttribute("theme")).toBe("superball");
  });
});
