import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { buildToken } from "../../../utils/token";

import Header from "../../../../src/component/organism/Header/Header";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";
import { ThemeProvider } from "../../../../src/context/theme";

const ADMIN_TOKEN = buildToken({ account_id: "admin-id", username: "Oak", role: "ADMIN" });

function CurrentPath() {
  return <output>{useLocation().pathname}</output>;
}

function renderOpenedMenu() {
  const { container } = render(
    <ThemeProvider>
      <AuthenticationProvider>
        <MemoryRouter>
          <Header />
          <CurrentPath />
        </MemoryRouter>
      </AuthenticationProvider>
    </ThemeProvider>,
  );
  fireEvent.click(container.querySelector("header svg:last-of-type[class*=container]"));

  return container.querySelector("[data-blocks-shortcuts]");
}

function getPaths(menu) {
  return [...menu.querySelectorAll("a")].map((link) => link.getAttribute("href"));
}

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for Menu", () => {
  it("Guest should have a link to each public page", () => {
    expect(getPaths(renderOpenedMenu())).toEqual(["/", "/explore", "/analytics", "/login"]);
  });

  it("Admin should have a link to each page", () => {
    localStorage.setItem("pokinderToken", ADMIN_TOKEN);

    expect(getPaths(renderOpenedMenu())).toEqual([
      "/",
      "/explore",
      "/analytics",
      "/admin",
      "/settings",
      "/proposals",
    ]);
  });

  it("Menu should be closed after a navigation", () => {
    const menu = renderOpenedMenu();

    fireEvent.click(menu.querySelector("a[href='/analytics']"));

    expect(screen.getByRole("status").textContent).toBe("/analytics");
    expect(document.querySelector("[data-blocks-shortcuts]")).toBeNull();
  });
});
