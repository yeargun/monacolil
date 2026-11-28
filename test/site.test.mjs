import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { describe, it } from "node:test"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const site = resolve(root, "_site")

describe("github pages artifact", () => {
  it("ships the landing page, results, and paired editors", () => {
    for (const path of [
      "index.html",
      "styles.css",
      "app.js",
      "results.json",
      ".nojekyll",
      "demos/lil/index.html",
      "demos/monaco.css",
      "demos/js/index.html",
      "demos/lil/ide.js",
      "demos/js/ide.js",
      "demos/lil/ts.worker.js",
      "demos/js/ts.worker.js",
    ]) {
      assert.equal(existsSync(resolve(site, path)), true, path)
    }
  })

  it("states the JS minifier and Lil / JS Brotli ratio", () => {
    const html = readFileSync(resolve(site, "index.html"), "utf8")
    const results = readFileSync(resolve(site, "results.json"), "utf8")
    assert.match(html, /@itslil\/monaco-editor/)
    assert.match(html, /not 100% feature parity/i)
    assert.match(html, /Vite 8 \/ Oxc/)
    assert.match(html, /esbuild/)
    assert.match(html, /Terser/)
    assert.match(html, /keepers/)
    assert.match(html, /Lil \/ JS/)
    assert.match(html, /#conversion/)
    assert.match(html, /Twelve layers/)
    assert.match(html, /string \+=/)
    assert.match(html, /import \* as monaco/)
    assert.match(html, /editor\.main\.css/)
    assert.match(html, /2KB sheet was a stub/)
    assert.match(results, /"id": "piece-tree"/)
    assert.match(results, /emptyBuf\(\) \/ concat2\(\)/)
    assert.match(results, /old 2KB lil-editor.css was a stub/)
    assert.match(results, /github\.com\/yeargun\/monacolil\/blob\/main\/src\//)
    assert.match(results, /vs\/base\/browser\/ui\/list\/rowCache\.lil/)
    const parsed = JSON.parse(results)
    assert.equal(parsed.verified.layers.length, 12)
    assert.ok(parsed.conversions.length > 900)
    assert.ok(parsed.folders.every((row) => typeof row.lilHref === "string"))
    assert.doesNotMatch(html, /suspicious/i)
    assert.doesNotMatch(results, /suspicious/i)
    assert.match(results, /LilScript Brotli-11 \/ JS Brotli-11/)
    assert.match(results, /vite\/oxc/)
    assert.match(results, /"vite": "8.2.1"/)
    assert.match(results, /"esbuild": "0.28.1"/)
    assert.match(results, /"terser": "5.50.0"/)
  })

  it("keeps official TypeScript worker on the Lil demo", () => {
    const env = readFileSync(resolve(site, "demos/lil/monaco-env.js"), "utf8")
    assert.match(env, /ts\.worker\.js/)
    const lilTs = readFileSync(resolve(site, "demos/lil/ts.worker.js"))
    const jsTs = readFileSync(resolve(site, "demos/js/ts.worker.js"))
    assert.equal(lilTs.equals(jsTs), true)
    assert.ok(lilTs.byteLength > 1_000_000)
  })
})
