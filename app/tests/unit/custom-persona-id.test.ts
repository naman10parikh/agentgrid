import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-custom-persona-${process.pid}-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { PersonaRegistry } = await import("../../src/main/persona-registry");
const { customPersonaId } = await import("../../src/renderer/src/components/PaneSettings");

const custom = (name: string) => ({
  id: customPersonaId(name),
  name,
  icon: "user",
  category: "custom" as const,
  defaultModel: "",
  defaultEffort: "high",
  systemPrompt: "Mine.",
  color: "#6b7280",
  shortLabel: "MINE",
  traits: [],
});

describe("custom persona ids", () => {
  beforeEach(() => {
    mkdirSync(TEST_HOME, { recursive: true });
  });

  afterEach(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("a custom persona named Coder leaves the built-in Coder alone", () => {
    const registry = new PersonaRegistry();
    registry.register(custom("Coder"));
    expect(registry.get("coder")!.builtIn).toBe(true);
    expect(new PersonaRegistry().get("coder")!.builtIn).toBe(true);
  });

  it("a name with a slash is saved and loads again", () => {
    new PersonaRegistry().register(custom("UI/UX"));
    expect(new PersonaRegistry().get(customPersonaId("UI/UX"))?.systemPrompt).toBe("Mine.");
  });
});
