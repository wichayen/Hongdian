import { type App, type Editor, FuzzySuggestModal, MarkdownRenderChild, MarkdownView, type Menu, type MenuItem, Notice, Plugin, PluginSettingTab, Setting, TFile, editorInfoField, editorLivePreviewField } from "obsidian";
import { EditorView } from "@codemirror/view";
import type { EditorState } from "@codemirror/state";
import { type Caption, DEFAULT_LABELS, addCaption, addCaptionLink, captionEdits, captionLinkEdits, newCaptionId, parseLabels } from "./captions";
import { scan } from "./headings";
import { type Edit, renameLinks, safeRenames } from "./links";
import { hideCaptionIds } from "./hideIds";
import { numberEdits } from "./numbering";
import { headingRenameFilter, headingsRenamed } from "./renameFilter";
import { OtherNoteLinks } from "./otherNotes";
import { renderBlock } from "./tinycalc/render";
import { renderGantt } from "./tinygantt/render";
import { CENTER_CLASS, alignLineOf, centerEdit, centerTableWidgets, hideAlignLines, tableAt } from "./tableAlign";

interface Settings {
  /** Links to a heading follow it when its text or number changes. */
  updateLinks: boolean;
  /** ...also the links in other notes. */
  otherNotes: boolean;
  /** Number headings also numbers captions ("Figure 1.2: ..."). */
  captions: boolean;
  /** Words that start a caption, separated by commas. */
  captionLabels: string;
  /** Live Preview hides captions' block ids. */
  hideIds: boolean;
}

