import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import nextConfig from "../../../next.config";
import { RESUME_PATH } from "../site";

describe("Resume PDF", () => {
  it("is in the public folder, so it's served at /resume.pdf", () => {
    const file = path.join(process.cwd(), "public", RESUME_PATH);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file).subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("can be shared as /resume, which opens the PDF", async () => {
    expect(await nextConfig.redirects?.()).toContainEqual({ source: "/resume", destination: "/resume.pdf", permanent: false });
  });

  it("opens in the browser and downloads with a readable file name", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const pdf = rules.find((r) => r.source === "/resume.pdf");
    expect(pdf?.headers).toContainEqual({ key: "Content-Disposition", value: 'inline; filename="Esteban_Payret_Resume.pdf"' });
  });
});
