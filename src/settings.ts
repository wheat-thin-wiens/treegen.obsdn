import { App, PluginSettingTab, Setting } from "obsidian";
import type TreegenPlugin from "./main";

export interface TreegenSettings {
  branchLength: number;
  tabSize: number;
}

export const DEFAULT_SETTINGS: TreegenSettings = {
  branchLength: 2,
  tabSize: 4,
};

export class TreegenSettingTab extends PluginSettingTab {
  plugin: TreegenPlugin;

  constructor(app: App, plugin: TreegenPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Branch length")
      .setDesc("Number of horizontal characters (─) used for each tree branch.")
      .addSlider((slider) =>
        slider
          .setLimits(1, 8, 1)
          .setValue(this.plugin.settings.branchLength)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.branchLength = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Tab size")
      .setDesc(
        "Visual width of tab characters when calculating line indentation."
      )
      .addSlider((slider) =>
        slider
          .setLimits(1, 8, 1)
          .setValue(this.plugin.settings.tabSize)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.tabSize = value;
            await this.plugin.saveSettings();
          })
      );
  }
}
