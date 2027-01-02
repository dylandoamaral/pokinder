import { AxiosError } from "axios";

import http from "../../src/api/http";

/**
 * Replace the network by the given routes, everything else of the HTTP client is real.
 *
 * @param {Object<string, function>} routes - For each "METHOD /path", a function receiving the
 * request and returning `{ status, data }`, or a promise of it.
 * @returns {array} The requests received, filled during the test.
 */
export function mockBackend(routes) {
  const requests = [];

  http.instance.defaults.adapter = async (config) => {
    const { pathname, searchParams } = new URL(http.instance.getUri(config));
    const request = {
      route: `${config.method.toUpperCase()} ${pathname.replace(/\/$/, "")}`,
      parameters: Object.fromEntries(searchParams),
      body: config.data ? JSON.parse(config.data) : undefined,
      apiKey: config.headers["X-API-KEY"],
    };
    requests.push(request);

    const { status = 200, data = null } = await routes[request.route](request);
    const response = { status, data, headers: {}, config };

    if (status >= 400) {
      throw new AxiosError(`Status ${status}`, undefined, config, null, response);
    }
    return response;
  };

  return requests;
}

/**
 * Route handler to simulate an unreachable server.
 */
export function failWithNetworkError() {
  throw new AxiosError("Network Error", AxiosError.ERR_NETWORK);
}
