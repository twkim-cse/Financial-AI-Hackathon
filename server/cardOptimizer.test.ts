import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("card payment optimizer", () => {
  it("assigns a utility payment to the highest eligible benefit card", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.card.optimizeSpend({
      plannedSpends: [
        { merchant: "서울도시가스", category: "utility", amount: 45000, dueDate: "9/09" },
      ],
    });

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]).toMatchObject({
      merchant: "서울도시가스",
      recommendedCard: "Mr.Life",
      expectedBenefit: 3800,
      status: "active",
    });
    expect(result.expectedSavings).toBe(3800);
  });

  it("reports no benefit when no registered card covers a category", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.card.optimizeSpend({
      plannedSpends: [
        { merchant: "해외 ATM", category: "other", amount: 30000 },
      ],
    });

    expect(result.recommendations[0]).toMatchObject({
      recommendedCard: "혜택 대상 카드 없음",
      expectedBenefit: 0,
      status: "neutral",
    });
    expect(result.expectedSavings).toBe(0);
  });
});
