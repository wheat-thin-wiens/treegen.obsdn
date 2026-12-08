import { CHARS } from "./chars.ts";

export interface CodeBlock {
  /** 1-based line number of the opening fence */
  startLine: number;
  /** 1-based line number of the closing fence */
  endLine: number;
  /** Language tag after the opening fence */
  lang: string;
  /** Opening fence sequence (e.g. "```") */
  fence: string;
  /** Lines inside the code block */
  lines: string[];
}

export interface TreeLine {
  /** Visual indent width before the first non-whitespace character */
  indent: number;
  /** Trimmed line content */
  text: string;
}

export interface ParsedLine extends TreeLine {
  /** Whether the line started with Unicode box-drawing tree characters */
  hasTreePrefix: boolean;
}

const FENCE_RE = /^\s*(```+)(.*)$/;
const TREE_LINE_RE = new RegExp(
  `^(?:([ \\t\\u00a0${CHARS.vert}]*[${CHARS.vertRight}${CHARS.cornLowRight}└]${CHARS.hor}+[ \\t\\u00a0]*)|([ \\t\\u00a0]*${CHARS.vert}[ \\t\\u00a0${CHARS.vert}]*)|([ \\t\\u00a0]*))(.*?)\\s*$`
);

/**
 * Compute visual display width of leading whitespace, expanding tabs to tabSize.
 */
export function getVisualIndent(whitespace: string, tabSize = 4): number {
  const size = Math.max(1, tabSize);
  let col = 0;
  for (const ch of whitespace) {
    if (ch === "\t") {
      col += size - (col % size);
    } else {
      col += 1;
    }
  }
  return col;
}

/**
 * Find all closed fenced code blocks in an array of document lines.
 */
export function findCodeBlocks(lines: string[]): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  let current: {
    startLine: number;
    lang: string;
    fence: string;
    lines: string[];
  } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;
    const match = FENCE_RE.exec(line);

    if (match) {
      const fence = match[1];
      const lang = match[2];

      if (!current) {
        current = {
          startLine: lineNumber,
          lang: lang.trim(),
          fence,
          lines: [],
        };
      } else if (fence.length >= current.fence.length && lang.trim() === "") {
        blocks.push({
          ...current,
          endLine: lineNumber,
        });
        current = null;
      } else {
        current.lines.push(line);
      }
    } else if (current) {
      current.lines.push(line);
    }
  }

  return blocks;
}

/**
 * Find the code block containing a 1-based cursor line number.
 */
export function findBlockAtCursor(
  lines: string[],
  cursorLine: number
): CodeBlock | null {
  for (const block of findCodeBlocks(lines)) {
    if (cursorLine >= block.startLine && cursorLine <= block.endLine) {
      return block;
    }
  }
  return null;
}

/**
 * Parse a single line into visual indent (treating leading Unicode tree
 * prefixes as indentation), trimmed text, and whether a tree prefix was present.
 */
export function parseTreeLine(line: string, tabSize = 4): ParsedLine {
  const match = TREE_LINE_RE.exec(line);
  if (!match) {
    return { indent: 0, text: line.trim(), hasTreePrefix: false };
  }

  const treePrefix = match[1] ?? match[2];
  const prefix = treePrefix ?? match[3] ?? "";
  const text = match[4];

  return {
    indent: getVisualIndent(prefix, tabSize),
    text,
    hasTreePrefix: treePrefix !== undefined,
  };
}

/**
 * Parse non-empty lines of a code block into visual indent + trimmed text.
 * Existing Unicode tree prefixes are treated as indentation so generated or
 * partially edited trees can be re-parsed cleanly.
 */
export function parseBlockLines(block: CodeBlock, tabSize = 4): TreeLine[] {
  const result: TreeLine[] = [];

  for (const line of block.lines) {
    const parsed = parseTreeLine(line, tabSize);
    if (parsed.text !== "") {
      result.push({
        indent: parsed.indent,
        text: parsed.text,
      });
    }
  }

  return result;
}
