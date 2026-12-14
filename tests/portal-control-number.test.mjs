import test from 'node:test';
import assert from 'node:assert/strict';
import {controlValue} from '../v4/portal-ui.mjs';
test('WEB-047: optional numeric fields distinguish blank, zero and integer values',()=>{
 const value=v=>controlValue({type:'number',value:v});
 assert.equal(value(''),null);
 assert.equal(value('0'),0);
 assert.equal(value('500'),500);
 assert.equal(value('-1'),-1);
 assert.equal(value(String(Number.MAX_SAFE_INTEGER)),Number.MAX_SAFE_INTEGER);
 assert.equal(controlValue({type:'text',value:'  catatan  '}),'catatan');
 for(const v of ['1.5','9007199254740993','Infinity','NaN','not-a-number'])assert.throws(()=>value(v),/angka bulat/);
});
