# Installation & Testing Guide

## 1. Prerequisites

- [Node.js](https://nodejs.org/) (v22+ recommended for running tests directly)
- [Obsidian](https://obsidian.md/) desktop app

## 2. Build the Plugin

From the `obsdn/` directory:

```bash
npm install
npm run build
```

This type-checks the TypeScript source and bundles `main.js`.

For active development with auto-rebuild on save:

```bash
npm run dev
```

## 3. Install in Obsidian

### Option A: Manual install

1. Create the plugin folder inside your vault:
   ```bash
   mkdir -p /path/to/your-vault/.obsidian/plugins/treegen
   ```
2. Copy the three required plugin files into it:
   ```bash
   cp manifest.json main.js styles.css /path/to/your-vault/.obsidian/plugins/treegen/
   ```
3. In Obsidian, open **Settings → Community plugins**:
   - Turn off **Restricted mode** if enabled.
   - Click the reload icon (or restart Obsidian).
   - Enable **Treegen**.

### Option B: Symlink for development

Instead of copying files after every build, symlink the `obsdn/` directory directly:

```bash
ln -s "$(pwd)" /path/to/your-vault/.obsidian/plugins/treegen
```

After running `npm run build` (or while `npm run dev` is running), reload the plugin in Obsidian (disable/re-enable it, or use the **Hot-Reload** community plugin).

## 4. Automated Tests

Run the unit test suite from `obsdn/`:

```bash
npm test
```

Tests live in `tests/treegen.test.mjs` and verify code block detection, nested/unclosed fences, cursor lookup, tab expansion, tree construction, and rendering output.

## 5. Manual Testing in Obsidian

1. Create or open a Markdown note and paste a sample fenced code block:

   ````markdown
   ```
   project
       src
           index.ts
           utils.ts
       README.md
   ```
   ````

2. **Test the picker command**:
   - Open the Command Palette (`Ctrl/Cmd + P`) and run **Treegen: Generate tree from code block**.
   - Confirm the modal lists the code block and displays the live tree preview.
   - Use `↑`/`↓` (or `Ctrl+N`/`Ctrl+P`) to navigate and press `Enter` (or click **Generate Tree**) to replace the code block contents.
   - Add a second code block to the note and verify that **All code blocks (2)** appears at the top of the list and previews/converts both blocks.

3. **Test the cursor command**:
   - Place the cursor inside an indented code block.
   - Run **Treegen: Generate tree in code block at cursor** from the Command Palette.
   - Verify the block converts immediately without opening the picker.

4. **Test settings**:
   - Open **Settings → Community plugins → Treegen**.
   - Adjust **Branch length** (e.g. `3`) and **Tab size**, then re-run a command to confirm the output updates accordingly.
