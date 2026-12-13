import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { feeProgressPercent, formatCents, isFullCheckClear, stageFromCertn } from "./vetting";
import { verifyCertnSignature } from "./certn";

describe("stageFromCertn", () => {
  it("clears only a complete, cleared report", () => {
    expect(stageFromCertn({ report_status: "COMPLETE", result: "CLEARED" })).toBe("clear");
    expect(stageFromCertn({ report_status: "COMPLETE", result: "REVIEW" })).toBe("needs_review");
    expect(stageFromCertn({ report_status: "COMPLETE", result: null })).toBe("needs_review");
  });

  it("keeps waiting while the Doer hasn't filled in Certn's form", () => {
    expect(
      stageFromCertn({ report_status: "ANALYZING", check_executions: [{ status: "WAITING_ON_CANDIDATE" }] })
    ).toBe("invited");
    expect(stageFromCertn({ report_status: "IN_PROGRESS", check_executions: [{ status: "IN_PROGRESS" }] })).toBe(
      "in_progress"
    );
  });
});

describe("fee helpers", () => {
  it("caps progress between 0 and 100", () => {
    expect(feeProgressPercent({ fee_cents: 2398, collected_cents: 0 })).toBe(0);
    expect(feeProgressPercent({ fee_cents: 2398, collected_cents: 1199 })).toBe(50);
    expect(feeProgressPercent({ fee_cents: 2398, collected_cents: 5000 })).toBe(100);
    expect(feeProgressPercent({ fee_cents: 0, collected_cents: 0 })).toBe(100);
  });

  it("formats cents", () => {
    expect(formatCents(2398)).toBe("$23.98");
    expect(formatCents(-5)).toBe("$0.00");
  });

  it("treats both clear stages as clear", () => {
    expect(isFullCheckClear("clear")).toBe(true);
    expect(isFullCheckClear("cleared_after_review")).toBe(true);
    expect(isFullCheckClear("needs_review")).toBe(false);
    expect(isFullCheckClear(null)).toBe(false);
  });
});

describe("verifyCertnSignature", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ id: "abc", report_status: "COMPLETE" });
  const now = 1_800_000_000;
  const sign = (t: number, b = body) => createHmac("sha256", secret).update(`${t}.${b}`).digest("hex");

  it("accepts a fresh, correct signature", () => {
    expect(verifyCertnSignature(body, `t=${now},v1=${sign(now)}`, secret, now)).toBe(true);
  });

  it("accepts when any listed signature matches", () => {
    expect(verifyCertnSignature(body, `t=${now},v1=deadbeef,v1=${sign(now)}`, secret, now)).toBe(true);
  });

  it("rejects a changed body, wrong secret, old timestamp or missing header", () => {
    expect(verifyCertnSignature(body + " ", `t=${now},v1=${sign(now)}`, secret, now)).toBe(false);
    expect(verifyCertnSignature(body, `t=${now},v1=${sign(now)}`, "other", now)).toBe(false);
    expect(verifyCertnSignature(body, `t=${now - 600},v1=${sign(now - 600)}`, secret, now)).toBe(false);
    expect(verifyCertnSignature(body, null, secret, now)).toBe(false);
    expect(verifyCertnSignature(body, `v1=${sign(now)}`, secret, now)).toBe(false);
  });
});
