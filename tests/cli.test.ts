import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BIN_PATH = path.resolve(process.cwd(), "bin/ukur.mjs");

function runCli(args: string[]): { status: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync(process.execPath, [BIN_PATH, ...args], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      status: e.status ?? 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
    };
  }
}

describe("UKURBANGUN CLI (ukur)", () => {
  it("prints version and lists 5 Indonesian presets", () => {
    const ver = runCli(["versi"]);
    assert.equal(ver.status, 0);
    assert.ok(ver.stdout.includes("ukurbangun v1.0.0"));

    const list = runCli(["contoh"]);
    assert.equal(list.status, 0);
    assert.ok(list.stdout.includes("01-rumah-tumbuh-tipe-36"));
    assert.ok(list.stdout.includes("05-posyandu-desa"));
  });

  it("compiles a .ukur file with periksa, rab, dxf, and cetak subcommands", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ukur-cli-"));
    try {
      const sample = runCli(["contoh", "04-mushola-kampung-8x8"]);
      assert.equal(sample.status, 0);
      const ukurFile = path.join(tmpDir, "mushola.ukur");
      const dxfFile = path.join(tmpDir, "mushola.dxf");
      const htmlFile = path.join(tmpDir, "mushola-a4.html");
      fs.writeFileSync(ukurFile, sample.stdout, "utf8");

      const check = runCli(["periksa", ukurFile]);
      assert.equal(check.status, 0);
      assert.ok(check.stdout.includes("Audit SNI"));

      const rab = runCli(["rab", ukurFile, "--dinding", "hebel"]);
      assert.equal(rab.status, 0);
      assert.ok(rab.stdout.includes("Semen"));

      const dxf = runCli(["dxf", ukurFile, "-o", dxfFile]);
      assert.equal(dxf.status, 0);
      const dxfText = fs.readFileSync(dxfFile, "utf8");
      assert.ok(dxfText.includes("AC1009"));
      assert.ok(dxfText.trimEnd().endsWith("EOF"));

      const cetak = runCli(["cetak", ukurFile, "-o", htmlFile]);
      assert.equal(cetak.status, 0);
      const htmlText = fs.readFileSync(htmlFile, "utf8");
      assert.ok(htmlText.includes("A4 portrait"));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("exits non-zero cleanly on unknown subcommand or missing file", () => {
    const bad = runCli(["periksa", "tidak-ada-file.ukur"]);
    assert.notEqual(bad.status, 0);
  });
});
