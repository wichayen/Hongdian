// Copies the built plugin into hong-vault, so the vault can be opened in Obsidian to try it.
import { copyFileSync, mkdirSync } from "node:fs";

const dir = "hong-vault/.obsidian/plugins/hongdian";
mkdirSync(dir, { recursive: true });
for (const f of ["main.js", "manifest.json", "styles.css"]) copyFileSync(f, `${dir}/${f}`);
console.log(`Installed into ${dir}`);
