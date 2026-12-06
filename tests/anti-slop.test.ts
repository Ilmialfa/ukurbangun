import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("Anti-AI-Slop Visual & Copywriting Guardrails", () => {
  const root = process.cwd();
  const css = fs.readFileSync(path.join(root, "src/web/style.css"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");

  it("enforces architectural tracing-paper palette and Rapidograph typography in CSS", () => {
    assert.ok(css.includes("#F9FAF8"));
    assert.ok(css.includes("#111312"));
    assert.ok(css.includes("Archivo Narrow"));
    assert.ok(css.includes("JetBrains Mono"));
    assert.ok(css.includes("tabular-nums"));
    assert.ok(css.includes("@media print"));
    assert.ok(css.includes("[hidden]"));

    assert.equal(/box-shadow\s*:/i.test(css), false, "box-shadow is banned");
    assert.equal(/backdrop-filter\s*:/i.test(css), false, "backdrop-filter is banned");
    assert.equal(/linear-gradient|radial-gradient/i.test(css), false, "gradients are banned");
    assert.equal(/border-radius:\s+[1-9]/i.test(css), false, "rounded corners > 0 are banned");
  });

  it("contains zero AI SaaS marketing cliches across HTML and README", () => {
    const combined = `${html}\n${readme}`;
    const banned = [
      /AI-powered/i,
      /Next-gen/i,
      /Revolutionary/i,
      /Unlock the power/i,
      /Built with ❤️/i,
    ];
    for (const pattern of banned) {
      assert.equal(pattern.test(combined), false, `Matched banned phrase: ${pattern}`);
    }
  });
});
