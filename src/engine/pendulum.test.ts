import { describe, expect, it } from "vitest";
import { pendulumAngleDeg, restAngleDeg } from "./pendulum";

describe("pendulum rest", () => {
  it("parks at center when idle", () => {
    expect(restAngleDeg()).toBe(0);
    expect(Math.abs(pendulumAngleDeg(0.5))).toBeLessThan(0.0001);
  });
});
