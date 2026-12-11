const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface PublicUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface SignupResponse {
  data: {
    user: PublicUser;
    token: string;
  };
}

export interface LoginResponse {
  data: {
    user: PublicUser;
    token: string;
  };
}

export interface SignupInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export async function signup(input: SignupInput): Promise<SignupResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Signup failed");
  }

  return response.json();
}

export async function login(input: LoginInput): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Login failed");
  }

  return response.json();
}

export function setToken(token: string): void {
  if (typeof window !== "undefined") {
    const isSecure = window.location.protocol === "https:";
    document.cookie = `auth_token=${token}; path=/; max-age=604800; SameSite=Lax${isSecure ? "; Secure" : ""}`;
  }
}

export function getToken(): string | null {
  if (typeof window !== "undefined") {
    const match = document.cookie.match(/auth_token=([^;]+)/);
    return match ? match[1] : null;
  }
  return null;
}

export function removeToken(): void {
  if (typeof window !== "undefined") {
    document.cookie = "auth_token=; path=/; max-age=0";
  }
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}

export async function logout(): Promise<void> {
  removeToken();
}
