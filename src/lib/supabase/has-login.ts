/**
 * Does this browser look logged in? The login lives in a cookie the browser can read (its name starts with "sb-" and contains "-auth-token"; the proxy
 * checks the same thing on the server). Used to skip work that only matters to a logged-in shopper — like asking the server "do I have a Deal Box pass?" —
 * so an anonymous visitor (most traffic) doesn't cost a server call on every page.
 */
export function hasLoginCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c.startsWith("sb-") && c.includes("-auth-token"));
}
