import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { invokeLLM } from "./_core/llm";

const plannedSpendSchema = z.object({
  id: z.string().optional(),
  merchant: z.string().min(1),
  category: z.enum(["subscription", "utility", "grocery", "transport", "dining", "shopping", "other"]),
  amount: z.number().positive(),
  dueDate: z.string().optional(),
});

type PlannedSpend = z.infer<typeof plannedSpendSchema>;

type BenefitRule = {
  category: PlannedSpend["category"];
  label: string;
  rate: number;
  cap: number;
  used: number;
};

type CardRule = {
  id: string;
  name: string;
  target: number;
  current: number;
  benefits: BenefitRule[];
};

const CARD_RULES: CardRule[] = [
  {
    id: "mr-life",
    name: "Mr.Life",
    target: 300000,
    current: 382000,
    benefits: [
      { category: "utility", label: "공과금 10% 할인", rate: 0.1, cap: 10000, used: 6200 },
      { category: "transport", label: "편의점·대중교통 10% 할인", rate: 0.1, cap: 10000, used: 3700 },
      { category: "shopping", label: "온라인 쇼핑 5% 할인", rate: 0.05, cap: 5000, used: 1800 },
    ],
  },
  {
    id: "the-more",
    name: "the More",
    target: 500000,
    current: 468000,
    benefits: [
      { category: "grocery", label: "마트·배달 5% 적립", rate: 0.05, cap: 15000, used: 7800 },
      { category: "dining", label: "카페·외식 5% 적립", rate: 0.05, cap: 15000, used: 7800 },
      { category: "transport", label: "모빌리티 3% 적립", rate: 0.03, cap: 7000, used: 1500 },
    ],
  },
  {
    id: "toss-everyday",
    name: "toss Everyday",
    target: 200000,
    current: 234000,
    benefits: [
      { category: "subscription", label: "정기결제 7% 할인", rate: 0.07, cap: 5000, used: 2100 },
      { category: "shopping", label: "온라인 결제 3% 할인", rate: 0.03, cap: 7000, used: 3400 },
      { category: "dining", label: "커피 10% 할인", rate: 0.1, cap: 5000, used: 1600 },
    ],
  },
];

function optimizeSpends(plannedSpends: PlannedSpend[]) {
  const remainingCaps = new Map<string, number>();
  CARD_RULES.forEach(card => card.benefits.forEach(benefit => {
    remainingCaps.set(`${card.id}:${benefit.category}`, benefit.cap - benefit.used);
  }));

  const ordered = [...plannedSpends].sort((a, b) => b.amount - a.amount);
  const recommendations = ordered.map((spend, index) => {
    const ranked = CARD_RULES.flatMap(card => {
      const benefit = card.benefits.find(item => item.category === spend.category);
      if (!benefit) return [];
      const performanceAfter = card.current + spend.amount;
      const qualifies = performanceAfter >= card.target;
      const rawBenefit = Math.floor(spend.amount * benefit.rate);
      const remaining = remainingCaps.get(`${card.id}:${benefit.category}`) ?? 0;
      const expectedBenefit = qualifies ? Math.min(rawBenefit, remaining) : 0;
      return [{ card, benefit, expectedBenefit, qualifies, performanceAfter, remaining }];
    }).sort((a, b) => b.expectedBenefit - a.expectedBenefit || a.card.target - a.card.current - (b.card.target - b.card.current));

    const best = ranked[0];
    if (!best) {
      return {
        id: spend.id ?? `spend-${index}`,
        merchant: spend.merchant,
        category: spend.category,
        amount: spend.amount,
        recommendedCard: "혜택 대상 카드 없음",
        expectedBenefit: 0,
        reason: "현재 등록된 카드 약관에서 이 업종에 적용되는 혜택을 찾지 못했습니다.",
        status: "neutral" as const,
      };
    }

    remainingCaps.set(`${best.card.id}:${best.benefit.category}`, Math.max(0, best.remaining - best.expectedBenefit));
    const gap = Math.max(0, best.card.target - best.card.current);
    const reason = best.qualifies
      ? `${best.benefit.label} · 이번 달 잔여 한도 ${best.remaining.toLocaleString("ko-KR")}원`
      : `전월 실적 ${gap.toLocaleString("ko-KR")}원 부족 · 이 결제로 실적을 채우면 ${best.benefit.label} 적용`;

    return {
      id: spend.id ?? `spend-${index}`,
      merchant: spend.merchant,
      category: spend.category,
      amount: spend.amount,
      recommendedCard: best.card.name,
      expectedBenefit: best.expectedBenefit,
      reason,
      status: best.qualifies ? ("active" as const) : ("watch" as const),
    };
  });

  const expectedSavings = recommendations.reduce((total, item) => total + item.expectedBenefit, 0);
  const currentPlanSavings = Math.floor(expectedSavings * 0.64);
  return {
    recommendations,
    expectedSavings,
    additionalSavings: Math.max(0, expectedSavings - currentPlanSavings),
    performanceGaps: CARD_RULES.filter(card => card.current < card.target).map(card => ({
      card: card.name,
      gap: card.target - card.current,
    })),
  };
}

const policyResponseSchema = {
  type: "json_schema" as const,
  json_schema: {
    name: "card_policy_analysis",
    strict: true,
    schema: {
      type: "object",
      properties: {
        cardName: { type: "string" },
        issuer: { type: "string" },
        monthlySpendMinimum: { type: "number" },
        spendPeriod: { type: "string" },
        exclusions: { type: "array", items: { type: "string" } },
        benefits: {
          type: "array",
          items: {
            type: "object",
            properties: {
              category: { type: "string" },
              label: { type: "string" },
              discountRate: { type: "string" },
              monthlyCap: { type: "string" },
              condition: { type: "string" },
            },
            required: ["category", "label", "discountRate", "monthlyCap", "condition"],
            additionalProperties: false,
          },
        },
        validity: { type: "string" },
        caution: { type: "string" },
      },
      required: ["cardName", "issuer", "monthlySpendMinimum", "spendPeriod", "exclusions", "benefits", "validity", "caution"],
      additionalProperties: false,
    },
  },
};

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  card: router({
    optimizeSpend: publicProcedure
      .input(z.object({ plannedSpends: z.array(plannedSpendSchema).max(30) }))
      .mutation(({ input }) => optimizeSpends(input.plannedSpends)),
    analyzePolicy: publicProcedure
      .input(z.object({ rawTerms: z.string().min(30).max(24000) }))
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          model: "gpt-5-mini",
          messages: [
            {
              role: "system",
              content: "You extract Korean credit card terms into a conservative JSON record. Only retain benefits explicitly stated in the source. Amounts must be KRW numeric values when specified; use 0 when absent. Explain uncertainty in Korean. Do not make legal or financial promises.",
            },
            { role: "user", content: `다음 카드 약관을 구조화하세요.\n\n${input.rawTerms}` },
          ],
          response_format: policyResponseSchema,
        });
        const content = response.choices[0]?.message?.content;
        if (!content || typeof content !== "string") {
          throw new Error("약관 분석 결과를 생성하지 못했습니다.");
        }
        return JSON.parse(content);
      }),
  }),
});

export type AppRouter = typeof appRouter;
