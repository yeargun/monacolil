import { existsSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { JSDOM } from "jsdom"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const monacoRoot = [
  resolve(root, "node_modules", "monaco-editor"),
  resolve(root, "..", "lilscript", "benchmarks", "popular", "node_modules", "monaco-editor"),
].find((candidate) => existsSync(resolve(candidate, "esm/vs/editor/standalone/browser/standaloneThemeService.js")))
if (!monacoRoot) throw new Error("monaco-editor standaloneThemeService.js not found")

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
  pretendToBeVisual: true,
  url: "http://localhost/",
})
const { window } = dom
globalThis.window = window
globalThis.self = window
globalThis.document = window.document
globalThis.HTMLElement = window.HTMLElement
globalThis.Node = window.Node
globalThis.MutationObserver = window.MutationObserver
globalThis.customElements =
  window.customElements ??
  new (class {
    define() {}
    get() {
      return undefined
    }
  })()
globalThis.CSS = window.CSS ?? {
  escape(value) {
    return String(value).replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  },
}
globalThis.getComputedStyle = window.getComputedStyle.bind(window)
const matchMedia =
  window.matchMedia?.bind(window) ??
  (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }))
window.matchMedia = matchMedia
globalThis.matchMedia = matchMedia

const { StandaloneThemeService } = await import(
  pathToFileURL(resolve(monacoRoot, "esm/vs/editor/standalone/browser/standaloneThemeService.js")).href
)

const service = new StandaloneThemeService()
service.registerEditorContainer(window.document.body)

function scopeTheme(css, theme) {
  const selector = `.monaco-editor.${theme}, .monaco-diff-editor.${theme}, .monaco-component.${theme}`
  return css
    .replaceAll(".monaco-editor, .monaco-diff-editor, .monaco-component", selector)
    .replaceAll(".monaco-editor,.monaco-diff-editor,.monaco-component", selector)
    .replaceAll(/^\.(mtk\d+|mtki|mtkb|mtku|mtks)(.*)$/gm, `.monaco-editor.${theme} .$1$2`)
}

const themes = ["vs", "vs-dark", "hc-black", "hc-light"]
const blocks = [
  "/* monaco-editor 0.56.0 generated codicon contents — once */",
  service._codiconCSS,
]
for (const theme of themes) {
  service.setTheme(theme)
  blocks.push(`/* monaco-editor 0.56.0 generated theme: ${theme} */`)
  blocks.push(scopeTheme(service._themeCSS, theme))
}

const out = resolve(root, "src", "monaco-themes.generated.css")
const text = `${blocks.join("\n\n")}\n`
writeFileSync(out, text)
console.log(`wrote ${out} (${text.length} chars)`)
