import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCsvValue, formatCsvCell, buildCsv } from '../src/lib/csvUtils.js';

test('neutralizes leading formula trigger characters', () => {
  assert.equal(sanitizeCsvValue('=CMD|\' /C calc\'!A0'), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeCsvValue('+1+1'), "'+1+1");
  assert.equal(sanitizeCsvValue('-2+3'), "'-2+3");
  assert.equal(sanitizeCsvValue('@SUM(1+1)'), "'@SUM(1+1)");
});

test('neutralizes leading tabs, carriage returns, line feeds, and whitespace-prefixed formulas', () => {
  assert.equal(sanitizeCsvValue('\t=1+1'), "'\t=1+1");
  assert.equal(sanitizeCsvValue('\r=1+1'), "'\r=1+1");
  assert.equal(sanitizeCsvValue('\n=1+1'), "'\n=1+1");
  assert.equal(sanitizeCsvValue('   =HYPERLINK("http://evil")'), "'   =HYPERLINK(\"http://evil\")");
  assert.equal(sanitizeCsvValue('  +cmd'), "'  +cmd");
  assert.equal(sanitizeCsvValue('  @SUM(A1:A2)'), "'  @SUM(A1:A2)");
});

test('escapes embedded quotes and separators properly in RFC 4180 format', () => {
  assert.equal(formatCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.equal(formatCsvCell('=1+1,"x"'), '"\'=1+1,""x"""');
  assert.equal(formatCsvCell(null), '""');
  assert.equal(formatCsvCell(undefined), '""');
});

test('preserves legitimate values unchanged', () => {
  assert.equal(sanitizeCsvValue('Rahul Sharma'), 'Rahul Sharma');
  assert.equal(sanitizeCsvValue('MBA Online'), 'MBA Online');
  assert.equal(sanitizeCsvValue('₹2,50,000'), '₹2,50,000');
  assert.equal(sanitizeCsvValue('2026-27'), '2026-27');
  assert.equal(sanitizeCsvValue('student@example.com'), 'student@example.com');
  assert.equal(sanitizeCsvValue(123), '123');
});

test('buildCsv encodes headers and rows consistently', () => {
  const csv = buildCsv(['Name', 'Note'], [['=1+1', 'Safe, "text"']]);
  assert.equal(csv, '"Name","Note"\n"\'=1+1","Safe, ""text"""');
});
