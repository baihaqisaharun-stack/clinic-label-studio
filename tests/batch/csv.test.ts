import { parseTable, autoMap, buildRows } from "../../src/lib/batch/csv";

test("BOM, semicolons and blank trailing lines", () => {
  expect(parseTable("﻿Patient;Drug\nAli;Paracetamol\n\n")).toEqual({ headers: ["Patient", "Drug"], rows: [["Ali", "Paracetamol"]] });
});

test("quoted commas survive and cells are trimmed", () => {
  expect(parseTable('Name,Dose\n"Tan, A", 5mg \n').rows).toEqual([["Tan, A", "5mg"]]);
});

test("tab separated (pasted from a spreadsheet)", () => {
  expect(parseTable("Patient\tTest\nAli\tFBC\r\nSiti\tLipid").rows).toEqual([["Ali", "FBC"], ["Siti", "Lipid"]]);
});

test("single column list without delimiter", () => {
  expect(parseTable("Patient\nAli\nSiti")).toEqual({ headers: ["Patient"], rows: [["Ali"], ["Siti"]] });
});

test("empty input", () => {
  expect(parseTable("  \n ")).toEqual({ headers: [], rows: [] });
});

test("autoMap ignores case, spaces and underscores", () => {
  expect(autoMap(["patient", "drug_name", "batch"], ["Patient", "Drug Name", "Other"])).toEqual({ patient: "Patient", drug_name: "Drug Name", batch: null });
});

test("buildRows combines mapped columns with fixed values and numbers rows from 1", () => {
  const rows = buildRows([["Ali", "FBC"], ["Siti", ""]], ["Patient", "Test"], { patient: "Patient", test: "Test", date: null }, { date: "2026-12-01" });
  expect(rows).toEqual([
    { rowNumber: 1, values: { patient: "Ali", test: "FBC", date: "2026-12-01" } },
    { rowNumber: 2, values: { patient: "Siti", test: "", date: "2026-12-01" } },
  ]);
});
