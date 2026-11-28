import { bootMonaco } from "../dist/monaco.raw.js"
import { attachTypescript } from "../src/ts-language/attach-typescript.js"

function slash(href) {
  return href.endsWith("/") ? href : `${href}/`
}

function inferredWorkerBase() {
  try {
    if (typeof import.meta.url === "string" && import.meta.url) {
      return new URL("./workers/", import.meta.url).href
    }
  } catch {
    // IIFE bundles may not have import.meta.url
  }
  if (typeof document !== "undefined") {
    const scripts = document.getElementsByTagName("script")
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src
      if (src && /monaco\.(umd|esm|cjs)\.js(?:[?#]|$)/.test(src)) {
        return new URL("./workers/", src).href
      }
    }
  }
  if (typeof globalThis.location?.href === "string" && globalThis.location.href) {
    return new URL("./workers/", globalThis.location.href).href
  }
  return "http://localhost/workers/"
}

function workerFile(label) {
  return label === "json"
    ? "json.worker.js"
    : label === "css" || label === "scss" || label === "less"
      ? "css.worker.js"
      : label === "html" || label === "handlebars" || label === "razor"
        ? "html.worker.js"
        : label === "typescript" || label === "javascript"
          ? "ts.worker.js"
          : "editor.worker.js"
}

export function configureWorkers(baseHrefOrGetWorker) {
  if (typeof baseHrefOrGetWorker === "function") {
    globalThis.MonacoEnvironment = { getWorker: baseHrefOrGetWorker }
    return
  }
  const base = slash(baseHrefOrGetWorker ?? inferredWorkerBase())
  globalThis.MonacoEnvironment = {
    getWorker(_id, label) {
      const file = workerFile(label)
      return new Worker(new URL(file, base), { name: String(label ?? file) })
    },
  }
}

configureWorkers()

export function createMonaco() {
  const api = bootMonaco()
  api.configureWorkers = configureWorkers
  globalThis.monaco = api
  globalThis.__lilEditor = true
  return api
}

const monaco = createMonaco()
const ready = attachTypescript(monaco)
monaco.ready = ready

export const editor = monaco.editor
export const languages = monaco.languages
export const Uri = monaco.Uri
export const MarkerSeverity = monaco.MarkerSeverity
export const KeyMod = monaco.KeyMod
export const CompletionItemKind = monaco.CompletionItemKind

export { monaco, ready, bootMonaco, attachTypescript }
export default monaco
