import { describe, expect, it } from "vitest";
import { commissionTotals, recentMonths } from "@/domain/commission";
import { commissionSchema } from "@/validators/commission";

describe("commission", () => {
  it("adds up expected and received amounts separately, for one month or all", () => {
    const rows = [
      { amount: 5_000_000, receivedMonth: null },
      { amount: null, receivedMonth: null },
      { amount: 7_000_000, receivedMonth: "2026-12" },
      { amount: 1_000_000, receivedMonth: "2026-11" },
    ];
    expect(commissionTotals(rows, "2026-12")).toEqual({ expected: 5_000_000, receivedInMonth: 7_000_000, received: 8_000_000 });
    expect(commissionTotals(rows).receivedInMonth).toBe(8_000_000);
  });

  it("lists months in Vietnam time, across a new year", () => {
    expect(recentMonths(new Date("2026-12-31T16:59:00Z"), 2)).toEqual(["2026-12", "2026-11"]);
    expect(recentMonths(new Date("2026-12-31T17:00:00Z"), 3)).toEqual(["2027-01", "2026-12", "2026-11"]);
  });

  it("reads amounts typed with separators; blank means not entered", () => {
    expect(commissionSchema.parse("7.500.000")).toBe(7_500_000);
    expect(commissionSchema.parse("")).toBeNull();
    for (const bad of ["-1", "abc", "1000000001"]) expect(commissionSchema.safeParse(bad).success).toBe(false);
  });
});
