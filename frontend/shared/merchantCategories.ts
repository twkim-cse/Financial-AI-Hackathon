export const MERCHANT_CATEGORY_VALUES = [
  "CAFE",
  "CONVENIENCE_STORE",
  "DELIVERY_APP",
  "PUBLIC_TRANSPORT",
  "ONLINE_SHOPPING",
  "GAS_STATION",
  "TELECOM",
  "OTT_SUBSCRIPTION",
  "UTILITIES",
  "CULTURE",
  "HOSPITAL_PHARMACY",
  "DEPARTMENT_STORE",
  "DINING",
  "MART",
  "CAFETERIA",
  "ETC",
] as const;

export type MerchantCategory = (typeof MERCHANT_CATEGORY_VALUES)[number];

export const MERCHANT_CATEGORY_LABELS: Record<MerchantCategory, string> = {
  CAFE: "카페",
  CONVENIENCE_STORE: "편의점",
  DELIVERY_APP: "배달앱",
  PUBLIC_TRANSPORT: "대중교통",
  ONLINE_SHOPPING: "온라인쇼핑",
  GAS_STATION: "주유",
  TELECOM: "통신비",
  OTT_SUBSCRIPTION: "OTT/구독",
  UTILITIES: "관리비/공과금",
  CULTURE: "영화/문화",
  HOSPITAL_PHARMACY: "병원/약국",
  DEPARTMENT_STORE: "백화점",
  DINING: "외식",
  MART: "마트/슈퍼",
  CAFETERIA: "구내식당",
  ETC: "기타",
};

export function getMerchantCategoryLabel(category: string) {
  return MERCHANT_CATEGORY_LABELS[category as MerchantCategory] ?? category;
}
