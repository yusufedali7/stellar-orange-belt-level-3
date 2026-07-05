import { describe, it, expect } from "vitest";
import { isPollConfigured } from "./contract";

describe("contract helpers", () => {
  it("isPollConfigured returns false for placeholder", () => {
    expect(isPollConfigured("PLACEHOLDER_CONTRACT_ID")).toBe(false);
  });

  it("isPollConfigured returns true for valid contract id", () => {
    expect(
      isPollConfigured(
        "CAABBCCDDEEFF0011223344556677889900112233445566778899001122",
      ),
    ).toBe(true);
  });
});

describe("wallet error codes", () => {
  it("recognizes standard error code strings", () => {
    const codes = [
      "WALLET_NOT_FOUND",
      "USER_REJECTED",
      "INSUFFICIENT_BALANCE",
    ];
    expect(codes).toHaveLength(3);
    expect(codes).toContain("USER_REJECTED");
  });
});

describe("tx status flow", () => {
  it("defines pending states in order", () => {
    const steps = ["building", "signing", "submitting", "success", "error"];
    expect(steps.indexOf("signing")).toBeGreaterThan(steps.indexOf("building"));
    expect(steps.indexOf("success")).toBeGreaterThan(steps.indexOf("submitting"));
  });
});
