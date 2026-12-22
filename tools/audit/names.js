#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Bible names the popup reads as an unrelated common word: a capitalized Vulgate word whose Douay-Rheims
// verse has a capitalized look-alike (Abner / Abner), but whose first reading is not a name.
//   sh tools/douay/build.sh WORK && node tools/audit/names.js [WORK]
// "low" counts lower-case uses in all four texts: such a word may be a common word at the start of a sentence.
"use strict";
const path=require("path");
const R=path.resolve(__dirname,"..","..")+"/",fs=require("fs");
const Engine=require(R+"engine.js"),L=require(R+"lookup.js"),EN=require(R+"english.js"),T=require(R+"tests/lib/texts.js");
const en=new Engine(require(R+"data.json"));L.setEngine(en);
const dr=JSON.parse(fs.readFileSync((process.argv[2]||"/tmp/douay-work")+"/aligned.json"));
const C={};
for(const n of T.NAMES){const t=T.load(n);const ps=t.books?t.books.flatMap(b=>b.paras):t.paras;for(const p of ps)T.words(p.t).forEach((w,i)=>{const k=Engine.norm(w);const o=C[k]=C[k]||{w,b:0,o:0,cap:0,low:0,all:0};n==="bible"?o.b++:o.o++;/^[A-ZÆŒ]/.test(w)?(o.cap++):o.low++})}
const sk=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z]/g,"").replace(/ph/g,"f").replace(/[ckq]h?/g,"k").replace(/[yj]/g,"i").replace(/th/g,"t").replace(/h/g,"").replace(/ae|oe/g,"e").replace(/v/g,"u").replace(/(.)\1/g,"$1").replace(/z/g,"s");
const pre=(a,b)=>{let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;return i};
const V={};
for(const v of dr){const caps=[...new Set((v.en.match(/(?<![.?!:]\s|^)\b[A-Z][a-z]+/g)||[]))];for(const [w] of v.w){if(!/^[A-ZÆŒ]/.test(w))continue;const k=Engine.norm(w);const o=V[k]=V[k]||{n:0,m:{}};o.n++;const s=sk(w);let best=null,bs=0;for(const c of caps){const t=sk(c);const p=pre(s,t);if(p>=Math.max(2,Math.min(s.length,t.length)-2)&&p>=Math.max(s.length,t.length)-3&&p>bs){bs=p;best=c}}if(best)o.m[best]=(o.m[best]||0)+1}}
const out=[];
for(const k in V){const c=C[k];if(!c)continue;const m=Object.entries(V[k].m).sort((a,b)=>b[1]-a[1])[0];if(!m||m[1]<V[k].n*0.6)continue;
 const gs=L.groupResults(en.analyze(c.w));if(!gs.length){continue}
 const r=gs[0].items.slice().sort((a,b)=>b.score-a.score)[0];const hw=(gs[0].fam?en.dictionaryForm(gs[0].fam):L.headword(r)).text||"";if(/^[A-Z]/.test(hw))continue;const e=EN.describe(r,en).english;if(/\b[A-Z][a-z]/.test(e.replace(/^I |O /,"")))continue;
 out.push({w:c.w,k,b:c.b,o:c.o,cap:c.cap,low:c.low,en:m[0],mm:m[1]+"/"+V[k].n,hw:hw.split(",")[0],e,s:Math.round(r.score)})}
out.sort((a,b)=>b.b-a.b);
console.log(out.length,out.reduce((s,x)=>s+x.b,0),"low>0:",out.filter(x=>x.low).length);
for(const x of out)console.log(x.w,x.b+"+"+x.o,"low"+x.low,"=>",x.en,x.mm,"| now:",x.hw,"=",x.e.slice(0,40),x.s);
