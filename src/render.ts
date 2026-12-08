import { parseTreeLine } from "./blocks.ts";
import { CHARS } from "./chars.ts";
import { buildTree, type TreeNode } from "./tree.ts";

export interface RenderOptions {
  branchLen?: number;
}

export interface StripOptions {
  indentSize?: number;
  tabSize?: number;
}

export interface StripResult {
  lines: string[];
  changed: boolean;
}

function renderChildren(
  nodes: TreeNode[],
  prefix: string,
  branch: string,
  contVert: string,
  contEmpty: string,
  out: string[]
): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const isLast = i === nodes.length - 1;
    const corner = isLast ? CHARS.cornLowRight : CHARS.vertRight;
    out.push(`${prefix}${corner}${branch} ${node.text}`);

    if (node.children.length > 0) {
      const nextPrefix = prefix + (isLast ? contEmpty : contVert);
      renderChildren(
        node.children,
        nextPrefix,
        branch,
        contVert,
        contEmpty,
        out
      );
    }
  }
}

/**
 * Render a forest of TreeNodes into Unicode box-drawing lines.
 */
export function renderTree(
  roots: TreeNode[],
  opts?: RenderOptions
): string[] {
  const branchLen = Math.max(1, opts?.branchLen ?? 2);
  const branch = CHARS.hor.repeat(branchLen);
  const contVert = CHARS.vert + " ".repeat(branchLen + 1);
  const contEmpty = " ".repeat(branchLen + 2);

  const out: string[] = [];

  for (const root of roots) {
    out.push(root.text);
    if (root.children.length > 0) {
      renderChildren(root.children, "", branch, contVert, contEmpty, out);
    }
  }

  return out;
}

function renderPlainNodes(
  nodes: TreeNode[],
  depth: number,
  indentUnit: string,
  out: string[]
): void {
  const prefix = indentUnit.repeat(depth);
  for (const node of nodes) {
    out.push(`${prefix}${node.text}`);
    if (node.children.length > 0) {
      renderPlainNodes(node.children, depth + 1, indentUnit, out);
    }
  }
}

/**
 * Strip Unicode box-drawing tree structure from rendered or edited tree lines,
 * rebuilding the hierarchy and restoring plain space-indented lines.
 */
export function stripTree(
  lines: string[],
  opts?: StripOptions
): StripResult {
  const indentSize = Math.max(1, opts?.indentSize ?? 4);
  const tabSize = Math.max(1, opts?.tabSize ?? indentSize);
  let hasTree = false;
  const parsedLines = [];

  for (const line of lines) {
    const parsed = parseTreeLine(line, tabSize);
    if (parsed.hasTreePrefix) {
      hasTree = true;
    }
    if (parsed.text !== "") {
      parsedLines.push({ indent: parsed.indent, text: parsed.text });
    }
  }

  if (!hasTree) {
    return { lines: [...lines], changed: false };
  }

  const roots = buildTree(parsedLines);
  const out: string[] = [];
  renderPlainNodes(roots, 0, " ".repeat(indentSize), out);

  return { lines: out, changed: true };
}
