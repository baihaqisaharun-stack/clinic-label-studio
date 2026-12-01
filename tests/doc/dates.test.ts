import { addDays, todayLocal, formatDMY, parseDMY } from "../../src/lib/doc/dates";

test("addDays crosses year and leap day", () => {
  expect(addDays("2026-12-31", 28)).toBe("2027-01-28");
  expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  expect(addDays("2026-12-01", 28)).toBe("2026-12-29");
  expect(addDays("2027-01-05", -10)).toBe("2026-12-26");
});

test("today uses local date (Asia/Kuala_Lumpur)", () => {
  expect(process.env.TZ).toBe("Asia/Kuala_Lumpur");
  expect(todayLocal(new Date("2026-11-30T16:30:00Z"))).toBe("2026-12-01");
});

test("format and parse dd/MM/yyyy", () => {
  expect(formatDMY("2027-01-28")).toBe("28/01/2027");
  expect(parseDMY("28/01/2027")).toBe("2027-01-28");
  expect(parseDMY("1/2/2027")).toBe("2027-02-01");
  expect(parseDMY("31/02/2027")).toBeNull();
  expect(parseDMY("hello")).toBeNull();
});
