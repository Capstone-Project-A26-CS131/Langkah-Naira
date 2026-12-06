export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

export function getAuthToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("token") || localStorage.getItem("parent_token") || "";
}

export function getAuthConfig(token = getAuthToken()) {
  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
}
