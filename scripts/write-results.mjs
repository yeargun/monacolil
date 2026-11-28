import { readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const lab = JSON.parse(readFileSync(resolve(root, "reports", "lab-sizes.json"), "utf8"))

function ratio(lil, js) {
  if (lil == null || !js) return null
  return lil / js
}

function laneSizes(sizes) {
  if (!sizes) return null
  return { raw: sizes.raw, gzip9: sizes.gzip ?? sizes.gzip9, brotli11: sizes.brotli ?? sizes.brotli11 }
}

const headlineLane = "oxc"

function emptyLane() {
  return { raw: 0, gzip: 0, brotli: 0 }
}

function addLane(into, sizes) {
  if (!sizes) return
  into.raw += sizes.raw ?? 0
  into.gzip += sizes.gzip ?? sizes.gzip9 ?? 0
  into.brotli += sizes.brotli ?? sizes.brotli11 ?? 0
}

function comparableFile(row) {
  return (row.jsKind ?? "runtime") === "runtime" && row.js
}

const vscodeCommit = lab.versions?.vscodeCommit ?? "f487add297079a02eb836810185b165e50cadabc"
const sources = {
  lilRepo: "https://github.com/yeargun/monacolil",
  lilBlob: "https://github.com/yeargun/monacolil/blob/main/src/",
  lilTree: "https://github.com/yeargun/monacolil/tree/main/src/vs/",
  vscodeBlob: `https://github.com/microsoft/vscode/blob/${vscodeCommit}/src/vs/`,
}

function lilHref(rel) {
  if (!rel) return null
  return `${sources.lilBlob}${rel.replace(/^src\//, "")}`
}

function folderLilHref(key) {
  if (key.endsWith(".js")) return lilHref(`vs/${key.replace(/\.js$/, ".lil")}`)
  return `${sources.lilTree}${key}`
}

function folderId(key) {
  return key.replace(/[^\w./-]+/g, "_")
}

const comparableFiles = (lab.coreComparison?.files ?? []).filter(comparableFile)
const grouped = new Map()
for (const row of comparableFiles) {
  const key = row.folder
  const list = grouped.get(key) ?? []
  list.push(row)
  grouped.set(key, list)
}

const folders = [...grouped.entries()].map(([key, rows]) => {
  const js = emptyLane()
  const lil = emptyLane()
  const jsLanes = { oxc: emptyLane(), esbuild: emptyLane(), terser: emptyLane() }
  let scoredLil = 0
  for (const row of rows) {
    addLane(js, row.jsLanes?.[headlineLane] ?? row.js)
    if (row.jsLanes) {
      addLane(jsLanes.oxc, row.jsLanes.oxc)
      addLane(jsLanes.esbuild, row.jsLanes.esbuild)
      addLane(jsLanes.terser, row.jsLanes.terser)
    }
    if (row.lil && row.lil.unique !== false) {
      addLane(lil, row.lil)
      scoredLil += 1
    }
  }
  const lilSizes = scoredLil ? lil : null
  return {
    key,
    files: rows.length,
    scoredLil,
    jsMinifier: "vite/oxc",
    js: laneSizes(js),
    lil: lilSizes ? laneSizes(lilSizes) : null,
    jsLanes: {
      oxc: laneSizes(jsLanes.oxc),
      esbuild: laneSizes(jsLanes.esbuild),
      terser: laneSizes(jsLanes.terser),
    },
    ratio: ratio(lilSizes?.brotli, js.brotli),
    ratioOxc: ratio(lilSizes?.brotli, jsLanes.oxc.brotli || js.brotli),
    ratioEsbuild: ratio(lilSizes?.brotli, jsLanes.esbuild.brotli),
    ratioTerser: ratio(lilSizes?.brotli, jsLanes.terser.brotli),
    lilHref: folderLilHref(key),
    conversionHref: `#conversion/${folderId(key)}`,
  }
})
folders.sort((a, b) => (b.js?.brotli11 ?? 0) - (a.js?.brotli11 ?? 0))

const scored = folders.filter((row) => row.ratio != null)

function median(values) {
  const rows = [...values].sort((a, b) => a - b)
  if (rows.length === 0) return null
  const mid = Math.floor(rows.length / 2)
  return rows.length % 2 ? rows[mid] : (rows[mid - 1] + rows[mid]) / 2
}

const totalsFromFiles = {
  files: comparableFiles.length,
  scoredLil: comparableFiles.filter((row) => row.lil && row.lil.unique !== false).length,
  jsLanes: { oxc: emptyLane(), esbuild: emptyLane(), terser: emptyLane() },
  lil: emptyLane(),
}
for (const row of comparableFiles) {
  if (row.jsLanes) {
    addLane(totalsFromFiles.jsLanes.oxc, row.jsLanes.oxc)
    addLane(totalsFromFiles.jsLanes.esbuild, row.jsLanes.esbuild)
    addLane(totalsFromFiles.jsLanes.terser, row.jsLanes.terser)
  }
  if (row.lil && row.lil.unique !== false) addLane(totalsFromFiles.lil, row.lil)
}
const totals = {
  ...(lab.coreComparison?.totals ?? {}),
  files: totalsFromFiles.files,
  scoredLil: totalsFromFiles.scoredLil,
  js: totalsFromFiles.jsLanes.oxc,
  jsLanes: totalsFromFiles.jsLanes,
  lil: totalsFromFiles.lil,
}
const production = lab.production
const headline = folders.find((row) => row.key === "editor/common")
const tooling = lab.coreComparison?.tooling ?? lab.tooling ?? {
  vite: "8.2.1",
  oxc: "vite@8.2.1 minify (Oxc, Vite 8 default)",
  esbuild: "0.28.1",
  terser: "5.50.0",
  rolldown: "1.2.4",
}

const pairs = (lab.pairs ?? [])
  .filter((row) => row.js && row.lil)
  .map((row) => ({
    id: row.id,
    title: row.title,
    plugged: row.plugged,
    monacoFiles: row.monacoFiles,
    lilFiles: row.lilFiles,
    jsMinifier: row.js.lanes?.oxc ? "vite/oxc" : (row.js.lane ?? "esbuild"),
    js: row.js.lanes?.oxc?.brotli ?? row.js.sizes.brotli,
    lil: row.lil.sizes.brotli,
    ratio: ratio(row.lil.sizes.brotli, row.js.lanes?.oxc?.brotli ?? row.js.sizes.brotli),
    jsLanes: row.js.lanes
      ? {
          oxc: laneSizes(row.js.lanes.oxc),
          esbuild: laneSizes(row.js.lanes.esbuild),
          terser: laneSizes(row.js.lanes.terser),
        }
      : null,
    lilHrefs: (row.lilFiles ?? []).map((file) => ({ file, href: lilHref(file) })),
    monacoHrefs: (row.monacoFiles ?? []).map((file) => ({
      file,
      href: `${sources.vscodeBlob}${file}`,
    })),
  }))
  .sort((a, b) => b.js - a.js)

const conversions = (lab.coreComparison?.files ?? []).map((row) => {
  const lilRel = row.lilPath || row.lil?.path || null
  const implRel = row.impl && row.impl !== lilRel ? row.impl : null
  const jsBrotli = row.jsLanes?.oxc?.brotli ?? row.js?.brotli ?? null
  const lilBrotli = row.lil && row.lil.unique !== false ? row.lil.brotli : null
  return {
    monaco: row.monaco,
    folder: row.folder,
    folderId: folderId(row.folder),
    lil: lilRel ? `src/${lilRel}` : null,
    impl: implRel ? `src/${implRel}` : null,
    status: row.status,
    jsKind: row.jsKind ?? "runtime",
    jsBrotli,
    lilBrotli,
    ratio: ratio(lilBrotli, jsBrotli),
    lilHref: lilHref(lilRel),
    implHref: lilHref(implRel),
    jsHref: `${sources.vscodeBlob}${row.monaco}`,
  }
})
conversions.sort((a, b) => (b.jsBrotli ?? 0) - (a.jsBrotli ?? 0))

const jsLanes = totals?.jsLanes ?? {}
const lilBrotli = totals?.lil?.brotli ?? 0
const minifiers = ["oxc", "esbuild", "terser"].map((id) => {
  const js = jsLanes[id]
  return {
    id,
    label: id === "oxc" ? "Vite 8 / Oxc" : id === "esbuild" ? "esbuild" : "Terser",
    version:
      id === "oxc"
        ? tooling.oxc ?? `vite@${tooling.vite}`
        : id === "esbuild"
          ? `esbuild@${tooling.esbuild}`
          : `terser@${tooling.terser}`,
    js: laneSizes(js),
    ratio: ratio(lilBrotli, js?.brotli),
    primary: id === headlineLane,
  }
})

const results = {
  pin: "monaco-editor@0.56.0",
  package: "@itslil/monaco-editor",
  featureParity: false,
  codec: "lilscript-codec gzip-9 / brotli-11",
  ratioNote: "ratio = LilScript Brotli-11 / JS Brotli-11",
  retention:
    "Library retention on both sides: JS keeps ESM exports; Lil export class is type-only so keepers call public constructors/methods. Unused privates may DCE. CSS-only and re-export JS files are excluded. Tiny Lil rows are incomplete ports, not a different tree-shaker.",
  tooling,
  jsMinifier: {
    headline: "vite/oxc",
    folders: "Vite 8 Oxc minify (default client minifier)",
    production: "Vite 8 Oxc minify; esbuild and Terser also scored",
    pairs: "Vite 8 Oxc / esbuild / Terser; Lil compiled with the same public-method keepers as the catalog",
  },
  vscodeCommit,
  sources,
  catalog: lab.catalog,
  headline: {
    key: headline?.key ?? "editor/common",
    files: headline?.files ?? 0,
    jsBrotli: headline?.js.brotli11 ?? 0,
    lilBrotli: headline?.lil?.brotli11 ?? 0,
    ratio: headline?.ratio ?? null,
    jsMinifier: "vite/oxc",
    note: "Largest JS folder among runtime JS files (CSS-only / re-export monaco files excluded). JS keeps ESM exports. Lil keepers retain public class methods. Ratio is Lil Brotli / Vite 8 Oxc Brotli.",
  },
  minifiers,
  independentModules: {
    label: "nontest-entire-module",
    jsMinifier: "vite/oxc",
    note: "Runtime monaco-editor-core files only. JS: other monaco imports external, all ESM exports kept, Vite 8 Oxc / esbuild / Terser. Lil: js-module keepers retain exported class methods whose types are in-file or imported. CSS-only and re-export JS files excluded. Ratio is Lil Brotli / JS Brotli.",
    files: totals?.files ?? 0,
    scoredLil: totals?.scoredLil ?? 0,
    js: laneSizes(jsLanes.oxc ?? totals?.js),
    lil: totals?.lil ? laneSizes(totals.lil) : null,
    jsLanes: {
      oxc: laneSizes(jsLanes.oxc),
      esbuild: laneSizes(jsLanes.esbuild),
      terser: laneSizes(jsLanes.terser),
    },
    ratio: ratio(lilBrotli, jsLanes.oxc?.brotli ?? totals?.js?.brotli),
  },
  folderSummary: {
    folders: folders.length,
    scored: scored.length,
    medianRatio: median(scored.map((row) => row.ratio)),
    jsMinifier: "vite/oxc",
  },
  folders,
  conversions,
  pairs,
  production: {
    jsMinifier: "vite/oxc",
    cssNote: lab.protocol?.productionCss ?? "old 2KB lil-editor.css was a stub",
    note: lab.protocol?.productionCss
      ?? "Diagnostic only. Editor CSS is official monaco editor.main.css plus generated theme variables, not a 2KB stub.",
    js: {
      ide: production.js.ide,
      workers: production.js.workers,
      css: production.js.css,
    },
    lil: {
      ide: production.lil.ide,
      workers: production.lil.workers,
      css: production.lil.css,
    },
    jsMinifiers: production.jsMinifiers ?? null,
    workers: (production.workers?.files ?? []).map((row) => ({
      name: row.name,
      js: row.sizes,
    })),
    lilWorkers: (production.lilWorkers?.files ?? []).map((row) => ({
      name: row.name,
      lil: row.sizes,
    })),
  },
  examples: [
    {
      id: "lil",
      title: "LilScript monaco",
      href: "./demos/lil/",
      blurb: "Compiled Lil editor + official Microsoft ts.worker.",
    },
    {
      id: "js",
      title: "npm monaco-editor 0.56",
      href: "./demos/js/",
      blurb: "monaco-editor workbench. Catalog JS is Vite 8 / Oxc.",
    },
  ],
  verified: {
    lab: "node monaco-layers/verify-lil.mjs",
    pack: "node --test test/compat.test.mjs",
    note: "Twelve lab layers vs monaco-editor-core 0.56.0. The published package re-runs model, editor, and pack-shape checks against dist/.",
    layers: [
      { id: "base-lifecycle", check: "DisposableStore, Emitter, URI vs upstream JS" },
      { id: "core-types", check: "Position, Range, Selection vs upstream JS" },
      { id: "piece-tree", check: "400 random inserts/deletes, seed 42, vs monaco-editor-core" },
      { id: "text-model", check: "value, edits, undo/redo, decorations, find" },
      { id: "view-render", check: "jsdom line count, scroll, visible range, theme" },
      { id: "input-commands", check: "type, undo, comment, find, fold" },
      { id: "standalone-api", check: "create, type, undo, comment, find, suggest, fold, diff" },
      { id: "monarch-popular", check: "popular language lexers" },
      { id: "popular-contrib", check: "find, hover, suggest, snippets, comments, goto" },
      { id: "remaining-contrib", check: "remaining contrib adapters" },
      { id: "remaining-monarch", check: "75 language ids" },
      { id: "json-css-html-ls", check: "JSON/CSS/HTML hosts; tsc is still Microsoft’s worker" },
    ],
    drifts: [
      {
        id: "plus-equals",
        title: "string +=",
        body: "Lil documents +=. In large monaco compiles, SSA coalescing can alias this/params and break string accumulation. The port builds strings with emptyBuf() / concat2() instead of \"\" + +=. Numeric += in the JS host is ordinary JavaScript.",
      },
      {
        id: "ssa",
        title: "SSA lowering",
        body: "Piece-tree rbDelete, nodeAt, offsets, decoration ids, and Myers diff run in js-host.ts so those paths do not depend on the broken lowering.",
      },
      {
        id: "view",
        title: "view / GPU",
        body: "Lil viewport + textarea + minimap canvas. Not monaco editor/browser/view.js, view-zones, or GPU rendering.",
      },
      {
        id: "menus",
        title: "contrib menus",
        body: "Context menus and several contrib commands still differ. Types describe the ported surface, not the full official monaco.d.ts.",
      },
      {
        id: "css",
        title: "editor CSS",
        body: "The old 2KB sheet was a stub. monaco.css is official editor.main.css plus the generated vs/vs-dark/hc --vscode-* theme sheet monaco injects at runtime, plus extras for the Lil paint-path token classes. Fair Brotli is about 1.00×. Runtime create() still uses EditorView + hostPaintEditor, not the GPU view-parts catalog.",
      },
    ],
  },
}

writeFileSync(resolve(root, "site", "results.json"), `${JSON.stringify(results, null, 2)}\n`)
console.log(
  `wrote site/results.json · ${folders.length} folders · ${conversions.length} conversions · headline ${results.headline.key} ${results.headline.ratio?.toFixed(2)}× vite/oxc`,
)
