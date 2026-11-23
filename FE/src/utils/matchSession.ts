export type MatchSession = { code: string; token: string };
const key = "pugs-arena";
export function clearMatchSession() {
  try {
    sessionStorage.removeItem("pugs-arena");
  } catch {}
  try {
    localStorage.removeItem(key);
    localStorage.removeItem("skocko-session");
  } catch {}
}
export function readMatchSession(
  invitation: string | null,
): MatchSession | null {
  // The obsolete token format is intentionally not migrated.
  try {
    localStorage.removeItem("skocko-session");
  } catch {}
  for(const storage of [()=>sessionStorage,()=>localStorage]) {
    try {
      const saved=JSON.parse(storage().getItem(key)||"null");
      if(saved && typeof saved.code==="string" && /^\d{6}$/.test(saved.code)
        && typeof saved.token==="string" && saved.token && (invitation===null||invitation===saved.code)) {
        const session={code:saved.code,token:saved.token};
        rememberMatchSession(session);
        return session;
      }
    } catch {}
  }
  // A different invitation opens its own form without destroying the token
  // needed to return to the original, possibly still-running match.
  return null;
}
export function rememberMatchSession(session: MatchSession) {
  try {
    sessionStorage.setItem("pugs-arena", JSON.stringify(session));
  } catch {}
  try {
    localStorage.setItem(key, JSON.stringify(session));
    localStorage.removeItem("skocko-session");
  } catch {}
}
