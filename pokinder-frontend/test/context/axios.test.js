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
    expect(requests[1].parameters).toEqual({ refresh_token: "old-refresh" });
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
