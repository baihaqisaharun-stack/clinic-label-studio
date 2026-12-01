// Extracts a curated subset of Tabler outline icons (MIT) into src/lib/render/iconData.json
import { readFileSync, writeFileSync } from "node:fs";
const all = JSON.parse(readFileSync("node_modules/@tabler/icons/tabler-nodes-outline.json", "utf8"));
const wanted = `pill pills vaccine vaccine-bottle needle medicine-syrup first-aid-kit droplet droplet-half temperature temperature-snow temperature-celsius snowflake sun moon clock calendar calendar-event alert-triangle alert-circle info-circle flask flask-2 microscope test-pipe heart heartbeat stethoscope bandage virus dna dna-2 atom atom-2 leaf flame bottle fridge ban check x star user phone map-pin home building-hospital medical-cross activity scale ruler barcode qrcode recycle hand-stop eye baby-carriage man woman gender-male gender-female arrow-right arrow-up circle square triangle hexagon hexagons topology-star-3 brand-hipchat sparkles bolt shield-check lock biohazard radioactive skull mood-smile hourglass box package truck`.split(/\s+/);
const out = {};
for (const n of wanted) if (all[n]) out[n] = all[n].filter(([tag, attrs]) => !(attrs.stroke === "none"));
writeFileSync("src/lib/render/iconData.json", JSON.stringify(out));
console.log(Object.keys(out).length, "icons;", wanted.filter((n) => !all[n]).join(" ") || "all found");
