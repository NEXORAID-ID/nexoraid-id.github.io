import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Owner-confirmed static QRIS, scanned and compared module-for-module 2026-12-06.
// This pins the exact SVG; a legitimate future replacement requires fresh Owner verification.
test('static QRIS asset matches the Owner-verified payment destination',()=>{
 const bytes=readFileSync(new URL('../assets/nexoraid-qris.svg',import.meta.url));
 const blobHash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blobHash,'f9cedd5711afb041389f68a2a80fc35598a962ae');
 const portal=readFileSync(new URL('../v4/portal.mjs',import.meta.url),'utf8');
 assert.ok(portal.includes("image.src='/assets/nexoraid-qris.svg'"));
 assert.ok(portal.includes('ID1026637062856'));
});
