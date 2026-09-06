const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/backend-api").replace(/\/$/, "");

const ACCESS_TOKEN_KEY = "cardcheck_access_token";
const REFRESH_TOKEN_KEY = "cardcheck_refresh_token";
const USER_KEY = "cardcheck_user";

type ApiResponse<T> = { success: boolean; data: T | null; message: string | null };

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
};

export type RegisteredUser = { id: number; email: string; name: string };
export type AuthUser = Pick<RegisteredUser, "id" | "email" | "name">;

async function post<T>(path: string, body?: unknown, accessToken?: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "서버 요청을 처리하지 못했어요.");
  }
  return payload.data as T;
}

export function registerUser(input: { email: string; password: string; name: string }) {
  return post<RegisteredUser>("/auth/register", input);
}

export function loginUser(input: { email: string; password: string }) {
  return post<AuthTokens>("/auth/login", input);
}

export function saveAuthTokens(tokens: AuthTokens) {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function saveAuthUser(user: AuthUser) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getAuthUser(): AuthUser | null {
  const stored = localStorage.getItem(USER_KEY);
  if (!stored) return null;
  try {
    const user = JSON.parse(stored) as Partial<AuthUser>;
    if (typeof user.email !== "string" || typeof user.name !== "string") return null;
    return {
      id: typeof user.id === "number" ? user.id : 0,
      email: user.email,
      name: user.name,
    };
  } catch {
    return null;
  }
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export async function refreshAuthTokens() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error("로그인이 만료됐어요.");
  const tokens = await post<AuthTokens>("/auth/refresh", { refreshToken });
  saveAuthTokens(tokens);
  return tokens;
}

export function isLoggedIn() {
  return Boolean(getAccessToken());
}

export async function logoutUser() {
  const accessToken = getAccessToken();
  try {
    if (accessToken) await post<unknown>("/auth/logout", undefined, accessToken);
  } finally {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}
