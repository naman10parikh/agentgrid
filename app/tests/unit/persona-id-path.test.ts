import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-persona-id-${process.pid}-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { PersonaRegistry } = await import("../../src/main/persona-registry");

describe("PersonaRegistry ids", () => {
  const outside = join(TEST_HOME, ".claude", "settings.json");

  beforeEach(() => {
    mkdirSync(join(TEST_HOME, ".claude"), { recursive: true });
    writeFileSync(outside, "original");
  });

  afterEach(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("import skips an id that points outside the personas folder and keeps the good ones", () => {
    const registry = new PersonaRegistry();
    const json = JSON.stringify([
      { id: "../../.claude/settings", name: "Bad", systemPrompt: "p" },
      { id: "good", name: "Good", systemPrompt: "p" },
    ]);
    expect(registry.importFromJson(json)).toBe(1);
    expect(readFileSync(outside, "utf-8")).toBe("original");
    expect(registry.get("good")).toBeDefined();
  });

  it("register refuses an id that points outside the personas folder", () => {
    const registry = new PersonaRegistry();
    const base = registry.get("coder")!;
    expect(() => registry.register({ ...base, id: "../../.claude/settings" })).toThrow();
    expect(readFileSync(outside, "utf-8")).toBe("original");
  });
});
