import { describe, it, expect } from "vitest";
import { tmpdir } from "os";
import { ToolInjector } from "../../src/main/tool-injector";

// The app joins the args with spaces and types the line into the pane's shell.
function modelArg(model: string): string {
  const { args } = new ToolInjector().buildCommand("claude", tmpdir(), { model });
  return args[args.indexOf("--model") + 1];
}

describe("the --model value on the typed launch line", () => {
  it("quotes an alias with a suffix, which zsh would read as a file pattern", () => {
    expect(modelArg("opus[1m]")).toBe("'opus[1m]'");
  });

  it("keeps shell syntax in a saved model inside one quoted word", () => {
    expect(modelArg("opus; echo it's run")).toBe("'opus; echo it'\\''s run'");
  });

  it("leaves a plain alias as it is", () => {
    expect(modelArg("sonnet")).toBe("sonnet");
  });
});
