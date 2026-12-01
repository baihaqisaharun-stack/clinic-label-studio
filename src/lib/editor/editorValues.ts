import type { LabelDoc } from "../doc/model";
import { extractFieldKeys, resolveValues, type ClinicProfile } from "../doc/fields";
import { todayLocal } from "../doc/dates";

/** In the editor, placeholders show as `{key}`; clinic details and dates show real values. */
export function editorValues(doc: LabelDoc, profile: ClinicProfile): Record<string, string> {
  const { values } = resolveValues({ ...doc, fields: [] }, {}, { today: todayLocal(), profile });
  for (const k of extractFieldKeys(doc)) values[k] = `{${k}}`;
  for (const k of ["clinic.name", "clinic.phone", "clinic.address", "clinic.mmc"]) if (!values[k]) values[k] = `{${k}}`;
  return values;
}
