export type PyTokenKind =
  | "plain"
  | "kw"
  | "decl"
  | "fn"
  | "type"
  | "deco"
  | "str"
  | "num"
  | "bi"
  | "cmt"
  | "attr"
  | "op"
  | "punc";

export type PyToken = {
  kind: PyTokenKind;
  text: string;
};

const DECL_KEYWORDS = new Set(["def", "class"]);

const FLOW_KEYWORDS = new Set([
  "from",
  "import",
  "return",
  "for",
  "in",
  "if",
  "elif",
  "else",
  "as",
  "with",
  "and",
  "or",
  "not",
  "pass",
  "lambda",
  "yield",
]);

const CONST_KEYWORDS = new Set(["True", "False", "None"]);

const TYPE_NAMES = new Set([
  "str",
  "int",
  "float",
  "bool",
  "list",
  "dict",
  "tuple",
  "Profile",
  "Paper",
  "Portfolio",
  "NaiwaAvatar",
  "WorldModelLab",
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
  "len",
  "sum",
  "print",
  "range",
]);

/**
 * Fine-grained zero-dependency Python 3.12 tokenizer with Shiki / GitHub-inspired token classes:
 * distinguishes decorators, declarations, type hints, kwargs, builtins, strings, comments, operators, and punctuation.
 */
export function tokenizePythonLine(line: string): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;
  let expectDefName = false;
  let afterArrow = false;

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

    // Decorator (@trace.section(...))
    if (ch === "@" && (i === 0 || /^\s+$/.test(line.slice(0, i)))) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_.]/.test(line[j])) j += 1;
      push("deco", line.slice(i, j));
      i = j;
      continue;
    }

    // Return arrow `->`
    if (ch === "-" && line[i + 1] === ">") {
      push("op", "->");
      afterArrow = true;
      i += 2;
      continue;
    }

    // Triple-quoted or single-line string literal
    if (ch === '"' || ch === "'") {
      const triple = line.slice(i, i + 3) === ch.repeat(3);
      if (triple) {
        const closeIdx = line.indexOf(ch.repeat(3), i + 3);
        const end = closeIdx === -1 ? line.length : closeIdx + 3;
        push("str", line.slice(i, end));
        i = end;
        continue;
      }
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === ch) {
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

    // Identifier / keyword / type / builtin / kwarg
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j += 1;
      const word = line.slice(i, j);

      if ((word === "f" || word === "r") && (line[j] === '"' || line[j] === "'")) {
        push("str", word);
        i = j;
        continue;
      }

      if (expectDefName) {
        push("fn", word);
        expectDefName = false;
      } else if (DECL_KEYWORDS.has(word)) {
        push("decl", word);
        expectDefName = true;
      } else if (FLOW_KEYWORDS.has(word)) {
        push("kw", word);
      } else if (CONST_KEYWORDS.has(word)) {
        push("num", word);
      } else if (TYPE_NAMES.has(word) || afterArrow) {
        push("type", word);
        if (line[j] !== "[" && line[j] !== ".") {
          afterArrow = false;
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

    // Comparison / assignment operators
    if (ch === "=" || ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "<" || ch === ">" || ch === "!") {
      if (line.slice(i, i + 2) === "==" || line.slice(i, i + 2) === "!=" || line.slice(i, i + 2) === "<=" || line.slice(i, i + 2) === ">=") {
        push("op", line.slice(i, i + 2));
        i += 2;
      } else {
        push("op", ch);
        i += 1;
      }
      continue;
    }

    // Quiet punctuation: (), [], {}, :, ., ,
    if (/[()[\]{}:.,]/.test(ch)) {
      if (ch === ":") afterArrow = false;
      push("punc", ch);
      i += 1;
      continue;
    }

    push("plain", ch);
    i += 1;
  }

  return tokens;
}
