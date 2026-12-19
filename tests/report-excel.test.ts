import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { excelBlob, exportToExcel } from "../src/lib/reports/exportUtils";

test("Excel reports preserve numeric amounts and treat user-entered formulas as text", async () => {
  const file = await excelBlob([
    { Property: "=1+2 & <North>", "Change (INR)": -1234.56, Code: "001" },
    { Code: null, "Change (INR)": 0, Property: "दक्षिण" },
  ]);
  assert.equal(file.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const strings = strFromU8(files["xl/sharedStrings.xml"]);
  assert.match(sheet, /<c r="B2"[^>]*><v>-1234\.56<\/v>/);
  assert.match(sheet, /<c r="B3"[^>]*><v>0<\/v>/);
  assert.doesNotMatch(sheet, /<f[ >]/);
  assert.match(strings, /=1\+2 &amp; &lt;North&gt;/);
  assert.match(strings, />001</);
  assert.match(strings, /दक्षिण/);
});

test("empty Excel exports do not start a download", async () => {
  await exportToExcel([]);
});
