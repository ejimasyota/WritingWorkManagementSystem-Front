import assert from 'node:assert/strict';
import { modules } from './test-support.mjs';

const { html } = await modules({html:'app/utils/relationHtml.ts'});
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>仲間 &amp; 友人</text><image href="data:image/png;base64,AAAA"/></svg>';
const page = html.relationHtml('人物 "A" & </title><script>',svg);
assert.ok(page.includes('人物 &quot;A&quot; &amp; &lt;/title&gt;&lt;script&gt;'));
assert.ok(!page.includes('<script>'));
assert.equal(decodeURIComponent(page.match(/src="data:image\/svg\+xml;charset=utf-8,([^"]+)"/)[1]),svg);
console.log('Relation HTML passed (title escaping, embedded SVG and image).');
