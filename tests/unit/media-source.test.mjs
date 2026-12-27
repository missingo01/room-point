import assert from "node:assert/strict";
import test from "node:test";
import {executableSource} from "../../scripts/verify-media-source.mjs";
test("source verification accepts type erasure, formatting and comments",()=>{
  assert.equal(executableSource('const limit: number = 5242880; // policy\nexport const check=(n:number)=>n<=limit;'),
    executableSource('const limit=5242880; export const check = (n) => n <= limit;'));
});
test("source verification rejects changed limits, authorization, operators and declaration scope",()=>{
  const source='const limit=5242880; export const allowed=(secret,input)=>input===secret && limit>0;';
  for(const changed of [source.replace('5242880','5242881'),source.replace('input===secret','true'),source.replace('===','!=='),source.replace('const limit','var limit')]){
    assert.notEqual(executableSource(source),executableSource(changed));
  }
});
test("source verification normalizes redundant parentheses while preserving grouping, directives and optional chains",()=>{
  assert.equal(executableSource('const n=(x << 8) | (y << 16);'),executableSource('const n=x << 8 | y << 16;'));
  for(const [a,b] of [['const n=(x+y)*z;','const n=x+y*z;'],['(obj?.method)();','obj?.method();'],['function f(){"use strict";}','function f(){("use strict");}']]){
    assert.notEqual(executableSource(a),executableSource(b));
  }
});
