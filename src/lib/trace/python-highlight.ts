export type PyTokenKind =
  | "plain"
  | "kw"
  | "fn"
  | "str"
  | "num"
  | "bi"
  | "cmt"
  | "attr"
  | "op";

export type PyToken = {
  kind: PyTokenKind;
  text: string;
};

const KEYWORDS = new Set([
  "from",
  "import",
  "def",
  "return",
  "for",
  "in",
  "if",
  "elif",
  "else",
  "True",
  "False",
  "None",
  "as",
  "with",
  "and",
  "or",
  "not",
  "pass",
  "class",
  "lambda",
  "yield",
]);

const BUILTINS = new Set([
  "text",
  "link",
  "image",
  "paper",
  "widget",
  "metric",
  "pillar",
  "news_item",
  "role",
  "pr",
  "dict",
  "list",
  "len",
  "sum",
  "print",
  "range",
]);

/**
 * Lightweight zero-dependency Python tokenizer matching highlight.js GitHub Light / Dark classes.
 */
export function tokenizePythonLine(line: string): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;
  let expectDefName = false;

  const push = (kind: PyTokenKind, text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) {
      last.text += text;
    } else {
      tokens.push({ kind, text });
    }
  };

  while (i < line.length) {
    const ch = line[i];

    // Comment to end of line
    if (ch === "#") {
      push("cmt", line.slice(i));
      break;
    }

    // String literal (single or double, with optional f/r prefix already consumed)
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      push("str", line.slice(i, j));
      i = j;
      expectDefName = false;
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9._]/.test(line[j])) j += 1;
      push("num", line.slice(i, j));
      i = j;
      expectDefName = false;
      continue;
    }

    // Identifier / keyword / builtin / kwarg
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j += 1;
      const word = line.slice(i, j);

      // f"..." or r"..." prefix
      if ((word === "f" || word === "r") && (line[j] === '"' || line[j] === "'")) {
        push("str", word);
        i = j;
        continue;
      }

      if (expectDefName) {
        push("fn", word);
        expectDefName = false;
      } else if (KEYWORDS.has(word)) {
        push("kw", word);
        if (word === "def" || word === "class") {
          expectDefName = true;
        }
      } else if (BUILTINS.has(word)) {
        push("bi", word);
      } else if (line[j] === "(") {
        push("fn", word);
      } else if (line[j] === "=" && line[j + 1] !== "=") {
        push("attr", word);
      } else {
        push("plain", word);
      }
      i = j;
      continue;
    }

    // Operators & punctuation
    if (/[=+\-*/<>!&|:@]/.test(ch)) {
      push("op", ch);
      i += 1;
      continue;
    }

    // Whitespace & delimiters
    push("plain", ch);
    i += 1;
  }

  return tokens;
}