const DEFAULTS: Settings = { updateLinks: true, otherNotes: true, captions: true, captionLabels: DEFAULT_LABELS, hideIds: true };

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
        if (!(file instanceof TFile)) return;
        // Leave the file untouched when none of its links change.
        const now = await this.app.vault.cachedRead(file);
        if (fn(now) !== now) await this.app.vault.process(file, fn);
      },
    });

    this.registerEditorExtension([
      headingRenameFilter({
        enabled: () => this.settings.updateLinks,
        pointsHere: (state) => this.pointsHere(noteOf(state)),
      }),
      hideCaptionIds((state) => (this.settings.hideIds && state.field(editorLivePreviewField, false) ? this.labels() : [])),
      // Centered tables (<!-- table-align: center -->): the line hidden, the table centered.
      hideAlignLines((state) => state.field(editorLivePreviewField, false) ?? false),
      centerTableWidgets,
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
    this.addCommand({
      id: "align-table-center",
      name: "Align table center",
      editorCheckCallback: (checking, editor) => this.alignTable(editor, true, checking),
    });
    this.addCommand({
      id: "align-table-left", // its name in 0.4.0: hotkeys are kept by id
      name: "Reset table align",
      editorCheckCallback: (checking, editor) => this.alignTable(editor, false, checking),
    });
    this.addRibbonIcon("list-ordered", "Number headings", () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view) this.number(view.editor, view.file?.path ?? null, false);
      else new Notice("Open a note to number its headings.");
    });
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, clicked, info) => {
        // In a table cell in Live Preview, `clicked` holds only that cell's text. The note's own
        // editor has it all, with its cursor in the same cell.
        const editor = info.editor ?? clicked;
        const labels = this.labels();
        const table = this.tableAtCursor(editor);
        if (!labels.length && !table) return;
        const fill = (to: Menu, prefix: string) => {
          if (table) {
            to.addItem((item) =>
              item
                .setTitle(`${prefix}Align table center`)
                .setIcon("align-center")
                .setDisabled(table.centered)
                .onClick(() => this.alignTable(editor, true, false)),
            );
            to.addItem((item) =>
              item
                .setTitle(`${prefix}Reset table align`)
                .setIcon("rotate-ccw")
                .setDisabled(!table.centered)
                .onClick(() => this.alignTable(editor, false, false)),
            );
            if (labels.length) to.addSeparator();
          }
          if (labels.length) this.fillCaptionMenu(to, prefix, editor, info.file?.path ?? null, labels);
        };
        menu.addItem((item: MenuItem & { setSubmenu?: () => Menu }) => {
          // Submenus work in Obsidian but are not in its documented API: without them, the items
          // go in the menu itself, with the plugin's name.
          item.setTitle("Hongdian").setIcon("list-ordered");
          if (item.setSubmenu) fill(item.setSubmenu(), "");
          else {
            item.setIsLabel(true);
            fill(menu, "Hongdian: ");
          }
        });
      }),
    );
    // Reading view: tables with <!-- table-align: center --> above them are centered.
    this.registerMarkdownPostProcessor((el, ctx) => {
      const tables = el.querySelectorAll("table");
      if (!tables.length) return;
      const info = ctx.getSectionInfo(el);
      if (!info) return;
      const lines = info.text.split("\n");
      // The section starts with the table's header (a table is a section of its own).
      if (alignLineOf(lines, info.lineStart) >= 0) tables.forEach((t) => t.addClass(CENTER_CLASS));
    });
    // TinyCalc: ```tinycalc blocks show their results, in Reading view and Live Preview.
    this.registerMarkdownCodeBlockProcessor("tinycalc", (source, el, ctx) => {
      const child = new MarkdownRenderChild(el);
      ctx.addChild(child);
      renderBlock(source, el, this.app, ctx.sourcePath, child);
    });
    // TinyGantt: ```tinygantt blocks are drawn as timelines.
    this.registerMarkdownCodeBlockProcessor("tinygantt", (source, el) => renderGantt(source, el));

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

  /** Numbers the note's headings and captions (or removes the numbers), with the links to them,
   *  in one edit. */
  private number(editor: Editor, note: string | null, remove: boolean) {
    const text = editor.getValue();
    const { headings, skip } = scan(text);
    const labels = this.labels();
    const captions = captionEdits(text, headings, skip, labels, remove);
    if (!headings.length && !captions.captions.length) {
      new Notice("No headings or captions to number.");
      return;
    }
    const { edits, after } = numberEdits(headings, remove);
    edits.push(...captions.edits);
    let renames = new Map<string, string>();
    if (this.settings.updateLinks) {
      renames = safeRenames(
        headings.map((h) => h.text),
        after,
      );
      const here = this.pointsHere(note);
      edits.push(...renameLinks(text, renames, here, skip), ...captionLinkEdits(text, captions.shown, labels, here, skip));
      // Also when nothing changed here: another note may have a new link to a caption.
      if (note && (renames.size || captions.shown.size)) this.queue(note, renames, captions.shown, labels);
    }
    if (!edits.length) {
      new Notice(remove ? "No numbers to remove." : "Numbers are up to date.");
      return;
    }
    applyTo(editor, edits);
  }

  /** The table at the cursor (its rows, or the comments above it): its header line, and whether
   *  it is centered. */
  private tableAtCursor(editor: Editor): { header: number; centered: boolean } | null {
    const text = editor.getValue();
    const at = editor.posToOffset({ line: editor.getCursor().line, ch: 0 });
    if (scan(text).skip.some(([a, b]) => at >= a && at < b)) return null; // an example in a code block
    const lines = text.split("\n");
    const header = tableAt(lines, editor.getCursor().line);
    return header < 0 ? null : { header, centered: alignLineOf(lines, header) >= 0 };
  }

  /** Centers the table at the cursor (or, `on` false, not). For a command: false when there is
   *  no such table. */
  private alignTable(editor: Editor, on: boolean, checking: boolean): boolean {
    const table = this.tableAtCursor(editor);
    if (!table || table.centered === on) return false;
    if (checking) return true;
    const edit = centerEdit(editor.getValue(), table.header, on);
    if (edit) applyTo(editor, [edit]);
    return true;
  }

  /** The words that start a caption; none when captions are turned off. */
  private labels(): string[] {
    return this.settings.captions ? parseLabels(this.settings.captionLabels) : [];
  }

  /** Adds a numbered caption at the cursor's block and puts the cursor where its title goes. The
   *  captions after it are renumbered; headings are left as they are. */
  private addCaption(editor: Editor, note: string | null, label: string) {
    const text = editor.getValue();
    const labels = this.labels();
    const links = this.settings.updateLinks;
    const added = addCaption(text, editor.posToOffset(editor.getCursor()), label, newCaptionId(text, label), labels, links ? this.pointsHere(note) : null);
    applyTo(editor, added.edits);
    editor.setCursor(editor.offsetToPos(added.cursor));
    editor.focus();
    if (note && links) this.queue(note, new Map(), added.shown, labels);
  }

  /** The right-click items: add a caption, or a link to one, for each label. */
  private fillCaptionMenu(menu: Menu, prefix: string, editor: Editor, note: string | null, labels: string[]) {
    for (const label of labels) {
      menu.addItem((item) =>
        item
          .setTitle(`${prefix}Add ${label}`)
          .setIcon(/^tab|^表/i.test(label) ? "table" : "image")
          .onClick(() => this.addCaption(editor, note, label)),
      );
    }
    menu.addSeparator();
    const captions = this.captionsOf(editor.getValue());
    for (const label of labels) {
      menu.addItem((item) =>
        item
          .setTitle(`${prefix}Add link to ${label}…`)
          .setIcon("link")
          .setDisabled(!captions.some((c) => c.label === label)) // nothing to link to yet
          .onClick(() => this.pickCaptionLink(editor, note, label)),
      );
    }
  }

  private captionsOf(text: string): Caption[] {
    const { headings, skip } = scan(text);
    return captionEdits(text, headings, skip, this.labels()).captions;
  }

  /** Lists the note's captions with this label, and links to the one chosen. */
  private pickCaptionLink(editor: Editor, note: string | null, label: string) {
    const text = editor.getValue();
    const from = editor.posToOffset(editor.getCursor("from"));
    const to = editor.posToOffset(editor.getCursor("to"));
    const all = this.captionsOf(text);
    new CaptionPicker(
      this.app,
      all.filter((c) => c.label === label),
      (caption) => {
        if (editor.getValue() !== text) {
          new Notice("The note changed meanwhile; try again.");
          return;
        }
        const labels = this.labels();
        const links = this.settings.updateLinks;
        const added = addCaptionLink(text, from, to, all.indexOf(caption), newCaptionId(text, label), labels, links ? this.pointsHere(note) : null);
        applyTo(editor, added.edits);
        editor.setCursor(editor.offsetToPos(added.cursor));
        editor.focus();
        if (note && links) this.queue(note, new Map(), added.shown, labels);
      },
    ).open();
  }

  /** Links in other notes to these renamed headings and captions are updated once typing pauses. */
  private queue(note: string, renames: Map<string, string>, captions?: Map<string, string>, labels: string[] = []) {
    if (!this.settings.otherNotes) return;
    this.others.add(note, renames);
    if (captions) this.others.addCaptions(note, captions, labels);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.updateOtherNotes(), OTHER_NOTES_DELAY);
  }

  private async updateOtherNotes() {
    const n = await this.others.flush();
    if (n) new Notice(`Updated links in ${n} other ${n === 1 ? "note" : "notes"}.`);
  }
}

