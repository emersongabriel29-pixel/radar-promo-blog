import test from 'node:test';
import assert from 'node:assert/strict';
import {readLocalList} from '../src/lib/localData.ts';
test('leitura local preserva todos os registros válidos sem truncar favoritos',()=>{
 const rows=Array.from({length:650},(_,index)=>({id:String(index),term:'Product',store:'',maxPrice:null}));
 const original=globalThis.localStorage;
 try {
  globalThis.localStorage={getItem:()=>JSON.stringify(rows)};
  const result=readLocalList('radar_promo_alerts_v1');assert.equal(result.length,650);assert.equal(result[0].id,'0');assert.equal(result.at(-1).id,'649');
 } finally {if(original)globalThis.localStorage=original;else delete globalThis.localStorage;}
});
