// The signed-in person, kept in localStorage so a reload stays signed in.
// caps: every WordPress capability the sign-in found (chunk 05). The menus and screens use it
// for layout only; the API's rules and the actions decide.

export interface Me {
  token: string;
  userId: number;
  displayName: string;
  role: string;
  caps: string[];
}

const KEY = "press.admin.me";

export function loadMe(): Me | null {
  try {
    const raw = localStorage.getItem(KEY);
    const me = raw ? (JSON.parse(raw) as Me) : null;
    // A sign-in from before capabilities existed: sign in again.
    if (me && !Array.isArray(me.caps)) { localStorage.removeItem(KEY); return null; }
    return me;
  } catch {
    return null;
  }
}

export function saveMe(me: Me | null) {
  if (me) localStorage.setItem(KEY, JSON.stringify(me));
  else localStorage.removeItem(KEY);
}

export const token = () => loadMe()?.token;

/** current_user_can for a primitive capability (layout only). */
export function can(me: Pick<Me, "caps"> | null | undefined, cap: string): boolean {
  return !!me && (me.caps.includes("*") || me.caps.includes(cap));
}
