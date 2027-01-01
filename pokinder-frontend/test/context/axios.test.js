import { act, renderHook } from "@testing-library/react";

import { useAuthentication } from "../../src/hook/useAuthentication";

import { drawFusions } from "../../src/api/pokinder";

import { mockBackend } from "../utils/backend";
import { buildToken } from "../utils/token";

import { AuthenticationProvider } from "../../src/context/authentication";
import AxiosErrorHandler from "../../src/context/axios";
import { initInternationalization } from "../../src/context/internationalization";
import { ThemeProvider } from "../../src/context/theme";

const EXPIRED_TOKEN = buildToken({ account_id: "user-id", username: "Red", version: "expired" });
const NEW_TOKEN = buildToken({ account_id: "user-id", username: "Red", version: "new" });

function renderExpiredSession() {
  localStorage.setItem("pokinderToken", EXPIRED_TOKEN);
  localStorage.setItem("pokinderRefreshToken", "old-refresh");

  return renderHook(useAuthentication, {
    wrapper: ({ children }) => (
      <AuthenticationProvider>
        <ThemeProvider>
          <AxiosErrorHandler>{children}</AxiosErrorHandler>
        </ThemeProvider>
      </AuthenticationProvider>
    ),
  }).result;
}

function drawWithValidTokenOnly({ apiKey }) {
  return apiKey === NEW_TOKEN ? { data: ["fusion"] } : { status: 401, data: {} };
}

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for AxiosErrorHandler", () => {
  it("Expired session should be refreshed and the request sent again", async () => {
    const requests = mockBackend({
      "GET /fusion/draw": drawWithValidTokenOnly,
      "POST /account/refresh": () => ({ data: { token: NEW_TOKEN, refresh: "new-refresh" } }),
    });
    const authentication = renderExpiredSession();

    const fusions = await act(() => drawFusions(1));

    expect(fusions).toEqual(["fusion"]);
    expect(requests.map(({ route }) => route)).toEqual([
      "GET /fusion/draw",
      "POST /account/refresh",
      "GET /fusion/draw",
    ]);
    expect(requests[1].parameters).toEqual({});
    expect(requests[1].body).toEqual({ refresh_token: "old-refresh" });
    expect(authentication.current).toMatchObject({ token: NEW_TOKEN, refreshToken: "new-refresh" });
  });

  it("User should be disconnected when the refresh token is rejected", async () => {
    mockBackend({
      "GET /fusion/draw": drawWithValidTokenOnly,
      "POST /account/refresh": () => ({ status: 401, data: {} }),
    });
    const authentication = renderExpiredSession();

    await act(() => expect(drawFusions(1)).rejects.toThrow());

    expect(authentication.current.isUser).toBe(false);
  });
});