/** Makes the edits as one change: one Ctrl+Z undoes them. */
function applyTo(editor: Editor, edits: Edit[]) {
  edits.sort((a, b) => a.from - b.from);
  // "set": with the cursor in a table cell in Live Preview, Obsidian holds back an edit inside that
  // cell and hands it to the cell's own editor later, where it could be lost. A "set" edit closes
  // the cell and goes straight into the note. Not plain "set": that one would not be saved.
  editor.transaction(
    { changes: edits.map((e) => ({ from: editor.offsetToPos(e.from), to: editor.offsetToPos(e.to), text: e.insert })) },
    "set.hongdian",
  );
}

/** The path of the note an editor state belongs to. */
function noteOf(state: EditorState): string | null {
  return state.field(editorInfoField, false)?.file?.path ?? null;
}

/** A searchable list of captions. */
class CaptionPicker extends FuzzySuggestModal<Caption> {
  constructor(
    app: App,
    private captions: Caption[],
    private choose: (caption: Caption) => void,
  ) {
    super(app);
    this.setPlaceholder("Link to…");
  }

  getItems() {
    return this.captions;
  }

  getItemText(c: Caption) {
    return c.title ? `${c.shown}: ${c.title}` : c.shown;
  }

  onChooseItem(c: Caption) {
    this.choose(c);
  }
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
    new Setting(containerEl)
      .setName("Number figures and tables")
      .setDesc('Number headings also numbers captions: "Figure: Title" becomes "Figure 1.1: Title".')
      .addToggle((t) =>
        t.setValue(s.captions).onChange(async (v) => {
          s.captions = v;
          await this.plugin.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName("Caption labels")
      .setDesc("Words that start a caption, separated by commas. Each is counted on its own.")
      .addText((t) =>
        t
          .setPlaceholder(DEFAULTS.captionLabels)
          .setValue(s.captionLabels)
          .onChange(async (v) => {
            s.captionLabels = v;
            await this.plugin.saveSettings();
          }),
      );
    new Setting(containerEl)
      .setName("Hide caption ids")
      .setDesc("Live Preview hides the block id (^fig-k3x9a2) at the end of a numbered caption until the cursor is on its line.")
      .addToggle((t) =>
        t.setValue(s.hideIds).onChange(async (v) => {
          s.hideIds = v;
          await this.plugin.saveSettings();
          this.app.workspace.updateOptions(); // redraw the open notes
        }),
      );
  }
}
