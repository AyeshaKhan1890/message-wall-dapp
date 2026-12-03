import { describe, expect, it } from "vitest";
import { formatWeiAsEth, messageByteLength, parseTipWei } from "../src/lib/format";

describe("message and ETH formatting", () => {
  it("measures UTF-8 bytes rather than JavaScript character count", () => {
    expect(messageByteLength("a".repeat(280))).toBe(280);
    expect(messageByteLength("😀")).toBe(4);
    expect(messageByteLength("é")).toBe(2);
  });

  it("parses tips to exact wei without floating-point arithmetic", () => {
    expect(parseTipWei("1.000000000000000001")).toBe(1000000000000000001n);
    expect(parseTipWei("")).toBe(0n);
    expect(() => parseTipWei("-0.1")).toThrow();
    expect(() => parseTipWei("0.0000000000000000001")).toThrow();
  });

  it("formats large wei values exactly as ETH", () => {
    expect(formatWeiAsEth("1234567890123456789")).toBe("1.234567890123456789");
    expect(formatWeiAsEth("1000000000000000000")).toBe("1");
    expect(formatWeiAsEth("0")).toBe("0");
  });
});
