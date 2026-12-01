import { render, screen } from "@testing-library/svelte";
import { parseHash } from "../src/router";
import App from "../src/App.svelte";

describe("router", () => {
  test("parses hash routes", () => {
    expect(parseHash("#/edit/abc")).toEqual({ name: "edit", params: { id: "abc" } });
    expect(parseHash("#/print/x1")).toEqual({ name: "print", params: { id: "x1" } });
    expect(parseHash("#/batch/x2")).toEqual({ name: "batch", params: { id: "x2" } });
    expect(parseHash("#/settings")).toEqual({ name: "settings", params: {} });
    expect(parseHash("")).toEqual({ name: "home", params: {} });
    expect(parseHash("#/nope/zz")).toEqual({ name: "home", params: {} });
  });
});

describe("App", () => {
  test("renders home title", () => {
    render(App);
    expect(screen.getAllByText("Clinic Label Studio").length).toBeGreaterThan(0);
  });
});
