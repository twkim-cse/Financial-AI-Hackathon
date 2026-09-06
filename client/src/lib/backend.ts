import { getAccessToken, refreshAuthTokens } from "./auth";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/backend-api").replace(/\/$/, "");

type ApiResponse<T> = {
  success: boolean;
  data: T | null;
  message: string | null;
};

let tokenRefreshPromise: ReturnType<typeof refreshAuthTokens> | null = null;

function refreshAccessTokenOnce() {
  if (!tokenRefreshPromise) {
    tokenRefreshPromise = refreshAuthTokens().finally(() => {
      tokenRefreshPromise = null;
    });
  }
  return tokenRefreshPromise;
}

export type ConnectedCard = {
  id: number;
  organization: string;
  cardName: string;
  cardNo: string;
  cardMemberName: string;
  isActive: boolean;
};

export type CardTransaction = {
  id: number;
  approvalNo: string;
  merchantName: string;
  merchantType: string;
  category: string | null;
  amount: number;
  approvedAt: string;
};

export type CardBenefit = {
  id?: number | string;
  cardProductId?: number | string;
  cardName?: string;
  productName?: string;
  issuer?: string;
  organization?: string;
  category?: string;
  benefitName?: string;
  name?: string;
  description?: string;
  benefitType?: string;
  discountRate?: number | string;
  rate?: number | string;
  benefitAmount?: number | string;
  monthlyLimit?: number | string;
  monthlyCap?: number | string;
  minimumSpend?: number | string;
  minSpend?: number | string;
  benefitMinSpend?: number | string;
  previousMonthSpend?: number | string;
  eligibleMerchants?: string[];
};

export type MinSpendProgress = {
  required: number;
  current: number;
  remaining: number;
  achieved: boolean;
};

export type CategoryAllocation = {
  category: string;
  totalSpent: number;
  transactionCount: number;
  bestOwnedCard: string | null;
  expectedDiscount: number;
  minSpendProgress: MinSpendProgress | null;
  expiringBenefit: {
    cardName: string;
    monthlyCap: number;
    used: number;
    remaining: number;
    daysLeftInMonth: number;
  } | null;
  betterCardAvailable: {
    cardName: string;
    expectedDiscount: number;
  } | null;
};

export type Recommendation = {
  categoryAllocations: CategoryAllocation[];
  totalMissedAmount: number;
  upgradeRecommendation: {
    cardName: string;
    category: string;
    additionalDiscount: number;
  } | null;
  nextMilestone: {
    category: string;
    cardName: string;
    remaining: number;
  } | null;
  urgentExpiringBenefits: Array<{
    category: string;
    cardName: string;
    remaining: number;
    daysLeftInMonth: number;
  }>;
  aiSummary: string | null;
};

let recommendationCache: { token: string | null; value: Recommendation } | null = null;
let recommendationRequest: { token: string | null; promise: Promise<Recommendation> } | null = null;

export function invalidateRecommendationCache() {
  recommendationCache = null;
  recommendationRequest = null;
}

async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const accessToken = getAccessToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });

  if (response.status === 401 && !retried) {
    await refreshAccessTokenOnce();
    return request<T>(path, init, true);
  }

  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "서버 요청을 처리하지 못했어요.");
  }
  return payload.data as T;
}

export function getCards(includeHidden = false) {
  return request<ConnectedCard[]>(`/cards${includeHidden ? "?includeHidden=true" : ""}`);
}

export function hideCard(cardId: number) {
  return request<ConnectedCard>(`/cards/${cardId}/hide`, {
    method: "PATCH",
  }).then(result => { invalidateRecommendationCache(); return result; });
}

export function showCard(cardId: number) {
  return request<ConnectedCard>(`/cards/${cardId}/show`, {
    method: "PATCH",
  }).then(result => { invalidateRecommendationCache(); return result; });
}

export function connectCards(input: { organization: string; loginId: string; password: string }) {
  return request<{ connectedId: string; cards: ConnectedCard[] }>("/cards/connect", {
    method: "POST",
    body: JSON.stringify(input),
  }).then(result => { invalidateRecommendationCache(); return result; });
}

export function syncCard(cardId: number) {
  return request<{ syncedCount: number; totalCount: number }>(`/cards/${cardId}/sync`, {
    method: "POST",
  }).then(result => { invalidateRecommendationCache(); return result; });
}

export function getCardTransactions(cardId: number) {
  return request<CardTransaction[]>(`/cards/${cardId}/transactions`);
}

export function getBenefits(category?: string) {
  const path = category
    ? `/benefits/category/${encodeURIComponent(category)}`
    : "/benefits";
  return request<unknown>(path).then(normalizeBenefits);
}

export function getRecommendations(options: { force?: boolean } = {}) {
  const token = getAccessToken();
  if (!options.force && recommendationCache?.token === token) {
    return Promise.resolve(recommendationCache.value);
  }
  if (!options.force && recommendationRequest?.token === token) {
    return recommendationRequest.promise;
  }
  const promise = request<Recommendation>("/recommendations")
    .then(value => {
      recommendationCache = { token, value };
      return value;
    })
    .finally(() => {
      if (recommendationRequest?.promise === promise) recommendationRequest = null;
    });
  recommendationRequest = { token, promise };
  return promise;
}

function normalizeBenefits(value: unknown): CardBenefit[] {
  if (!Array.isArray(value)) return [];
  const normalized: CardBenefit[] = [];
  value.forEach(item => {
    if (!item || typeof item !== "object") return;
    const record = item as CardBenefit & { benefits?: CardBenefit[] };
    if (!Array.isArray(record.benefits)) {
      normalized.push({
        ...record,
        cardName: record.cardName ?? record.productName,
        monthlyLimit: record.monthlyLimit ?? record.monthlyCap,
        minimumSpend: record.minimumSpend ?? record.benefitMinSpend ?? record.minSpend,
      });
      return;
    }
    record.benefits.forEach(benefit => normalized.push({
        ...benefit,
        cardProductId: benefit.cardProductId ?? record.cardProductId ?? record.id,
        cardName: benefit.cardName ?? record.cardName ?? record.productName ?? record.name,
        issuer: benefit.issuer ?? record.issuer,
        organization: benefit.organization ?? record.organization,
        monthlyLimit: benefit.monthlyLimit ?? benefit.monthlyCap,
        minimumSpend: benefit.minimumSpend ?? benefit.benefitMinSpend ?? benefit.minSpend ?? record.minSpend,
      }));
  });
  return normalized;
}
