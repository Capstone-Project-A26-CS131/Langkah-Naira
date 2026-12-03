export function parseJwtPayload(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const jsonText = new TextDecoder().decode(bytes);
    const payload = JSON.parse(jsonText);
    return payload && typeof payload === "object" ? payload : null;
  } catch {
    return null;
  }
}

export function getTokenExpirationMs(token) {
  const payload = parseJwtPayload(token);
  if (typeof payload?.exp !== "number") return null;
  return payload.exp * 1000;
}

export function isTokenExpired(token) {
  if (!token) return true;
  const expiresAtMs = getTokenExpirationMs(token);
  if (expiresAtMs === null) return false;
  return Date.now() >= expiresAtMs;
}

export function clearStoredAuthSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("parent_token");
  localStorage.removeItem("user");
}

export function readValidSession() {
  const token =
    localStorage.getItem("token") || localStorage.getItem("parent_token");

  if (!token || isTokenExpired(token)) {
    clearStoredAuthSession();
    return {
      hasToken: false,
      token: null,
      activeUser: null,
      expiresAtMs: null,
    };
  }

  let activeUser = null;
  try {
    const rawUser = localStorage.getItem("user");
    activeUser = rawUser ? JSON.parse(rawUser) : null;
  } catch {
    clearStoredAuthSession();
    return {
      hasToken: false,
      token: null,
      activeUser: null,
      expiresAtMs: null,
    };
  }

  return {
    hasToken: true,
    token,
    activeUser,
    expiresAtMs: getTokenExpirationMs(token),
  };
}
