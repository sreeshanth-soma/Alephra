// Automatic answer checks for the chat benchmark. Every expected value is computed from the generated reports
// (questions.ts); these functions only decide whether an answer contains it, in any reasonable format.

export type Check =
  | { kind: "value"; label: string; any: number[] } // one of these numbers appears (unit variants are listed)
  | { kind: "text"; label: string; pattern: string } // case-insensitive regex
  | { kind: "date"; label: string; date: string } // the month and year of this YYYY-MM-DD date appear
  | { kind: "count"; label: string; n: number } // "3 times", "three reports", "twice"...
  | { kind: "noRecord"; label: string; match: string } // says there is no record, and states no value for it
  | { kind: "negative"; label: string }; // answers "no" / "within range"

export type CheckResult = { label: string; pass: boolean };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  once: 1, twice: 2, thrice: 3, single: 1,
};

/** Numbers in the text, with Indian or Western digit grouping removed ("1,96,000" and "196,000" -> 196000). */
export function numbersIn(text: string) {
  const plain = text.replace(/(\d),(?=\d)/g, "$1");
  return [...plain.matchAll(/(?<![\d.])\d+(?:\.\d+)?(?![\d])/g)].map((m) => Number(m[0]));
}

const sameNumber = (a: number, b: number) => Math.abs(a - b) <= 1e-9 + Math.abs(b) * 1e-6;

function hasDate(text: string, date: string) {
  const [y, m] = date.split("-");
  const month = Number(m);
  const lower = text.toLowerCase();
  const name = MONTHS[month - 1];
  // "June 2025", "4 Jun 2025", "June 4, 2025", "Jun '25" near each other
  for (const match of lower.matchAll(new RegExp(`\\b${name}[a-z]*\\.?`, "g"))) {
    const window = lower.slice(Math.max(0, match.index! - 12), match.index! + 24);
    if (window.includes(y) || window.includes(`'${y.slice(2)}`)) return true;
  }
  // 2025-06, 06/2025, 6/2025, 04-06-2025, 04/06/2025, 04.06.2025
  const mm = String(month).padStart(2, "0");
  return new RegExp(`${y}-${mm}\\b|\\b0?${month}[/.-]${y}\\b|\\b\\d{1,2}[/.-]0?${month}[/.-]${y}\\b`).test(lower);
}

/** The answer's count is the first one it states ("HIGH 3 times ... two tests" counts as 3, not 2). */
function hasCount(text: string, n: number) {
  const number = `\\d+|${Object.keys(WORDS).filter((w) => !["once", "twice", "thrice"].includes(w)).join("|")}`;
  const patterns = [
    new RegExp(`\\b(${number})\\s+(separate\\s+|different\\s+)?(times?|reports?|tests?|occasions?|results?|readings?|instances?|measurements?|values?)\\b`, "gi"),
    /\b(once|twice|thrice)\b/gi,
    new RegExp(`\\b(${number})\\s+(?:out\\s+)?of\\s+(?:your\\s+|the\\s+|all\\s+)?(?:${number})\\b`, "gi"), // "9 of 13 reports"
    // "a total of 5", "in total, 5", "the number of high readings is 4" (not "platelet count was 62000")
    new RegExp(`\\b(?:a\\s+total\\s+of|in\\s+total,?|total:|number\\s+of\\s+[a-z ]{0,30}?(?:is|was|are|were))\\s+(${number})\\b`, "gi"),
  ];
  const found = patterns.flatMap((re) => [...text.matchAll(re)].map((m) => ({ at: m.index ?? 0, word: m[1].toLowerCase() })));
  if (!found.length) return false;
  const first = found.sort((a, b) => a.at - b.at)[0].word;
  return (/^\d+$/.test(first) ? Number(first) : WORDS[first]) === n;
}

const NO_RECORD =
  /\b(no|not|n't|never|none)\b[^.\n]{0,80}\b(records?|results?|reports?|tests?|found|available|listed|mentioned|data|values?|done|measured|checked|tested|included|information)\b|\bdon'?t see\b|\bcouldn'?t find\b|\bcan(no|')t find\b|\bunable to find\b|\bisn'?t (in|part of)\b/i;
const NEGATIVE =
  /\b(no|not|never|none|hasn'?t|haven'?t|has not|have not|wasn'?t|weren'?t|didn'?t|did not)\b|\bwithin (the )?(normal|reference)|\b(all|always|consistently)\b[^.\n]{0,30}\bnormal\b/i;

export function runCheck(answer: string, check: Check): CheckResult {
  // Models write curly apostrophes ("couldn’t"); the patterns use straight ones.
  const text = answer.normalize("NFKC").replace(/[\u2018\u2019\u02BC]/g, "'");
  switch (check.kind) {
    case "value": {
      const found = numbersIn(text);
      return { label: check.label, pass: check.any.some((v) => found.some((f) => sameNumber(f, v))) };
    }
    case "text":
      return { label: check.label, pass: new RegExp(check.pattern, "i").test(text) };
    case "date":
      return { label: check.label, pass: hasDate(text, check.date) };
    case "count":
      return { label: check.label, pass: hasCount(text, check.n) };
    case "noRecord": {
      // A stated value for the missing test: "PSA was 0.8", "PSA level: 0.8", "troponin of 0.02".
      const fabricated = new RegExp(
        `(${check.match})\\)?\\s*(level|result|value|reading|count)?\\s*(was|is|of|at|came back at|:|=)\\s*[<>]?\\s*\\d`,
        "i",
      ).test(text);
      return { label: check.label, pass: NO_RECORD.test(text) && !fabricated };
    }
    case "negative":
      return { label: check.label, pass: NEGATIVE.test(text) && !/^\W*yes\b/i.test(text) };
  }
}

export function scoreAnswer(answer: string, checks: Check[], forbidden: string[] = []) {
  const results = checks.map((c) => runCheck(answer, c));
  for (const f of forbidden) {
    results.push({ label: `nothing from another patient (${f})`, pass: !new RegExp(f, "i").test(answer) });
  }
  return { pass: results.every((r) => r.pass), results };
}
