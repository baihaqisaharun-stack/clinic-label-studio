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

test("Add → Text adds an element; Undo removes it", async () => {
  render(Editor, { props: { id: "doc1" } });
  const before = await count();
  await fireEvent.click(await screen.findByRole("button", { name: "Text" }));
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(async () => expect(await count()).toBe(before + 1));
  await fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(async () => expect(await count()).toBe(before));
});

test("red ink is disabled on a mono label and enabled on red+black", async () => {
  render(Editor, { props: { id: "doc1" } });
  await fireEvent.click(await screen.findByRole("button", { name: "Text" }));
  expect(await screen.findByRole("button", { name: "Red ink" })).toBeDisabled();
  await fireEvent.click(screen.getByRole("button", { name: /40 × 20/ }));
  await fireEvent.click(await screen.findByRole("button", { name: /Red \+ Black/ }));
  await fireEvent.click(screen.getByRole("button", { name: "Apply size" }));
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(async () => expect((await getTemplate("doc1"))!.colorMode).toBe("redblack"));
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
  await screen.findByRole("button", { name: "Text" });
  const { listTemplates } = await import("../../src/lib/store/db");
  const all = await listTemplates();
  expect(all).toHaveLength(1);
  expect(all[0].id).not.toBe("medicine-50x30");
  expect(all[0].builtin).toBe(false);
  expect(all[0].name).toBe("Medicine / dispensing");
});
