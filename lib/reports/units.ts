// Numbers and units on the Results pages, shared by server and client components.

/** A printed value as a number: "262099", "2,62,099", "4.8". Null for "Negative", "1+", "<0.1" and the like. */
export function toNumber(value: string): number | null {
  const s = value.trim().replace(/(\d),(?=\d{2,3}(?:\D|$))/g, "$1");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

const tidyUnit = (unit: string) =>
  unit
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[µμ]/g, "u")
    .replace(/×/g, "x")
    .replace(/³/g, "3")
    .replace(/⁶/g, "6")
    .replace(/⁹/g, "9")
    .replace(/¹²/g, "12")
    .replace(/\^/g, "")
    .replace(/^gms?(?=\/|%)/, "g") // "gm/dL", "gms/dL": Indian labs' spelling of g/dL
    .replace(/^(m?g)%$/, "$1/dl"); // "g%", "mg%": per 100 mL, so g/dL and mg/dL

/**
 * Blood counts are printed in several units for the same test (266 x10^3/µL, 2.66 lakh/cumm, 266000 /cumm).
 * Each is a multiple of "per µL" (a cumm, cmm or mm³ is a µL). Null for any other unit: those are never converted.
 */
export function countFactor(unit: string): number | null {
  const u = tidyUnit(unit).replace(/(cumm|cmm|mm3)$/, "ul");
  let m: RegExpMatchArray | null;
  if (/^(cells)?\/ul$/.test(u)) return 1;
  if (/^(thou|thousands?|k)\/ul$/.test(u)) return 1e3;
  if (/^lakhs?\/ul$/.test(u)) return 1e5;
  if (/^(mill|millions?|m)\/ul$/.test(u)) return 1e6;
  if ((m = u.match(/^x?10(3|6|9|12)\/(ul|l)$/))) return 10 ** (Number(m[1]) - (m[2] === "l" ? 6 : 0));
  return null;
}

/** "mg/dL" and "mg/dl" are the same unit. */
export const sameUnit = (a: string, b: string) => tidyUnit(a) === tidyUnit(b);

/** A printed value in another unit: the same number when the units match, converted for blood counts, else null. */
export function inUnit(value: string, from: string, to: string): number | null {
  const n = toNumber(value);
  if (n === null) return null;
  if (sameUnit(from, to)) return n;
  const a = countFactor(from), b = countFactor(to);
  return a !== null && b !== null ? Number(((n * a) / b).toPrecision(4)) : null;
}
