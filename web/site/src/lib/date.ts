// PHP date() letters over WordPress's site-time text (`YYYY-MM-DD HH:MM:SS`), as date_i18n
// prints them in English (chunk 07 notes/look.md). The text is already site time: no zone
// conversion; `e`, `T`, `O`, `P` use the site's offset in minutes when given.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface Parts { y: number; m: number; d: number; h: number; i: number; s: number }

export function parseWpDate(text: string | null | undefined): Parts | null {
  const m = (text ?? "").match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const p = { y: +m[1]!, m: +m[2]!, d: +m[3]!, h: +(m[4] ?? 0), i: +(m[5] ?? 0), s: +(m[6] ?? 0) };
  if (p.y === 0) return null;
  return p;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function suffix(d: number): string {
  if (d % 100 >= 11 && d % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][d % 10] ?? "th";
}

function isoWeek(dt: Date): { week: number; year: number } {
  const d = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return { week: Math.ceil(((d.getTime() - y0.getTime()) / 86400000 + 1) / 7), year: d.getUTCFullYear() };
}

function offsetText(min: number, colon: boolean): string {
  const sign = min < 0 ? "-" : "+";
  const a = Math.abs(min);
  return `${sign}${pad(Math.floor(a / 60))}${colon ? ":" : ""}${pad(a % 60)}`;
}

/** date_i18n( $format, $date ): PHP's letters, `\x` escapes a letter. */
export function formatDate(format: string, text: string | null | undefined, offsetMinutes = 0): string {
  const p = parseWpDate(text);
  if (!p) return "";
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d, p.h, p.i, p.s));
  const w = dt.getUTCDay();
  const g = p.h % 12 === 0 ? 12 : p.h % 12;
  let out = "";
  for (let k = 0; k < format.length; k++) {
    const c = format[k]!;
    if (c === "\\") { out += format[k + 1] ?? ""; k++; continue; }
    switch (c) {
      case "d": out += pad(p.d); break;
      case "D": out += DAYS[w]!.slice(0, 3); break;
      case "j": out += p.d; break;
      case "l": out += DAYS[w]; break;
      case "N": out += w === 0 ? 7 : w; break;
      case "S": out += suffix(p.d); break;
      case "w": out += w; break;
      case "z": out += Math.floor((dt.getTime() - Date.UTC(p.y, 0, 1)) / 86400000); break;
      case "W": out += pad(isoWeek(dt).week); break;
      case "F": out += MONTHS[p.m - 1]; break;
      case "m": out += pad(p.m); break;
      case "M": out += MONTHS[p.m - 1]!.slice(0, 3); break;
      case "n": out += p.m; break;
      case "t": out += daysIn(p.y, p.m); break;
      case "L": out += isLeap(p.y) ? 1 : 0; break;
      case "o": out += isoWeek(dt).year; break;
      case "Y": out += p.y; break;
      case "y": out += pad(p.y % 100); break;
      case "a": out += p.h < 12 ? "am" : "pm"; break;
      case "A": out += p.h < 12 ? "AM" : "PM"; break;
      case "g": out += g; break;
      case "G": out += p.h; break;
      case "h": out += pad(g); break;
      case "H": out += pad(p.h); break;
      case "i": out += pad(p.i); break;
      case "s": out += pad(p.s); break;
      case "u": out += "000000"; break;
      case "v": out += "000"; break;
      case "e": case "T": out += offsetMinutes === 0 ? "UTC" : offsetText(offsetMinutes, true); break;
      case "O": out += offsetText(offsetMinutes, false); break;
      case "P": out += offsetText(offsetMinutes, true); break;
      case "Z": out += offsetMinutes * 60; break;
      case "c": out += `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.i)}:${pad(p.s)}${offsetText(offsetMinutes, true)}`; break;
      case "r": out += `${DAYS[w]!.slice(0, 3)}, ${pad(p.d)} ${MONTHS[p.m - 1]!.slice(0, 3)} ${p.y} ${pad(p.h)}:${pad(p.i)}:${pad(p.s)} ${offsetText(offsetMinutes, false)}`; break;
      case "U": out += Math.floor(dt.getTime() / 1000) - offsetMinutes * 60; break;
      default: out += c;
    }
  }
  return out;
}

/** The ISO form for <time datetime>. */
export function isoDate(text: string | null | undefined, offsetMinutes = 0): string {
  return formatDate("c", text, offsetMinutes);
}

export const monthName = (m: number) => MONTHS[m - 1] ?? "";
