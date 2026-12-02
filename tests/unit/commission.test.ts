import { describe, expect, it } from "vitest";
import { commissionTotals } from "@/domain/commission";
import { commissionSchema } from "@/validators/commission";

describe("commission", () => {
  it("adds up expected and received amounts separately", () => {
    const at = new Date();
    expect(commissionTotals([
      { amount: 5_000_000, receivedAt: null, receivedThisMonth: false },
      { amount: null, receivedAt: null, receivedThisMonth: false },
      { amount: 7_000_000, receivedAt: at, receivedThisMonth: true },
      { amount: 1_000_000, receivedAt: at, receivedThisMonth: false },
    ])).toEqual({ expected: 5_000_000, receivedThisMonth: 7_000_000, received: 8_000_000 });
  });

  it("reads amounts typed with separators; blank means not entered", () => {
    expect(commissionSchema.parse("7.500.000")).toBe(7_500_000);
    expect(commissionSchema.parse("")).toBeNull();
    for (const bad of ["-1", "abc", "1000000001"]) expect(commissionSchema.safeParse(bad).success).toBe(false);
  });
});
