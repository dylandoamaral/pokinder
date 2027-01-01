import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import { useAuthentication } from "../hook/useAuthentication";
import { useTheme } from "../hook/useTheme";

import http from "../api/http";
import { refresh } from "../api/pokinder";
import { RATE_LIMIT_DELAY, shouldRetryRequest } from "../api/retry";

import { convertResponseToMessage } from "../data/errors";
import { isThemeLight } from "../data/themes";

import { getCookie } from "../utils/cookie";

function AxiosErrorHandler({ children }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { refreshToken, setTokens, disconnect } = useAuthentication();
  // The last refresh, shared between all the requests sent with the same refresh token.
  const lastRefresh = useRef({ refreshToken: null, promise: null });

  useEffect(() => {
    function onSuccessRequest(config) {
      const csrfToken = getCookie("XSRF-TOKEN");

      if (csrfToken && ["POST", "PUT", "PATCH", "DELETE"].includes(config.method.toUpperCase())) {
        config.headers["X-XSRF-TOKEN"] = csrfToken;
      }

      return config;
    }

    async function refreshTokens() {
      try {
        const tokens = await refresh(refreshToken);
        setTokens({ token: tokens.token, refreshToken: tokens.refresh });
        return tokens;
      } catch (error) {
        if (error.response?.status === 401) {
          disconnect();
        } else {
          // NOTE: the session may still be valid, let the next request try again.
          lastRefresh.current = { refreshToken: null, promise: null };
        }
        throw error;
      }
    }

    function shareRefresh() {
      if (lastRefresh.current.refreshToken !== refreshToken) {
        lastRefresh.current = { refreshToken: refreshToken, promise: refreshTokens() };
      }
      return lastRefresh.current.promise;
    }

    async function onErrorResponse(error) {
      const isUnauthorized = error.response?.status === 401;
      const isRefresh = error.config?.url.startsWith("/account/refresh");

      if (isUnauthorized && isRefresh) return Promise.reject(error);

      if (isUnauthorized && !error.config.isRetriedAfterRefresh) {
        const tokens = await shareRefresh();

        error.config.isRetriedAfterRefresh = true;
        error.config.headers["X-API-KEY"] = tokens.token;
        return http.instance(error.config);
      }

      if (shouldRetryRequest(error)) {
        await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY));

        error.config.rateLimitRetries = (error.config.rateLimitRetries || 0) + 1;
        return http.instance(error.config);
      }

      const isUserError =
        error.response && error.response.status >= 400 && error.response.status < 500;
      const isServerError =
        error.response && error.response.status >= 500 && error.response.status < 600;

      const toastTheme = isThemeLight(theme) ? "light" : "dark";

      // Handle toast
      if (isUserError) {
        const message = convertResponseToMessage(error.response);
        toast.warning(t(message), { toastId: message, theme: toastTheme });
      } else if (isServerError) {
        const message = convertResponseToMessage(error.response);
        toast.error(t(message), { toastId: message, theme: toastTheme });
      } else if (error.code === "ERR_NETWORK") {
        toast.error(t("Can't communicate with the server"), {
          toastId: 1,
          theme: toastTheme,
        });
      }

      return Promise.reject(error);
    }

    const requestInterceptor = http.instance.interceptors.request.use(
      (config) => onSuccessRequest(config),
      null,
    );

    const responseInterceptor = http.instance.interceptors.response.use(null, onErrorResponse);

    return () => {
      http.instance.interceptors.request.eject(requestInterceptor);
      http.instance.interceptors.response.eject(responseInterceptor);
    };
  }, [refreshToken, setTokens, disconnect, t, theme]);

  return children;
}

export default AxiosErrorHandler;
