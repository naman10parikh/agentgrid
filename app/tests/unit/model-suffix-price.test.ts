import { describe, it, expect } from "vitest";
import { PRICE_PER_MTOK, estimateCostUsd } from "../../src/shared/models";

describe("estimateCostUsd with a suffixed alias", () => {
  it("prices the alias's own family, not Opus", () => {
    expect(estimateCostUsd(1_000_000, "sonnet[1m]")).toBe(PRICE_PER_MTOK.sonnet);
    expect(estimateCostUsd(1_000_000, "opus[1m]")).toBe(PRICE_PER_MTOK.opus);
  });

  it("still prices Default and unknown models as Opus", () => {
    expect(estimateCostUsd(1_000_000, "")).toBe(PRICE_PER_MTOK.opus);
    expect(estimateCostUsd(1_000_000, "something-else")).toBe(PRICE_PER_MTOK.opus);
  });
});
