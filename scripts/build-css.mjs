import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const labMonaco = resolve(root, "..", "lilscript", "benchmarks", "popular", "node_modules", "monaco-editor")
const localMonaco = resolve(root, "node_modules", "monaco-editor")
const monacoRoot = existsSync(resolve(localMonaco, "min/vs/editor/editor.main.css"))
  ? localMonaco
  : labMonaco
const official = resolve(monacoRoot, "min/vs/editor/editor.main.css")
if (!existsSync(official)) {
  throw new Error("monaco-editor editor.main.css not found")
}

if (process.argv.includes("--extract") || !existsSync(resolve(root, "src", "monaco-themes.generated.css"))) {
  const extracted = spawnSync(process.execPath, [resolve(root, "scripts", "extract-monaco-theme-css.mjs")], {
    cwd: root,
    stdio: "inherit",
  })
  if (extracted.status !== 0) process.exit(extracted.status ?? 1)
}

const banner =
  "/*! @itslil/monaco-editor 0.56.0 | monaco-editor 0.56.0 editor.main.css + generated themes + Lil extras | MIT */\n"
const parts = [
  banner,
  readFileSync(official, "utf8"),
  "\n",
  readFileSync(resolve(root, "src", "monaco-themes.generated.css"), "utf8"),
  "\n",
  readFileSync(resolve(root, "src", "monaco.extras.css"), "utf8"),
]
const css = parts.join("")
mkdirSync(resolve(root, "dist"), { recursive: true })
writeFileSync(resolve(root, "dist", "monaco.css"), css)

const labOut = resolve(root, "..", "lilscript", "benchmarks", "popular", "apps", "monaco", "lil", "monaco.css")
if (existsSync(dirname(labOut))) writeFileSync(labOut, css)

console.log(`wrote dist/monaco.css (${css.length} bytes) from ${official}`)
