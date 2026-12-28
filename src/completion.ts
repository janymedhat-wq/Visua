import * as monaco from 'monaco-editor';

type Names = [string, boolean][];
type Symbols = { cv2: Names; np: Names; builtins: Names; keywords: string[] } | null;

export const EDITOR_OPTIONS: monaco.editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: false },
  fontSize: 14,
  lineHeight: 22,
  fontFamily: '"Cascadia Code", Consolas, monospace',
  automaticLayout: true,
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on',
  mouseWheelZoom: true,
  tabSize: 4,
  padding: { top: 8 },
  scrollBeyondLastLine: false,
  bracketPairColorization: { enabled: true },
  quickSuggestions: true,
  suggestOnTriggerCharacters: true,
  tabCompletion: 'on',
};

const SNIPPETS: [string, string][] = [
  ['imread', 'image = cv2.imread("${1:assets/input.png}")\nif image is None:\n    raise FileNotFoundError("${1:assets/input.png}")'],
  ['gray', 'gray = cv2.cvtColor(${1:image}, cv2.COLOR_BGR2GRAY)'],
  ['blur', 'blur = cv2.GaussianBlur(${1:gray}, (${2:5}, ${2:5}), 0)'],
  ['canny', 'edges = cv2.Canny(${1:blur}, ${2:80}, ${3:160})'],
  ['ifmain', 'if __name__ == "__main__":\n    ${0:pass}'],
  ['def', 'def ${1:name}(${2}):\n    ${0:pass}'],
  ['for', 'for ${1:item} in ${2:items}:\n    ${0:pass}'],
];

let symbols: Promise<Symbols> | undefined;
const load = () => (symbols ??= (window as unknown as { visuaSymbols: () => Promise<Symbols> }).visuaSymbols());
load();

monaco.languages.registerCompletionItemProvider('python', {
  triggerCharacters: ['.'],
  async provideCompletionItems(model, position) {
    const data = await load();
    const word = model.getWordUntilPosition(position);
    const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
    const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
    const { Function, Constant, Keyword, Snippet, Text } = monaco.languages.CompletionItemKind;
    const item = (label: string, kind: monaco.languages.CompletionItemKind, insertText = label) =>
      ({ label, kind, insertText, range });
    const fromNames = (names: Names) => names.map(([name, fn]) => item(name, fn ? Function : Constant));

    const owner = /([A-Za-z_]\w*)\.$/.exec(before)?.[1];
    if (owner) {
      if (owner === 'cv2') return { suggestions: fromNames(data?.cv2 ?? []) };
      if (owner === 'np' || owner === 'numpy') return { suggestions: fromNames(data?.np ?? []) };
      return { suggestions: [] };
    }

    const base = [
      ...(data?.keywords ?? []).map((k) => item(k, Keyword)),
      ...fromNames(data?.builtins ?? []),
      ...['cv2', 'np'].map((m) => item(m, monaco.languages.CompletionItemKind.Module)),
    ];
    const known = new Set(base.map((s) => s.label));
    const own = [...new Set(model.getValue().match(/[A-Za-z_]\w{2,}/g) ?? [])]
      .filter((w) => w !== word.word && !known.has(w))
      .map((w) => item(w, Text));
    const snippets = SNIPPETS.map(([label, body]) => ({
      ...item(label, Snippet, body),
      insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
    }));
    return { suggestions: [...snippets, ...base, ...own] };
  },
});
