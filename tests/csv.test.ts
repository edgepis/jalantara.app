import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildCsv, escapeCsvCell } from "../src/lib/csv";

describe("CSV export builder", () => {
  it("escapes commas, quotes, newlines, and spreadsheet formulas", () => {
    assert.equal(escapeCsvCell("Banjarbaru"), "Banjarbaru");
    assert.equal(escapeCsvCell('Jl. A. Yani, "KM 34"'), '"Jl. A. Yani, ""KM 34"""');
    assert.equal(escapeCsvCell("Baris 1\nBaris 2"), '"Baris 1\nBaris 2"');
    assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell("+1234"), "'+1234");
    assert.equal(escapeCsvCell("@cmd"), "'@cmd");
    assert.equal(escapeCsvCell(null), "");
  });

  it("outputs UTF-8 BOM and CRLF rows", () => {
    const output = buildCsv(["Wilayah", "Total"], [["Banjarbaru", 5]]);
    assert.ok(output.startsWith("\uFEFFWilayah,Total\r\nBanjarbaru,5\r\n"));
  });
});
