import { act, renderHook } from "@testing-library/react";

import { useAuthentication } from "../../src/hook/useAuthentication";

import http from "../../src/api/http";

import { buildToken } from "../utils/token";

import { AuthenticationProvider } from "../../src/context/authentication";

const USER_TOKEN = buildToken({ account_id: "user-id", username: "Red", role: "USER" });
const ADMIN_TOKEN = buildToken({ account_id: "admin-id", username: "Oak", role: "ADMIN" });

// NOTE: rendering again with the same localStorage is equivalent to reloading the page.
function renderAuthentication() {
  return renderHook(useAuthentication, { wrapper: AuthenticationProvider }).result;
}

function getApiKey() {
  return http.instance.defaults.headers.common["X-API-KEY"];
}

beforeEach(() => localStorage.clear());

describe("Test cases for AuthenticationProvider", () => {
  it("Guest should keep the same id after a reload to not lose its votes", () => {
    const firstVisit = renderAuthentication();
    const secondVisit = renderAuthentication();

    expect(firstVisit.current.isUser).toBe(false);
    expect(firstVisit.current.accountId).toBeTruthy();
    expect(secondVisit.current.accountId).toBe(firstVisit.current.accountId);
    expect(getApiKey()).toBe(firstVisit.current.accountId);
  });

  it("User should stay logged in after a reload", () => {
    const authentication = renderAuthentication();
    act(() => authentication.current.setTokens({ token: USER_TOKEN, refreshToken: "refresh" }));

    const { current } = renderAuthentication();

    expect(current).toMatchObject({
      accountId: "user-id",
      username: "Red",
      isUser: true,
      isAdmin: false,
      refreshToken: "refresh",
    });
    expect(getApiKey()).toBe(USER_TOKEN);
  });

  it("Admin should be recognized from the token", () => {
    const authentication = renderAuthentication();

    act(() => authentication.current.setTokens({ token: ADMIN_TOKEN, refreshToken: "refresh" }));

    expect(authentication.current.isAdmin).toBe(true);
  });

  it("User should become a guest again when disconnected", () => {
    const authentication = renderAuthentication();
    const guestId = authentication.current.accountId;
    act(() => authentication.current.setTokens({ token: USER_TOKEN, refreshToken: "refresh" }));

    act(() => authentication.current.disconnect());

    expect(authentication.current).toMatchObject({
      accountId: guestId,
      isUser: false,
      refreshToken: "none",
    });
    expect(getApiKey()).toBe(guestId);
  });
});
