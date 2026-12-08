# Treegen for Obsidian

Generate Unicode tree structure diagrams from indented lists inside Markdown code blocks. Ported from `treegen.nvim`.

## Example

Input inside a code block:

````markdown
```
thing1
    subthing1
    subthing2
thing2
    subthing3
thing3
```
````

Generated output:

````markdown
```
thing1
├── subthing1
╰── subthing2
thing2
╰── subthing3
thing3
```
````

## Commands

- **Treegen: Generate tree from code block** — Opens a searchable picker listing all code blocks in the active note (plus an **All code blocks** option when multiple blocks exist) with a live tree preview.
- **Treegen: Generate tree in code block at cursor** — Converts the code block the cursor is currently inside immediately.
- **Treegen: Remove tree from code block** — Opens the code block picker to strip generated Unicode tree characters and restore plain space-indented lines.
- **Treegen: Remove tree in code block at cursor** — Strips generated tree structure from the code block at the cursor immediately.

## Settings

- **Branch length** (default `2`): Number of horizontal `─` characters in each branch.
- **Tab size** (default `4`): Visual width of tab characters when computing indentation.

## Development & Installation

```bash
npm install
npm run build
npm test
```

To install manually in an Obsidian vault, copy `manifest.json`, `main.js`, and `styles.css` into:

```
<your-vault>/.obsidian/plugins/treegen/
```

Then enable **Treegen** under **Settings → Community plugins**.
