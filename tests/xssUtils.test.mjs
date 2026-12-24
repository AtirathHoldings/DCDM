import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, safeUrl } from '../src/lib/sanitize.js';

test('esc neutralizes stored XSS payloads across text and attributes', () => {
  assert.equal(
    esc('<script>alert("xss")</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
  );
  assert.equal(
    esc(`" onclick="alert('x')`),
    '&quot; onclick=&quot;alert(&#39;x&#39;)'
  );
  assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc('MBA & MCA'), 'MBA &amp; MCA');
});

test('safeUrl blocks dangerous schemes and permits http/https/root-relative URLs', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '#');
  assert.equal(safeUrl('  JaVaScRiPt:alert(1)'), '#');
  assert.equal(safeUrl('java\nscript:alert(1)'), '#');
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(safeUrl('vbscript:msgbox(1)'), '#');
  assert.equal(safeUrl('//evil.example/phish'), '#');
  assert.equal(safeUrl('https://deb.ugc.ac.in/'), 'https://deb.ugc.ac.in/');
  assert.equal(safeUrl('/universities?prog=MBA'), '/universities?prog=MBA');
  assert.equal(safeUrl('', ''), '');
});
