import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorView } from "@codemirror/view";
import { mount } from "../src/index";
import type { EditorInstance } from "../src/types";

const instances: EditorInstance[] = [];
const parents: HTMLElement[] = [];

afterEach(() => {
  for (const i of instances) i.destroy();
  for (const p of parents) p.remove();
  instances.length = 0;
  parents.length = 0;
});

function mountInto(value: string, opts: Parameters<typeof mount>[1] = {}) {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  parents.push(parent);
  const inst = mount(parent, { value, ...opts });
  instances.push(inst);
  return { inst, parent };
}

const DOC = "a <- 1\nb <- 2\nc <- 3\nd <- 4\ne <- 5";

describe("highlightLines", () => {
  it("highlights single lines and ranges, de-duplicated and sorted", () => {
    const { inst, parent } = mountInto(DOC);
    inst.highlightLines([4, { from: 1, to: 2 }, 2]);
    expect(inst.getHighlightedLines()).toEqual([1, 2, 4]);
    const rendered = [...parent.querySelectorAll(".cm-line.cm-forge-highlight")].map(
      (el) => el.textContent,
    );
    expect(rendered).toEqual(["a <- 1", "b <- 2", "d <- 4"]);
  });

  it("replaces rather than accumulates, and [] / clearHighlights clear", () => {
    const { inst } = mountInto(DOC);
    inst.highlightLines([1]);
    inst.highlightLines([3]);
    expect(inst.getHighlightedLines()).toEqual([3]);
    inst.highlightLines([]);
    expect(inst.getHighlightedLines()).toEqual([]);
    inst.highlightLines([2]);
    inst.clearHighlights();
    expect(inst.getHighlightedLines()).toEqual([]);
  });

  it("ignores out-of-range lines and clamps ranges", () => {
    const { inst } = mountInto(DOC);
    inst.highlightLines([0, 99, { from: 4, to: 50 }]);
    expect(inst.getHighlightedLines()).toEqual([4, 5]);
  });

  it("applies highlightLines passed to mount()", () => {
    const { inst } = mountInto(DOC, { highlightLines: [2, 3] });
    expect(inst.getHighlightedLines()).toEqual([2, 3]);
  });

  it("follows its text through edits above it", () => {
    const { inst, parent } = mountInto(DOC);
    inst.highlightLines([3]);
    // Insert a new line at the top via a user-like edit (not setValue).
    const view = EditorView.findFromDOM(parent.querySelector(".cm-editor") as HTMLElement)!;
    view.dispatch({ changes: { from: 0, insert: "z <- 0\n" } });
    expect(inst.getHighlightedLines()).toEqual([4]);
  });

  it("is cleared by setValue", () => {
    const { inst } = mountInto(DOC);
    inst.highlightLines([2]);
    inst.setValue("x <- 1\ny <- 2");
    expect(inst.getHighlightedLines()).toEqual([]);
  });
});

describe("scrollToLine", () => {
  it("scrolls the line into the middle of the view, leaving highlights alone", () => {
    const { inst } = mountInto(DOC);
    inst.highlightLines([1, 4]);
    const spy = vi.spyOn(EditorView, "scrollIntoView");
    inst.scrollToLine(4);
    expect(spy).toHaveBeenCalledWith(DOC.indexOf("d <- 4"), { y: "center" });
    expect(inst.getHighlightedLines()).toEqual([1, 4]);
    spy.mockRestore();
  });

  it("ignores an out-of-range line", () => {
    const { inst } = mountInto(DOC);
    const spy = vi.spyOn(EditorView, "scrollIntoView");
    inst.scrollToLine(0);
    inst.scrollToLine(99);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("is what highlightLines uses to scroll to the first highlighted line", () => {
    const { inst } = mountInto(DOC);
    const spy = vi.spyOn(EditorView, "scrollIntoView");
    inst.highlightLines([5, 3], { scroll: true });
    expect(spy).toHaveBeenCalledWith(DOC.indexOf("c <- 3"), { y: "center" });
    spy.mockClear();
    inst.highlightLines([2]);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
