import { existsSync, readFileSync } from "node:fs";

test("ships the NiimBlueLib MIT licence linked from About", () => {
  expect(existsSync("public/LICENSE-niimbluelib.txt")).toBe(true);
  const text = readFileSync("public/LICENSE-niimbluelib.txt", "utf8");
  expect(text).toMatch(/MIT License/i);
  expect(text).toMatch(/MultiMote/i);
});
