import { Editor, Notice, Platform, Plugin } from "obsidian";
import {
  type CodeBlock,
  findBlockAtCursor,
  findCodeBlocks,
  parseBlockLines,
} from "./blocks";
import { renderTree, stripTree, type StripResult } from "./render";
import {
  DEFAULT_SETTINGS,
  type TreegenSettings,
  TreegenSettingTab,
} from "./settings";
import { buildTree } from "./tree";
import { CodeBlockPickerModal, type SelectItem } from "./ui";

export default class TreegenPlugin extends Plugin {
  settings: TreegenSettings = { ...DEFAULT_SETTINGS };

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addCommand({
      id: "generate-tree-picker",
      name: "Generate tree from code block",
      icon: "circle-chevron-up",
      editorCallback: (editor: Editor) => {
        this.generateWithPicker(editor);
      },
    });

    this.addCommand({
      id: "generate-tree-at-cursor",
      name: "Generate tree in code block at cursor",
      icon: "list-tree",
      editorCallback: (editor: Editor) => {
        this.generateAtCursor(editor);
      },
    });

    this.addCommand({
      id: "remove-tree-picker",
      name: "Remove tree from code block",
      icon: "circle-chevron-down",
      editorCallback: (editor: Editor) => {
        this.removeWithPicker(editor);
      },
    });

    this.addCommand({
      id: "remove-tree-at-cursor",
      name: "Remove tree in code block at cursor",
      icon: "circle-x",
      editorCallback: (editor: Editor) => {
        this.removeAtCursor(editor);
      },
    });

    this.addSettingTab(new TreegenSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private renderBlock(block: CodeBlock): string[] | null {
    const parsed = parseBlockLines(block, this.settings.tabSize);
    if (parsed.length === 0) {
      return null;
    }

    const roots = buildTree(parsed);
    return renderTree(roots, { branchLen: this.settings.branchLength });
  }

  private replaceBlockContents(
    editor: Editor,
    block: CodeBlock,
    lines: string[]
  ): void {
    const openIdx = block.startLine - 1;
    const closeIdx = block.endLine - 1;
    const openLineLen = editor.getLine(openIdx).length;

    editor.replaceRange(
      `\n${lines.join("\n")}\n`,
      { line: openIdx, ch: openLineLen },
      { line: closeIdx, ch: 0 }
    );
  }

  private processBlock(editor: Editor, block: CodeBlock): boolean {
    const rendered = this.renderBlock(block);
    if (!rendered) {
      return false;
    }

    this.replaceBlockContents(editor, block, rendered);
    return true;
  }

  private stripBlock(block: CodeBlock): StripResult | null {
    const hasContent = block.lines.some((line) => line.trim() !== "");
    if (!hasContent) {
      return null;
    }

    return stripTree(block.lines, {
      indentSize: this.settings.tabSize,
      tabSize: this.settings.tabSize,
    });
  }

  private processRemoveBlock(
    editor: Editor,
    block: CodeBlock
  ): "updated" | "empty" | "unchanged" {
    const result = this.stripBlock(block);
    if (!result) {
      return "empty";
    }
    if (!result.changed) {
      return "unchanged";
    }

    this.replaceBlockContents(editor, block, result.lines);
    return "updated";
  }

  private getEditorLines(editor: Editor): string[] {
    return editor.getValue().split(/\r?\n/);
  }

  private generateWithPicker(editor: Editor): void {
    const lines = this.getEditorLines(editor);
    const found = findCodeBlocks(lines);

    if (found.length === 0) {
      new Notice("No code blocks found in note");
      return;
    }

    const items: SelectItem[] = [];
    if (found.length > 1) {
      items.push({ all: true });
    }
    for (const block of found) {
      items.push({ block });
    }

    const modal = new CodeBlockPickerModal(
      this.app,
      items,
      found.length,
      (item) => {
        if (item.all) {
          const out: string[] = [];
          for (const b of found) {
            out.push(`-- Lines ${b.startLine}-${b.endLine} --`);
            out.push(...(this.renderBlock(b) ?? ["(empty)"]));
            out.push("");
          }
          return out;
        }
        return (item.block && this.renderBlock(item.block)) || ["(empty)"];
      },
      (choice) => {
        if (choice.all) {
          for (let i = found.length - 1; i >= 0; i--) {
            this.processBlock(editor, found[i]);
          }
        } else if (choice.block) {
          this.processBlock(editor, choice.block);
        }
      }
    );

    if (Platform.isMobile) {
      editor.blur();
    }

    modal.open();
  }

  private generateAtCursor(editor: Editor): void {
    const lines = this.getEditorLines(editor);
    const cursorLine = editor.getCursor().line + 1;
    const block = findBlockAtCursor(lines, cursorLine);

    if (!block) {
      new Notice("Cursor is not inside a code block");
      return;
    }

    const updated = this.processBlock(editor, block);
    if (!updated) {
      new Notice("Code block is empty");
    }
  }

  private removeWithPicker(editor: Editor): void {
    const lines = this.getEditorLines(editor);
    const found = findCodeBlocks(lines);

    if (found.length === 0) {
      new Notice("No code blocks found in note");
      return;
    }

    const items: SelectItem[] = [];
    if (found.length > 1) {
      items.push({ all: true });
    }
    for (const block of found) {
      items.push({ block });
    }

    const modal = new CodeBlockPickerModal(
      this.app,
      items,
      found.length,
      (item) => {
        if (item.all) {
          const out: string[] = [];
          for (const b of found) {
            out.push(`-- Lines ${b.startLine}-${b.endLine} --`);
            const stripped = this.stripBlock(b);
            out.push(...(stripped ? stripped.lines : ["(empty)"]));
            out.push("");
          }
          return out;
        }
        const stripped = item.block ? this.stripBlock(item.block) : null;
        return stripped ? stripped.lines : ["(empty)"];
      },
      (choice) => {
        if (choice.all) {
          let updatedCount = 0;
          for (let i = found.length - 1; i >= 0; i--) {
            if (this.processRemoveBlock(editor, found[i]) === "updated") {
              updatedCount++;
            }
          }
          if (updatedCount === 0) {
            new Notice("No tree structure found in code blocks");
          }
        } else if (choice.block) {
          const status = this.processRemoveBlock(editor, choice.block);
          if (status === "empty") {
            new Notice("Code block is empty");
          } else if (status === "unchanged") {
            new Notice("No tree structure found in code block");
          }
        }
      },
      {
        title: "Treegen: Remove Tree from Code Block",
        previewTitle: "Result Preview",
        confirmLabel: "Remove Tree",
      }
    );

    if (Platform.isMobile) {
      editor.blur();
    }

    modal.open();
  }

  private removeAtCursor(editor: Editor): void {
    const lines = this.getEditorLines(editor);
    const cursorLine = editor.getCursor().line + 1;
    const block = findBlockAtCursor(lines, cursorLine);

    if (!block) {
      new Notice("Cursor is not inside a code block");
      return;
    }

    const status = this.processRemoveBlock(editor, block);
    if (status === "empty") {
      new Notice("Code block is empty");
    } else if (status === "unchanged") {
      new Notice("No tree structure found in code block");
    }
  }
}
