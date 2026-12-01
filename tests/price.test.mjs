import test from 'node:test';import assert from 'node:assert/strict';
import {parseBrazilianPrice} from '../src/lib/price.ts';
test('preço brasileiro e decimal aceitos sem truncamento silencioso',()=>{
 for(const [text,value] of [['2.500,90',2500.9],['2500.90',2500.9],['2.500',2500],['0,01',0.01],['1.000.000,00',1000000]]) assert.equal(parseBrazilianPrice(text),value,text);
 for(const invalid of ['1,2,3','1.2.3','1000001','-1','NaN','2.50,4','0','1,234']) assert.equal(parseBrazilianPrice(invalid),null,invalid);
});
