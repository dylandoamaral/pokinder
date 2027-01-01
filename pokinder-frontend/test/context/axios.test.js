import { act, renderHook } from "@testing-library/react";
import { toast } from "react-toastify";

import { useAuthentication } from "../../src/hook/useAuthentication";

import { addVote, drawFusions } from "../../src/api/pokinder";

import { mockBackend } from "../utils/backend";
import { buildToken } from "../utils/token";

import { AuthenticationProvider } from "../../src/context/authentication";
import AxiosErrorHandler from "../../src/context/axios";
import { initInternationalization } from "../../src/context/internationalization";
import { ThemeProvider } from "../../src/context/theme";

const EXPIRED_TOKEN = buildToken({ account_id: "user-id", username: "Red", version: "expired" });
const NEW_TOKEN = buildToken({ account_id: "user-id", username: "Red", version: "new" });

const RATE_LIMITED = { status: 429, data: {} };
const RATE_LIMIT_MESSAGE = "Too many requests, wait a moment before trying again";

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

  it("Parallel requests should share the same refresh", async () => {
    const requests = mockBackend({
      "GET /fusion/draw": drawWithValidTokenOnly,
      "POST /account/refresh": () => ({ data: { token: NEW_TOKEN, refresh: "new-refresh" } }),
    });
    renderExpiredSession();

    const fusions = await act(() => Promise.all([drawFusions(1), drawFusions(1), drawFusions(1)]));

    expect(fusions).toEqual([["fusion"], ["fusion"], ["fusion"]]);
    expect(requests.filter(({ route }) => route === "POST /account/refresh")).toHaveLength(1);
  });

  it.each([429, 500])(
    "User should stay connected when the refresh fails with a %i, then refresh again",
    async (status) => {
      let isFailing = true;
      mockBackend({
        "GET /fusion/draw": drawWithValidTokenOnly,
        "POST /account/refresh": () =>
          isFailing ? { status, data: {} } : { data: { token: NEW_TOKEN, refresh: "new-refresh" } },
      });
      const authentication = renderExpiredSession();

      await act(() => expect(drawFusions(1)).rejects.toThrow());
      expect(authentication.current).toMatchObject({ isUser: true, refreshToken: "old-refresh" });

      isFailing = false;
      expect(await act(() => drawFusions(1))).toEqual(["fusion"]);
      expect(authentication.current.token).toBe(NEW_TOKEN);
    },
  );

  it.each([401, 500])(
    "User should stay connected when the request sent again fails with a %i",
    async (status) => {
      const requests = mockBackend({
        "GET /fusion/draw": ({ apiKey }) => ({
          status: apiKey === NEW_TOKEN ? status : 401,
          data: {},
        }),
        "POST /account/refresh": () => ({ data: { token: NEW_TOKEN, refresh: "new-refresh" } }),
      });
      const authentication = renderExpiredSession();

      await act(() => expect(drawFusions(1)).rejects.toThrow());

      expect(authentication.current).toMatchObject({ isUser: true, token: NEW_TOKEN });
      expect(requests).toHaveLength(3);
    },
  );

  describe("when rate limited", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.spyOn(toast, "warning");
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("Read should be sent again after a delay without any message", async () => {
      const responses = [RATE_LIMITED, { data: ["fusion"] }];
      const requests = mockBackend({ "GET /fusion/draw": () => responses.shift() });
      renderExpiredSession();

      const fusions = drawFusions(1);
      await vi.advanceTimersByTimeAsync(900);
      expect(requests).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(100);

      expect(await fusions).toEqual(["fusion"]);
      expect(toast.warning).not.toHaveBeenCalled();
    });

    it("Read should fail with a clear message after several attempts", async () => {
      const requests = mockBackend({ "GET /fusion/draw": () => RATE_LIMITED });
      renderExpiredSession();

      const failure = expect(drawFusions(1)).rejects.toThrow();
      await vi.runAllTimersAsync();
      await failure;

      expect(requests).toHaveLength(4);
      expect(toast.warning).toHaveBeenCalledTimes(1);
      expect(toast.warning).toHaveBeenCalledWith(RATE_LIMIT_MESSAGE, expect.anything());
    });

    it("Write should never be sent again", async () => {
      const requests = mockBackend({ "POST /vote": () => RATE_LIMITED });
      renderExpiredSession();

      const failure = expect(addVote("fusion-1", 0)).rejects.toThrow();
      await vi.runAllTimersAsync();
      await failure;

      expect(requests).toHaveLength(1);
      expect(toast.warning).toHaveBeenCalledWith(RATE_LIMIT_MESSAGE, expect.anything());
    });
  });
});
