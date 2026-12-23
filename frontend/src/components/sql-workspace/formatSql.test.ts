import { describe, expect, it } from "vitest";
import { formatSql } from "./formatSql";

describe("formatSql", () => {
  it("uppercases major SQL clauses and breaks lines cleanly", () => {
    const out = formatSql("select id, name from employees where status = 'active' and dept = 'eng' order by name limit 10");
    expect(out).toContain("SELECT id, name");
    expect(out).toContain("\nFROM employees");
    expect(out).toContain("\nWHERE status = 'active'");
    expect(out).toContain("\n  AND dept = 'eng'");
    expect(out).toContain("\nORDER BY name");
    expect(out).toContain("\nLIMIT 10");
  });

  it("preserves string literals verbatim without uppercasing inner keywords", () => {
    const out = formatSql("select * from notes where body = 'select from where'");
    expect(out).toContain("'select from where'");
  });

  it("returns empty string for whitespace-only input", () => {
    expect(formatSql("   \n\t  ")).toBe("");
  });
});
