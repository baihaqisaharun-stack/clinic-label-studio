import "fake-indexeddb/auto";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import Editor from "../../src/routes/Editor.svelte";
import { db, saveTemplate, getTemplate } from "../../src/lib/store/db";
import { getBuiltin } from "../../src/lib/templates/builtin";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  const t = getBuiltin("peptide-40x20")!;
  await saveTemplate({ ...t, id: "doc1", builtin: false });
});

async function count() {
  return (await getTemplate("doc1"))!.elements.length;
}

async function addHeading() {
  await fireEvent.click(await screen.findByRole("tab", { name: "Text" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Add a heading" }));
}
const save = async () => fireEvent.click(screen.getByRole("button", { name: "Save" }));
const latest = async () => (await getTemplate("doc1"))!;

test("Text tab adds a heading; Undo removes it", async () => {
  render(Editor, { props: { id: "doc1" } });
  const before = await count();
  await addHeading();
  await save();
  await waitFor(async () => expect(await count()).toBe(before + 1));
  await fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await save();
  await waitFor(async () => expect(await count()).toBe(before));
});

test("selected text shows a contextual toolbar; red ink follows the colour mode", async () => {
  render(Editor, { props: { id: "doc1" } });
  await addHeading();
  const bar = await screen.findByRole("toolbar", { name: "Text tools" });
  expect(bar).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Colour" }));
  expect(await screen.findByRole("button", { name: "Red ink" })).toBeDisabled();
  await fireEvent.click(screen.getByRole("button", { name: "Done" }));
  await fireEvent.click(screen.getByRole("button", { name: /40 × 20/ }));
  await fireEvent.click(await screen.findByRole("button", { name: /Red \+ Black/ }));
  await fireEvent.click(screen.getByRole("button", { name: "Apply size" }));
  await save();
  await waitFor(async () => expect((await latest()).colorMode).toBe("redblack"));
});

test("live text editing updates as you type and undoes in one step", async () => {
  render(Editor, { props: { id: "doc1" } });
  await addHeading();
  await fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const box = await screen.findByLabelText("Label text");
  for (const v of ["A", "AB", "ABC"]) await fireEvent.input(box, { target: { value: v } });
  await save();
  await waitFor(async () => expect((await latest()).elements.at(-1)).toMatchObject({ type: "text", text: "ABC" }));
  await fireEvent.blur(box);
  await fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await save();
  await waitFor(async () => expect((await latest()).elements.at(-1)).toMatchObject({ type: "text", text: "Heading" }));
});

test("position tool aligns to the label edge", async () => {
  render(Editor, { props: { id: "doc1" } });
  await addHeading();
  await fireEvent.click(await screen.findByRole("button", { name: "Position" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Align top" }));
  await save();
  await waitFor(async () => expect((await latest()).elements.at(-1)!.y).toBe(0));
  await fireEvent.click(screen.getByRole("button", { name: "Nudge down" }));
  await save();
  await waitFor(async () => expect((await latest()).elements.at(-1)!.y).toBe(0.5));
});

test("Elements tab adds a frame that fits the label", async () => {
  render(Editor, { props: { id: "doc1" } });
  await fireEvent.click(await screen.findByRole("tab", { name: "Elements" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Frame" }));
  await save();
  await waitFor(async () => expect((await latest()).elements.at(-1)).toMatchObject({ type: "rect", x: 1, y: 1, w: 38, h: 18 }));
});

test("Templates tab filters by category and applies a template", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(Editor, { props: { id: "doc1" } });
  await fireEvent.click(await screen.findByRole("tab", { name: "Templates" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Kitchen" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Use Spice jar" }));
  await save();
  await waitFor(async () => expect((await latest())).toMatchObject({ widthMm: 30, heightMm: 15 }));
});

test("zoom in enlarges the canvas", async () => {
  const { container } = render(Editor, { props: { id: "doc1" } });
  await screen.findByRole("tab", { name: "Text" });
  await new Promise((r) => setTimeout(r, 200));
  const lower = () => container.querySelector("canvas.lower-canvas") as HTMLCanvasElement;
  const w0 = lower().width;
  await fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
  await new Promise((r) => setTimeout(r, 300));
  expect(lower().width).toBeGreaterThan(w0);
  await fireEvent.click(screen.getByRole("button", { name: "Fit" }));
  await new Promise((r) => setTimeout(r, 300));
  expect(lower().width).toBe(w0);
});

test("changing size from the size sheet updates the label", async () => {
  render(Editor, { props: { id: "doc1" } });
  await fireEvent.click(await screen.findByRole("button", { name: /40 × 20/ }));
  await fireEvent.click(await screen.findByRole("button", { name: "50 × 30 mm" }));
  await fireEvent.click(screen.getByRole("button", { name: "Apply size" }));
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(async () => expect((await getTemplate("doc1"))!.widthMm).toBe(50));
});

test("unknown id shows a message", async () => {
  render(Editor, { props: { id: "missing" } });
  expect(await screen.findByText(/Label not found/)).toBeInTheDocument();
});

test("opening a built-in template id creates an editable copy", async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  render(Editor, { props: { id: "medicine-50x30" } });
  await screen.findByRole("tab", { name: "Text" });
  const { listTemplates } = await import("../../src/lib/store/db");
  const all = await listTemplates();
  expect(all).toHaveLength(1);
  expect(all[0].id).not.toBe("medicine-50x30");
  expect(all[0].builtin).toBe(false);
  expect(all[0].name).toBe("Medicine / dispensing");
});

test("after a size change, elements are drawn at the new zoom", async () => {
  const { container } = render(Editor, { props: { id: "doc1" } });
  await screen.findByRole("tab", { name: "Text" });
  await fireEvent.click(screen.getByRole("button", { name: /40 × 20/ }));
  await fireEvent.click(await screen.findByRole("button", { name: "50 × 30 mm" }));
  await fireEvent.click(screen.getByRole("button", { name: "Apply size" }));
  await new Promise((r) => setTimeout(r, 400));
  const lower = container.querySelector("canvas.lower-canvas") as HTMLCanvasElement;
  const scale = lower.width / 50; // px per mm after the change
  const g = lower.getContext("2d")!;
  // The peptide side bar spans x 0.5–2.3 mm. Just right of it (2.8 mm) must be white,
  // just inside it (1.4 mm) must be black — at the *new* scale.
  const at = (mm: number) => Array.from(g.getImageData(Math.round(mm * scale), Math.round(10 * scale), 1, 1).data).slice(0, 3);
  expect(at(1.4)).toEqual([0, 0, 0]);
  expect(at(2.8)).toEqual([255, 255, 255]);
});

test("size sheet turns on 2-in-1 printing", async () => {
  render(Editor, { props: { id: "doc1" } });
  await fireEvent.click(await screen.findByRole("button", { name: /40 × 20/ }));
  await fireEvent.click(await screen.findByRole("button", { name: /2-in-1/ }));
  await fireEvent.click(screen.getByRole("checkbox", { name: /second copy upside down/i }));
  await fireEvent.click(screen.getByRole("button", { name: "Apply size" }));
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(async () => expect((await getTemplate("doc1"))!.twoUp).toEqual({ gapMm: 0, flip: true }));
  expect(screen.getByRole("button", { name: /40 × 20 mm · 2-in-1/ })).toBeInTheDocument();
});
