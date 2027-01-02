import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

describe("Test cases for security headers", () => {
  it("Content-Security-Policy should allow the inline script of index.html", () => {
    const html = readFileSync("index.html", "utf-8");
    const [, script] = html.match(/<script>([\s\S]*?)<\/script>/);
    const hash = createHash("sha256").update(script).digest("base64");

    const headers = readFileSync("nginx/security_headers.conf", "utf-8");

    expect(headers).toContain(`'sha256-${hash}'`);
  });
});
