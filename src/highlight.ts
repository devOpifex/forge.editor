import { type Extension, type EditorState, RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";

/** A 1-based, inclusive line range. */
export interface LineRange {
  from: number;
  to: number;
}

/** A single 1-based line number or an inclusive range of lines. */
export type LineSpec = number | LineRange;

const lineDeco = Decoration.line({ class: "cm-forge-highlight" });

/** Replace the full set of highlighted lines (an empty set clears them). */
export const setHighlightsEffect = StateEffect.define<DecorationSet>({
  map: (deco, changes) => deco.map(changes),
});

/** Expand specs into a sorted, de-duplicated list of in-range line numbers. */
export function resolveLines(state: EditorState, specs: ReadonlyArray<LineSpec>): number[] {
  const max = state.doc.lines;
  const out = new Set<number>();
  for (const s of specs) {
    let from: number, to: number;
    if (typeof s === "number") {
      from = to = s;
    } else if (s && typeof s.from === "number") {
      from = s.from;
      to = typeof s.to === "number" ? s.to : s.from;
    } else {
      continue;
    }
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    if (from > to) [from, to] = [to, from];
    for (let n = Math.max(1, Math.floor(from)); n <= Math.min(max, Math.floor(to)); n++) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

export function buildHighlights(state: EditorState, lines: ReadonlyArray<number>): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const n of lines) {
    const pos = state.doc.line(n).from;
    builder.add(pos, pos, lineDeco);
  }
  return builder.finish();
}

/**
 * Highlighted lines. Highlights are anchored to the text, so they follow their
 * line as the document is edited around them.
 */
export const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) if (e.is(setHighlightsEffect)) deco = e.value;
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** Current highlighted line numbers (1-based, ascending). */
export function highlightedLines(state: EditorState): number[] {
  const out: number[] = [];
  const iter = state.field(highlightField).iter();
  while (iter.value) {
    const n = state.doc.lineAt(iter.from).number;
    if (out[out.length - 1] !== n) out.push(n);
    iter.next();
  }
  return out;
}

export const highlightTheme: Extension = EditorView.baseTheme({
  "&light .cm-forge-highlight": { backgroundColor: "#fff3b0" },
  "&dark .cm-forge-highlight": { backgroundColor: "#5a4b1e" },
});
