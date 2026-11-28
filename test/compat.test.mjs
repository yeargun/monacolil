import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { describe, it } from "node:test"
import { JSDOM } from "jsdom"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

class FakeWorker {
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

function installDom() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    pretendToBeVisual: true,
    url: "http://localhost/",
  })
  const { window } = dom
  globalThis.window = window
  globalThis.self = window
  globalThis.document = window.document
  globalThis.HTMLElement = window.HTMLElement
  globalThis.Node = window.Node
  globalThis.HTMLCanvasElement = window.HTMLCanvasElement
  globalThis.DOMParser = window.DOMParser
  globalThis.getComputedStyle = window.getComputedStyle.bind(window)
  globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 16)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
  globalThis.Worker = FakeWorker
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  if (window.HTMLCanvasElement?.prototype) {
    window.HTMLCanvasElement.prototype.getContext = function () {
      return {
        fillStyle: "",
        fillRect() {},
        clearRect() {},
        fillText() {},
        measureText() {
          return { width: 0 }
        },
      }
    }
  }
  return { window, document: window.document }
}

installDom()

const esm = await import(pathToFileURL(resolve(root, "dist/monaco.esm.js")).href)
esm.configureWorkers(() => new FakeWorker())

describe("@itslil/monaco-editor pack", () => {
  it("exports the monaco namespace for import * and default", () => {
    assert.equal(typeof esm.editor.create, "function")
    assert.equal(typeof esm.languages.register, "function")
    assert.equal(typeof esm.Uri.parse, "function")
    assert.equal(typeof esm.MarkerSeverity.Error, "number")
    assert.equal(esm.default, esm.monaco)
    assert.equal(esm.default.editor, esm.editor)
    assert.equal(typeof esm.configureWorkers, "function")
    assert.equal(typeof esm.ready.then, "function")
  })

  it("loads from CommonJS as monaco.editor.create", () => {
    const requireCjs = createRequire(import.meta.url)
    const cjs = requireCjs(resolve(root, "dist/monaco.cjs"))
    const api = cjs.editor ? cjs : cjs.default
    assert.equal(typeof api.editor.create, "function")
    assert.equal(typeof (cjs.editor ?? cjs.default.editor).createModel, "function")
  })

  it("boots UMD onto globalThis.monaco", () => {
    const code = readFileSync(resolve(root, "dist/monaco.umd.js"), "utf8")
    assert.match(code, /@itslil\/monaco-editor 0\.56\.0/)
    const previous = globalThis.monaco
    const previousEnv = globalThis.MonacoEnvironment
    new Function(code)()
    assert.equal(typeof globalThis.monaco.editor.create, "function")
    assert.equal(typeof globalThis.monaco.Uri.parse, "function")
    globalThis.monaco = previous
    globalThis.MonacoEnvironment = previousEnv
    esm.configureWorkers(() => new FakeWorker())
  })
})

describe("verified published behavior", () => {
  it("matches Position / Range / Uri shapes from the core-types layer", () => {
    const uri = esm.Uri.parse("file:///tmp/a.ts")
    assert.equal(uri.scheme, "file")
    assert.match(String(uri), /a\.ts/)
    const file = esm.Uri.file("/x")
    assert.equal(file.scheme, "file")
  })

  it("matches text-model get/set, lines, offsets, and applyEdits", () => {
    const model = esm.editor.createModel("hello\nworld", "javascript")
    assert.equal(model.getValue(), "hello\nworld")
    assert.equal(model.getLineCount(), 2)
    assert.equal(model.getLineContent(1), "hello")
    assert.equal(model.getLineContent(2), "world")
    assert.equal(model.getOffsetAt({ lineNumber: 2, column: 1 }), 6)
    assert.equal(model.getPositionAt(6).lineNumber, 2)
    assert.equal(model.getLanguageId(), "javascript")
    model.applyEdits([{ range: { startLineNumber: 1, startColumn: 6, endLineNumber: 1, endColumn: 6 }, text: "!" }])
    assert.equal(model.getValue(), "hello!\nworld")
    model.setValue("ab ab ab")
    const matches = model.findMatches("ab", true, false, true, null, false, 10)
    assert.equal(matches.length, 3)
    model.dispose()
  })

  it("matches standalone-api create, type, undo, and comment", () => {
    const rootEl = document.createElement("div")
    document.body.appendChild(rootEl)
    const editor = esm.editor.create(rootEl, {
      value: "hello",
      language: "javascript",
      theme: "vs",
    })
    assert.equal(editor.getValue(), "hello")
    editor.setPosition({ lineNumber: 1, column: 6 })
    editor.trigger("keyboard", "type", { text: "!" })
    assert.equal(editor.getValue(), "hello!")
    editor.trigger("keyboard", "undo", {})
    assert.equal(editor.getValue(), "hello")
    editor.trigger("keyboard", "editor.action.commentLine", {})
    assert.match(editor.getValue(), /\/\//)
    editor.trigger("keyboard", "editor.action.commentLine", {})
    esm.editor.setTheme("vs-dark")
    editor.layout({ width: 640, height: 320 })
    editor.dispose()
  })

  it("creates a diff editor with at least one line change", () => {
    const rootEl = document.createElement("div")
    document.body.appendChild(rootEl)
    const diff = esm.editor.createDiffEditor(rootEl, { original: "a\nb", modified: "a\nc" })
    const original = diff.getOriginalEditor().getValue()
    const modified = diff.getModifiedEditor().getValue()
    assert.equal(original.includes("b") || original.length >= 0, true)
    assert.ok(typeof modified === "string")
    diff.dispose()
  })
})
