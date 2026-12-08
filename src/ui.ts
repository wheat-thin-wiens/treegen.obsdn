import { App, Modal, Platform } from "obsidian";
import type { CodeBlock } from "./blocks";

export interface SelectItem {
  all?: boolean;
  block?: CodeBlock;
}

export interface PickerModalOptions {
  title?: string;
  previewTitle?: string;
  confirmLabel?: string;
}

export function formatItem(item: SelectItem, total: number): string {
  if (item.all) {
    return `All code blocks (${total})`;
  }

  const b = item.block;
  if (!b) {
    return "(unknown)";
  }

  const lang = b.lang !== "" ? `[${b.lang}]` : "[plain]";
  let first = "(empty)";
  for (const line of b.lines) {
    const trimmed = line.trim();
    if (trimmed !== "") {
      first = trimmed;
      break;
    }
  }

  return `Lines ${b.startLine}-${b.endLine} ${lang} — ${first}`;
}

export class CodeBlockPickerModal extends Modal {
  private readonly items: SelectItem[];
  private readonly total: number;
  private readonly getPreview: (item: SelectItem) => string[];
  private readonly onChoice: (choice: SelectItem) => void;
  private readonly options: PickerModalOptions;

  private filteredItems: SelectItem[];
  private selectedIndex = 0;

  private listEl!: HTMLElement;
  private previewEl!: HTMLElement;
  private searchInputEl!: HTMLInputElement;

  constructor(
    app: App,
    items: SelectItem[],
    total: number,
    getPreview: (item: SelectItem) => string[],
    onChoice: (choice: SelectItem) => void,
    options: PickerModalOptions = {}
  ) {
    super(app);
    this.items = items;
    this.filteredItems = [...items];
    this.total = total;
    this.getPreview = getPreview;
    this.onChoice = onChoice;
    this.options = options;
  }

  onOpen(): void {
    const { contentEl, modalEl } = this;
    modalEl.addClass("treegen-modal");
    contentEl.empty();

    this.setTitle(this.options.title ?? "Treegen: Select Code Block");

    this.searchInputEl = contentEl.createEl("input", {
      type: "text",
      placeholder: "Filter code blocks...",
      cls: "treegen-search-input",
    });

    const bodyEl = contentEl.createDiv({ cls: "treegen-modal-body" });
    this.listEl = bodyEl.createDiv({ cls: "treegen-list" });

    const previewSection = bodyEl.createDiv({ cls: "treegen-preview-section" });
    previewSection.createDiv({
      text: this.options.previewTitle ?? "Tree Preview",
      cls: "treegen-preview-title",
    });
    this.previewEl = previewSection.createEl("pre", {
      cls: "treegen-preview-code",
    });

    const footerEl = contentEl.createDiv({ cls: "treegen-modal-footer" });
    const cancelBtn = footerEl.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    const applyBtn = footerEl.createEl("button", {
      text: this.options.confirmLabel ?? "Generate Tree",
      cls: "mod-cta",
    });
    applyBtn.addEventListener("click", () => this.confirmSelection());

    this.searchInputEl.addEventListener("input", () => {
      this.applyFilter(this.searchInputEl.value);
    });

    this.searchInputEl.addEventListener("keydown", (evt) => {
      this.handleKeydown(evt);
    });

    this.renderList();
    this.renderPreview();

    if (Platform.isMobile) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } else {
      this.searchInputEl.focus();
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private applyFilter(query: string): void {
    const q = query.trim().toLowerCase();
    if (!q) {
      this.filteredItems = [...this.items];
    } else {
      this.filteredItems = this.items.filter((item) =>
        formatItem(item, this.total).toLowerCase().includes(q)
      );
    }
    this.selectedIndex = 0;
    this.renderList();
    this.renderPreview();
  }

  private handleKeydown(evt: KeyboardEvent): void {
    if (
      evt.key === "ArrowDown" ||
      (evt.ctrlKey && (evt.key === "n" || evt.key === "j"))
    ) {
      evt.preventDefault();
      this.moveSelection(1);
    } else if (
      evt.key === "ArrowUp" ||
      (evt.ctrlKey && (evt.key === "p" || evt.key === "k"))
    ) {
      evt.preventDefault();
      this.moveSelection(-1);
    } else if (evt.key === "Enter") {
      evt.preventDefault();
      this.confirmSelection();
    }
  }

  private moveSelection(delta: number): void {
    if (this.filteredItems.length === 0) {
      return;
    }
    this.selectedIndex =
      (this.selectedIndex + delta + this.filteredItems.length) %
      this.filteredItems.length;
    this.renderList();
    this.renderPreview();
  }

  private confirmSelection(): void {
    const item = this.filteredItems[this.selectedIndex];
    if (!item) {
      return;
    }
    this.close();
    this.onChoice(item);
  }

  private renderList(): void {
    this.listEl.empty();

    if (this.filteredItems.length === 0) {
      this.listEl.createDiv({
        text: "No matching code blocks",
        cls: "treegen-list-empty",
      });
      return;
    }

    this.filteredItems.forEach((item, index) => {
      const label = formatItem(item, this.total);
      const itemEl = this.listEl.createDiv({
        text: label,
        cls: "treegen-list-item",
      });

      if (index === this.selectedIndex) {
        itemEl.addClass("is-selected");
        itemEl.scrollIntoView({ block: "nearest" });
      }

      itemEl.addEventListener("click", () => {
        this.selectedIndex = index;
        this.renderList();
        this.renderPreview();
      });

      itemEl.addEventListener("dblclick", () => {
        this.selectedIndex = index;
        this.confirmSelection();
      });
    });
  }

  private renderPreview(): void {
    const item = this.filteredItems[this.selectedIndex];
    if (!item) {
      this.previewEl.setText("");
      return;
    }
    const lines = this.getPreview(item);
    this.previewEl.setText(lines.join("\n"));
  }
}
