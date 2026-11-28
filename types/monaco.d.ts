export as namespace monaco

export interface IPosition {
  lineNumber: number
  column: number
}

export interface IRange {
  startLineNumber: number
  startColumn: number
  endLineNumber: number
  endColumn: number
}

export interface IStandaloneEditorConstructionOptions {
  value?: string
  language?: string
  theme?: string
  readOnly?: boolean
  fontSize?: number
  lineNumbers?: "on" | "off" | "relative"
  minimap?: { enabled?: boolean }
  model?: ITextModel | null
  [key: string]: unknown
}

export interface ITextModel {
  getValue(): string
  setValue(value: string): void
  getLineCount(): number
  getLineContent(lineNumber: number): string
  getLineLength(lineNumber: number): number
  getOffsetAt(position: IPosition): number
  getPositionAt(offset: number): IPosition
  getLanguageId(): string
  getVersionId(): number
  getValueInRange(range: IRange): string
  getLinesContent(): string[]
  getValueLength(): number
  getFullModelRange(): IRange
  getEOL(): string
  applyEdits(edits: Array<{ range: IRange; text: string }>): unknown
  findMatches(
    searchString: string,
    searchOnlyEditableRange?: unknown,
    isRegex?: boolean,
    matchCase?: boolean,
    wordSeparators?: string | null,
    captureMatches?: boolean,
    limitResultCount?: number,
  ): unknown[]
  uri: { toString(): string; path?: string; scheme?: string }
  dispose(): void
  onDidChangeContent(listener: () => void): { dispose(): void }
}

export interface IStandaloneCodeEditor {
  getValue(): string
  setValue(value: string): void
  getModel(): ITextModel | null
  setModel(model: ITextModel | null): void
  getPosition(): IPosition | null
  setPosition(position: IPosition): void
  getSelection(): IRange | null
  setSelection(selection: IRange): void
  focus(): void
  layout(dimension?: { width: number; height: number }): void
  trigger(source: string, handlerId: string, payload?: unknown): void
  dispose(): void
  executeEdits(source: string, edits: Array<{ range: IRange; text: string }>): boolean
  updateOptions(options: IStandaloneEditorConstructionOptions): void
  getDomNode(): HTMLElement | null
  onDidChangeModelContent(listener: () => void): { dispose(): void }
  onDidChangeCursorPosition(listener: () => void): { dispose(): void }
}

export interface IStandaloneDiffEditor {
  getOriginalEditor(): IStandaloneCodeEditor
  getModifiedEditor(): IStandaloneCodeEditor
  layout(): void
  dispose(): void
}

export const editor: {
  create(domElement: HTMLElement, options?: IStandaloneEditorConstructionOptions): IStandaloneCodeEditor
  createDiffEditor(domElement: HTMLElement, options?: IStandaloneEditorConstructionOptions): IStandaloneDiffEditor
  createModel(value: string, language?: string, uri?: unknown): ITextModel
  getModels(): ITextModel[]
  getModel(uri: unknown): ITextModel | undefined
  getEditors(): IStandaloneCodeEditor[]
  setTheme(themeName: string): void
  defineTheme(themeName: string, themeData: unknown): void
  setModelLanguage(model: ITextModel, languageId: string): void
  setModelMarkers(model: ITextModel, owner: string, markers: unknown[]): void
  getModelMarkers(filter?: unknown): unknown[]
}

export const languages: {
  register(language: { id: string }): void
  getLanguages(): Array<{ id: string }>
  onLanguage(languageId: string, callback: () => void): { dispose(): void }
  registerCompletionItemProvider(selector: string, provider: unknown): { dispose(): void }
  registerHoverProvider(selector: string, provider: unknown): { dispose(): void }
  typescript?: unknown
}

export const Uri: {
  parse(value: string): { toString(): string; path?: string; scheme?: string }
  file(path: string): { toString(): string; path?: string; scheme?: string }
}

export const MarkerSeverity: {
  Hint: number
  Info: number
  Warning: number
  Error: number
}

export const KeyMod: {
  CtrlCmd: number
  Shift: number
  Alt: number
  WinCtrl: number
}

export const CompletionItemKind: {
  Method: number
  [key: string]: number
}

export function bootMonaco(): typeof monaco
export function createMonaco(): typeof monaco
export function configureWorkers(baseHrefOrGetWorker?: string | ((id: string, label: string) => Worker)): void
export function attachTypescript(instance: typeof monaco): Promise<unknown>
export const ready: Promise<unknown>

declare const monaco: {
  editor: typeof editor
  languages: typeof languages
  Uri: typeof Uri
  MarkerSeverity: typeof MarkerSeverity
  KeyMod: typeof KeyMod
  CompletionItemKind: typeof CompletionItemKind
  configureWorkers: typeof configureWorkers
  ready: Promise<unknown>
}

export default monaco
