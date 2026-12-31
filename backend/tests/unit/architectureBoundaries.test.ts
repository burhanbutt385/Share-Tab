import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (full.endsWith(".ts")) {
      results.push(full);
    }
  }
  return results;
}

const SRC_ROOT = resolve(import.meta.dirname, "../../src");

describe("3-Tier Layered Architecture Boundary Enforcement", () => {
  it("Models layer contains pure data definitions with zero upward/storage dependencies", () => {
    for (const file of collectTsFiles(join(SRC_ROOT, "models"))) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(
        /from\s+["'].*(repositories|services|presentation|express|node:sqlite|^pg$)/,
      );
    }
  });

  it("Business Logic (services, validators, patterns) never imports concrete storage or Express UI", () => {
    for (const folder of ["services", "validators", "patterns"]) {
      for (const file of collectTsFiles(join(SRC_ROOT, folder))) {
        const content = readFileSync(file, "utf8");
        expect(content, file).not.toMatch(
          /from\s+["']([^"']*(repositories\/(sqlite|memory|postgres)|presentation|express|node:sqlite)|pg)["']/,
        );
      }
    }
  });

  it("Presentation layer never bypasses Services to touch Repositories, SQLite, or pg directly", () => {
    for (const file of collectTsFiles(join(SRC_ROOT, "presentation"))) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/from\s+["']([^"']*(repositories|node:sqlite)|pg)["']/);
    }
  });
});
