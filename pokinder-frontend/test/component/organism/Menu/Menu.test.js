import { fireEvent, render, screen, within } from "@testing-library/react";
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

function getMenuButton() {
  return screen.getByRole("button", { name: "Menu" });
}

function getMenu() {
  return document.querySelector("[data-blocks-shortcuts]");
}

function renderOpenedMenu() {
  render(
    <ThemeProvider>
      <AuthenticationProvider>
        <MemoryRouter>
          <Header />
          <CurrentPath />
        </MemoryRouter>
      </AuthenticationProvider>
    </ThemeProvider>,
  );
  fireEvent.click(getMenuButton());

  return getMenu();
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
    expect(getMenu()).toBeNull();
  });

  it("Menu button should announce the menu and open or close it", () => {
    renderOpenedMenu();
    expect(getMenuButton().getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(getMenuButton());

    expect(getMenuButton().getAttribute("aria-expanded")).toBe("false");
    expect(getMenu()).toBeNull();
  });

  it("Escape should close the menu and give the focus back to its button", () => {
    const menu = renderOpenedMenu();

    fireEvent.keyDown(within(menu).getByRole("button", { name: "Theme" }), { key: "Escape" });

    expect(getMenu()).toBeNull();
    expect(document.activeElement).toBe(getMenuButton());
  });

  it("Submenu should take the focus then give it back", () => {
    const menu = renderOpenedMenu();
    const themeItem = within(menu).getByRole("button", { name: "Theme" });
    themeItem.focus();

    fireEvent.click(themeItem);
    const submenuHeader = within(menu).getByRole("button", { name: "pokeball Theme" });
    expect(document.activeElement).toBe(submenuHeader);
    expect(themeItem.closest("[inert]")).not.toBeNull();

    fireEvent.click(submenuHeader);
    expect(document.activeElement).toBe(themeItem);
    expect(themeItem.closest("[inert]")).toBeNull();
  });
});
