import { describe, it, expect } from "vitest";
import { xlmToStroops, stroopsToXlm, progressPercent, isExpired } from "../lib/contract";
import { classifyError } from "../hooks/useWallet";

describe("XLM / Stroops conversion", () => {
  it("converts 1 XLM to 10_000_000 stroops", () => {
    expect(xlmToStroops("1")).toBe(10_000_000n);
  });
  it("converts 10_000_000 stroops to 1 XLM string", () => {
    expect(stroopsToXlm(10_000_000n)).toBe("1.0000");
  });
  it("handles fractional XLM", () => {
    expect(xlmToStroops("0.5")).toBe(5_000_000n);
  });
});

describe("progressPercent", () => {
  it("returns 50 when raised is half of goal", () => {
    expect(progressPercent(50n, 100n)).toBe(50);
  });
  it("returns 100 when raised equals goal", () => {
    expect(progressPercent(100n, 100n)).toBe(100);
  });
  it("caps at 100 when raised exceeds goal", () => {
    expect(progressPercent(150n, 100n)).toBe(100);
  });
  it("returns 0 when goal is 0", () => {
    expect(progressPercent(0n, 0n)).toBe(0);
  });
});

describe("isExpired", () => {
  it("returns true for past deadline", () => {
    expect(isExpired(Math.floor(Date.now() / 1000) - 1)).toBe(true);
  });
  it("returns false for future deadline", () => {
    expect(isExpired(Math.floor(Date.now() / 1000) + 86400)).toBe(false);
  });
});

describe("classifyError", () => {
  it("classifies wallet not found error", () => {
    const err = classifyError(new Error("Extension not found"));
    expect(err.code).toBe("WALLET_NOT_FOUND");
  });
  it("classifies user rejected error", () => {
    const err = classifyError(new Error("User rejected the request"));
    expect(err.code).toBe("USER_REJECTED");
  });
  it("classifies insufficient balance error", () => {
    const err = classifyError(new Error("insufficient balance for transaction"));
    expect(err.code).toBe("INSUFFICIENT_BALANCE");
  });
  it("returns UNKNOWN for unrecognized errors", () => {
    const err = classifyError(new Error("some random error"));
    expect(err.code).toBe("UNKNOWN");
  });
});
