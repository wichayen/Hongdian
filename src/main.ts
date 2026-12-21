import { type App, type Editor, MarkdownRenderChild, MarkdownView, Notice, Plugin, PluginSettingTab, Setting, TFile, editorInfoField } from "obsidian";
import { EditorView } from "@codemirror/view";
import type { EditorState } from "@codemirror/state";
import { scan } from "./headings";
import { renameLinks, safeRenames } from "./links";
import { numberEdits } from "./numbering";
import { headingRenameFilter, headingsRenamed } from "./renameFilter";
import { OtherNoteLinks } from "./otherNotes";
import { renderBlock } from "./tinycalc/render";

interface Settings {
  /** Links to a heading follow it when its text or number changes. */
  updateLinks: boolean;
  /** ...also the links in other notes. */
  otherNotes: boolean;
}

const DEFAULTS: Settings = { updateLinks: true, otherNotes: true };

/** How long typing must pause before links in other notes are updated. */
const OTHER_NOTES_DELAY = 1500;

export default class HongdianPlugin extends Plugin {
  settings: Settings = { ...DEFAULTS };
  private others!: OtherNoteLinks;
  private timer = 0;

  async onload() {
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };
    const cache = this.app.metadataCache;
    this.others = new OtherNoteLinks({
      linkingNotes: (path) =>
        Object.entries(cache.resolvedLinks)
          .filter(([, to]) => to[path])
          .map(([from]) => from),
      resolve: (linkpath, source) => cache.getFirstLinkpathDest(linkpath, source)?.path ?? null,
      process: async (path, fn) => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (file instanceof TFile) await this.app.vault.process(file, fn);
      },
    });

    this.registerEditorExtension([
      headingRenameFilter({
        enabled: () => this.settings.updateLinks,
        pointsHere: (state) => this.pointsHere(noteOf(state)),
      }),
      EditorView.updateListener.of((update) => {
        const note = noteOf(update.state);
        if (!note) return;
        for (const tr of update.transactions) {
          for (const e of tr.effects) if (e.is(headingsRenamed)) this.queue(note, e.value);
        }
      }),
    ]);

    this.addCommand({
      id: "number-headings",
      name: "Number headings",
      editorCallback: (editor, ctx) => this.number(editor, ctx.file?.path ?? null, false),
    });
    this.addCommand({
      id: "remove-heading-numbers",
      name: "Remove heading numbers",
      editorCallback: (editor, ctx) => this.number(editor, ctx.file?.path ?? null, true),
    });
    this.addRibbonIcon("list-ordered", "Number headings", () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view) this.number(view.editor, view.file?.path ?? null, false);
      else new Notice("Open a note to number its headings.");
    });
    // TinyCalc: ```tinycalc blocks show their results, in Reading view and Live Preview.
    this.registerMarkdownCodeBlockProcessor("tinycalc", (source, el, ctx) => {
      const child = new MarkdownRenderChild(el);
      ctx.addChild(child);
      renderBlock(source, el, this.app, ctx.sourcePath, child);
    });

    this.addSettingTab(new HongdianSettingTab(this.app, this));
  }

  onunload() {
    window.clearTimeout(this.timer);
    if (this.others.waiting) void this.others.flush();
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** Does a link's note part ("" for none) name this note? */
  private pointsHere(note: string | null) {
    return (path: string) => path === "" || (note !== null && this.app.metadataCache.getFirstLinkpathDest(path, note)?.path === note);
  }

  /** Numbers the note's headings (or removes the numbers), with the links to them, in one edit. */
  private number(editor: Editor, note: string | null, remove: boolean) {
    const text = editor.getValue();
    const { headings, skip } = scan(text);
    if (!headings.length) {
      new Notice("No headings to number.");
      return;
    }
    const { edits, after } = numberEdits(headings, remove);
    if (!edits.length) {
      new Notice(remove ? "No heading numbers to remove." : "Heading numbers are up to date.");
      return;
    }
    const renames = this.settings.updateLinks
      ? safeRenames(
          headings.map((h) => h.text),
          after,
        )
      : new Map<string, string>();
    const all = [...edits, ...renameLinks(text, renames, this.pointsHere(note), skip)].sort((a, b) => a.from - b.from);
    editor.transaction({
      changes: all.map((e) => ({ from: editor.offsetToPos(e.from), to: editor.offsetToPos(e.to), text: e.insert })),
    });
    if (note && renames.size) this.queue(note, renames);
  }

  /** Links in other notes to these renamed headings are updated once typing pauses. */
  private queue(note: string, renames: Map<string, string>) {
    if (!this.settings.otherNotes) return;
    this.others.add(note, renames);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.updateOtherNotes(), OTHER_NOTES_DELAY);
  }

  private async updateOtherNotes() {
    const n = await this.others.flush();
    if (n) new Notice(`Updated heading links in ${n} other ${n === 1 ? "note" : "notes"}.`);
  }
}

/** The path of the note an editor state belongs to. */
function noteOf(state: EditorState): string | null {
  return state.field(editorInfoField, false)?.file?.path ?? null;
}

class HongdianSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: HongdianPlugin,
  ) {
    super(app, plugin);
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    new Setting(containerEl)
      .setName("Update links when a heading changes")
      .setDesc("Links to a heading follow it when you edit its text or its number.")
      .addToggle((t) =>
        t.setValue(s.updateLinks).onChange(async (v) => {
          s.updateLinks = v;
          await this.plugin.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName("Also in other notes")
      .setDesc("Links from other notes ([[Note#Heading]]) are updated a moment after you stop typing.")
      .addToggle((t) =>
        t.setValue(s.otherNotes).onChange(async (v) => {
          s.otherNotes = v;
          await this.plugin.saveSettings();
        }),
      );
  }
}
