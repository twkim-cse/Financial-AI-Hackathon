import { getAccessToken, refreshAuthTokens } from "./auth";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/backend-api").replace(/\/$/, "");

type ApiResponse<T> = {
  success: boolean;
  data: T | null;
  message: string | null;
};

export type ConnectedCard = {
  id: number;
  organization: string;
  cardName: string;
  cardNo: string;
  cardMemberName: string;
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
  minimumSpend?: number | string;
  previousMonthSpend?: number | string;
};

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
    await refreshAuthTokens();
    return request<T>(path, init, true);
  }

  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "서버 요청을 처리하지 못했어요.");
  }
  return payload.data as T;
}

export function getCards() {
  return request<ConnectedCard[]>("/cards");
}

export function connectCards(input: { organization: string; loginId: string; password: string }) {
  return request<{ connectedId: string; cards: ConnectedCard[] }>("/cards/connect", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function syncCard(cardId: number) {
  return request<{ syncedCount: number; totalCount: number }>(`/cards/${cardId}/sync`, {
    method: "POST",
  });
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

function normalizeBenefits(value: unknown): CardBenefit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const record = item as CardBenefit & { benefits?: CardBenefit[] };
    if (!Array.isArray(record.benefits)) return [record];
    return record.benefits.map(benefit => ({
      ...benefit,
      cardProductId: benefit.cardProductId ?? record.cardProductId ?? record.id,
      cardName: benefit.cardName ?? record.cardName ?? record.name,
      issuer: benefit.issuer ?? record.issuer,
      organization: benefit.organization ?? record.organization,
    }));
  });
}
