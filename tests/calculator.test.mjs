import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculate} from '../calculator.mjs';
const sample={qty:300,fx:0.22,grams:400,months:12,price:2980,fee:0,channel:'空運',fixed:150000,
 finishedProduct:220,finishedFreight:55,finishedDuty:8,finishedDomestic:60,labeling:34,
 bulkProduct:176,bulkFreight:44,bulkDuty:4,bulkDomestic:60,packing:174};
test('tea example separates variable costs and fixed costs',()=>{
 const x=calculate(sample);
 assert.equal(x.finished.detail[0].total,1444);
 assert.equal(x.bulk.detail[0].variable,1274);
 assert.equal(x.bulk.detail[0].total,1774);
 assert.deepEqual(x.delta,[170,170]);
 assert.deepEqual(x.atQty,[-330,-330]);
 assert.deepEqual(x.breakEven,[883,883]);
 assert.equal(calculate({...sample,qty:882}).atQty[0]<0,true);
 assert.equal(calculate({...sample,qty:883}).atQty[0]>0,true);
});
test('channel fee uses sales price and preserves the denominator',()=>{
 const x=calculate({...sample,fee:20});
 assert.equal(x.revenue,2384);
 assert.equal(x.finished.detail[0].gross,940);
 assert.equal(x.finished.detail[0].margin,940/2980*100);
});
test('unknowable selling price and shipping stay unknown or ranges',()=>{
 const x=calculate({...sample,price:'',finishedFreight:'',bulkFreight:''});
 assert.equal(x.revenue,null);
 assert.equal(x.finished.detail[0].margin,null);
 assert.equal(x.bulk.assumed,true);
 assert.equal(x.finished.detail[0].total < x.finished.detail[1].total,true);
 assert.equal(x.delta[0] < x.delta[1],true);
});
test('no worse-crossing when bulk variable cost already exceeds finished cost',()=>{
 assert.deepEqual(calculate({...sample,packing:500}).breakEven,[null,null]);
});
test('invalid inputs fail closed',()=>{
 for(const patch of [{fx:0},{qty:0},{qty:1.1},{fee:101},{price:0},{finishedFreight:-1},{channel:'constructor'}]){
   assert.throws(()=>calculate({...sample,...patch}),RangeError);
 }
});
test('equal unit costs break even at any quantity only with no fixed cost',()=>{
 const equal=calculate({...sample,packing:344,fixed:0});
 assert.deepEqual(equal.delta,[0,0]);
 assert.deepEqual(equal.breakEven,[1,1]);
 assert.deepEqual(calculate({...sample,packing:344,fixed:1}).breakEven,[null,null]);
 assert.deepEqual(calculate({...sample,packing:345,fixed:0}).breakEven,[null,null]);
 assert.deepEqual(calculate({...sample,packing:343,fixed:0}).breakEven,[1,1]);
});
