import type { TreeLine } from "./blocks";

export interface TreeNode {
  text: string;
  children: TreeNode[];
}

/**
 * Build a forest of TreeNodes from indented lines using a monotonic stack.
 */
export function buildTree(lines: TreeLine[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const stack: Array<{ indent: number; node: TreeNode }> = [];

  for (const item of lines) {
    const node: TreeNode = {
      text: item.text,
      children: [],
    };

    while (stack.length > 0 && stack[stack.length - 1].indent >= item.indent) {
      stack.pop();
    }

    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].node.children.push(node);
    }

    stack.push({ indent: item.indent, node });
  }

  return roots;
}
