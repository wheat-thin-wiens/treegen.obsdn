import test from "node:test";
import assert from "node:assert/strict";
import {
  findBlockAtCursor,
  findCodeBlocks,
  getVisualIndent,
  parseBlockLines,
} from "../src/blocks.ts";
import { buildTree } from "../src/tree.ts";
import { renderTree, stripTree } from "../src/render.ts";

test("findCodeBlocks parses multiple blocks including language tags and empty blocks", () => {
  const doc = [
    "```",
    "thing1",
    "    subthing1",
    "    subthing2",
    "thing2",
    "    subthing3",
    "thing3",
    "",
    "```",
    "",
    "```bash",
    "",
    "```",
  ];

  const blocks = findCodeBlocks(doc);
  assert.equal(blocks.length, 2);

  assert.equal(blocks[0].startLine, 1);
  assert.equal(blocks[0].endLine, 9);
  assert.equal(blocks[0].lang, "");
  assert.equal(blocks[0].fence, "```");
  assert.equal(blocks[0].lines.length, 7);

  assert.equal(blocks[1].startLine, 11);
  assert.equal(blocks[1].endLine, 13);
  assert.equal(blocks[1].lang, "bash");
  assert.deepEqual(blocks[1].lines, [""]);
});

test("findCodeBlocks handles nested fences and ignores unclosed blocks", () => {
  const doc = [
    "````markdown",
    "```",
    "inner",
    "```",
    "````",
    "```",
    "unclosed",
  ];

  const blocks = findCodeBlocks(doc);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].startLine, 1);
  assert.equal(blocks[0].endLine, 5);
  assert.deepEqual(blocks[0].lines, ["```", "inner", "```"]);
});

test("findBlockAtCursor locates block containing 1-based cursor line", () => {
  const doc = ["text", "```", "a", "  b", "```", "after"];
  assert.equal(findBlockAtCursor(doc, 1), null);
  assert.equal(findBlockAtCursor(doc, 2)?.startLine, 2);
  assert.equal(findBlockAtCursor(doc, 4)?.endLine, 5);
  assert.equal(findBlockAtCursor(doc, 5)?.startLine, 2);
  assert.equal(findBlockAtCursor(doc, 6), null);
});

test("getVisualIndent expands tabs according to tabSize", () => {
  assert.equal(getVisualIndent("    ", 4), 4);
  assert.equal(getVisualIndent("\t", 4), 4);
  assert.equal(getVisualIndent("  \t", 4), 4);
  assert.equal(getVisualIndent("\t\t", 2), 4);
});

test("end-to-end tree generation matches treegen.nvim output", () => {
  const doc = [
    "```",
    "thing1",
    "    subthing1",
    "    subthing2",
    "thing2",
    "    subthing3",
    "thing3",
    "",
    "```",
  ];

  const [block] = findCodeBlocks(doc);
  const parsed = parseBlockLines(block);
  const roots = buildTree(parsed);
  const rendered = renderTree(roots, { branchLen: 2 });

  assert.deepEqual(rendered, [
    "thing1",
    "├── subthing1",
    "╰── subthing2",
    "thing2",
    "╰── subthing3",
    "thing3",
  ]);
});

test("deeply nested trees and custom branchLen render properly", () => {
  const doc = [
    "```",
    "root",
    "  a",
    "    a1",
    "    a2",
    "  b",
    "    b1",
    "```",
  ];

  const [block] = findCodeBlocks(doc);
  const roots = buildTree(parseBlockLines(block));

  assert.deepEqual(renderTree(roots, { branchLen: 2 }), [
    "root",
    "├── a",
    "│   ├── a1",
    "│   ╰── a2",
    "╰── b",
    "    ╰── b1",
  ]);

  assert.deepEqual(renderTree(roots, { branchLen: 3 }), [
    "root",
    "├─── a",
    "│    ├─── a1",
    "│    ╰─── a2",
    "╰─── b",
    "     ╰─── b1",
  ]);
});

test("stripTree removes generated tree structure and restores indentation", () => {
  const rendered = [
    "root",
    "├── a",
    "│   ├── a1",
    "│   ╰── a2",
    "╰── b",
    "    ╰── b1",
  ];

  const result = stripTree(rendered, { indentSize: 4 });
  assert.equal(result.changed, true);
  assert.deepEqual(result.lines, [
    "root",
    "    a",
    "        a1",
    "        a2",
    "    b",
    "        b1",
  ]);

  const result2 = stripTree(rendered, { indentSize: 2 });
  assert.equal(result2.changed, true);
  assert.deepEqual(result2.lines, [
    "root",
    "  a",
    "    a1",
    "    a2",
    "  b",
    "    b1",
  ]);
});

