import { shouldRetryQuery } from "../../src/api/retry";

describe("Test cases for shouldRetryQuery", () => {
  it.each([
    { name: "First network error", failureCount: 0, error: {}, expected: true },
    { name: "Last network error", failureCount: 3, error: {}, expected: false },
    { name: "Server error", failureCount: 0, error: { response: { status: 500 } }, expected: true },
    { name: "Rate limit", failureCount: 0, error: { response: { status: 429 } }, expected: false },
  ])("$name should return $expected", ({ failureCount, error, expected }) => {
    expect(shouldRetryQuery(failureCount, error)).toBe(expected);
  });
});