test("stripTree handles custom branchLen, multiple roots, and sharp corners", () => {
  const rendered = [
    "root1",
    "├─── a",
    "│    ├─── a1",
    "│    ╰─── a2",
    "└─── b",
    "     └─── b1",
    "root2",
    "╰─── c",
  ];

  const stripped = stripTree(rendered, { indentSize: 4 });
  assert.equal(stripped.changed, true);
  assert.deepEqual(stripped.lines, [
    "root1",
    "    a",
    "        a1",
    "        a2",
    "    b",
    "        b1",
    "root2",
    "    c",
  ]);

  // Round-trip back through buildTree + renderTree
  const block = {
    startLine: 1,
    endLine: stripped.lines.length + 2,
    lang: "",
    fence: "```",
    lines: stripped.lines,
  };
  const roundTripped = renderTree(buildTree(parseBlockLines(block, 4)), {
    branchLen: 3,
  });
  assert.deepEqual(roundTripped, [
    "root1",
    "├─── a",
    "│    ├─── a1",
    "│    ╰─── a2",
    "╰─── b",
    "     ╰─── b1",
    "root2",
    "╰─── c",
  ]);
});

test("stripTree leaves plain indented text unchanged with changed=false", () => {
  const plain = ["root", "    a", "        a1", "    b"];
  const result = stripTree(plain, { indentSize: 4 });
  assert.equal(result.changed, false);
  assert.deepEqual(result.lines, plain);
});

test("regenerating an already-generated tree is idempotent", () => {
  const doc = [
    "```",
    "root",
    "├── a",
    "│   ├── a1",
    "│   ╰── a2",
    "╰── b",
    "    ╰── b1",
    "```",
  ];

  const [block] = findCodeBlocks(doc);
  const rendered = renderTree(buildTree(parseBlockLines(block, 4)), {
    branchLen: 2,
  });

  assert.deepEqual(rendered, [
    "root",
    "├── a",
    "│   ├── a1",
    "│   ╰── a2",
    "╰── b",
    "    ╰── b1",
  ]);
});

test("regenerating and stripping work cleanly after adding new child and sibling elements", () => {
  const edited = [
    "root",
    "├── a",
    "│   ├── a1",
    "│   ╰── a2",
    "│         a2_child",
    "│       a3",
    "╰── b",
    "    ╰── b1",
    "          b1_child",
    "        b2",
  ];

  const block = {
    startLine: 1,
    endLine: edited.length + 2,
    lang: "",
    fence: "```",
    lines: edited,
  };

  // Re-generating produces a clean updated tree
  const regenerated = renderTree(buildTree(parseBlockLines(block, 4)), {
    branchLen: 2,
  });
  assert.deepEqual(regenerated, [
    "root",
    "├── a",
    "│   ├── a1",
    "│   ├── a2",
    "│   │   ╰── a2_child",
    "│   ╰── a3",
    "╰── b",
    "    ├── b1",
    "    │   ╰── b1_child",
    "    ╰── b2",
  ]);

  // Removing tree structure strips both old tree bits and orphan │ bars,
  // normalizing indentation for newly added children too
  const stripped4 = stripTree(edited, { indentSize: 4, tabSize: 4 });
  assert.equal(stripped4.changed, true);
  assert.deepEqual(stripped4.lines, [
    "root",
    "    a",
    "        a1",
    "        a2",
    "            a2_child",
    "        a3",
    "    b",
    "        b1",
    "            b1_child",
    "        b2",
  ]);

  const stripped2 = stripTree(edited, { indentSize: 2, tabSize: 2 });
  assert.equal(stripped2.changed, true);
  assert.deepEqual(stripped2.lines, [
    "root",
    "  a",
    "    a1",
    "    a2",
    "      a2_child",
    "    a3",
    "  b",
    "    b1",
    "      b1_child",
    "    b2",
  ]);
});

test("tree prefix parsing preserves node text containing box-drawing characters", () => {
  const lines = ["root", "├── foo ─ bar", "╰── ──special"];
  const stripped = stripTree(lines, { indentSize: 4 });
  assert.equal(stripped.changed, true);
  assert.deepEqual(stripped.lines, ["root", "    foo ─ bar", "    ──special"]);

  const dividerOnly = ["─── divider", "    item"];
  const unchanged = stripTree(dividerOnly, { indentSize: 4 });
  assert.equal(unchanged.changed, false);
  assert.deepEqual(unchanged.lines, dividerOnly);
});
