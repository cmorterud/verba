// Reads every Vulgate word as the popup would read it alone, next to the Douay-Rheims English of its verse:
// dr.json -> aligned.json. Used by analyze.py and by the batch tool's `senses` items (tools/batch/items/senses.js).
//   node tools/douay/extract.js [workdir]      (default /tmp/douay-work)
"use strict";
const fs=require("fs"),path=require("path");
const ROOT=path.resolve(__dirname,"..","..");
const WORK=process.argv[2]||"/tmp/douay-work";
const Engine=require(ROOT+"/engine.js"),L=require(ROOT+"/lookup.js"),T=require(ROOT+"/tests/lib/texts.js"),WL=require(ROOT+"/tools/wordlist.js");
const en=new Engine(require(ROOT+"/data.json"));L.setEngine(en);
const dr=JSON.parse(fs.readFileSync(path.join(WORK,"dr.json"),"utf8"));
const bible=T.load("bible");
const cache=new Map();
function read(w){const n=Engine.norm(w);if(cache.has(n))return cache.get(n);
  const gs=L.groupResults(en.analyze(w));let r=null;
  if(gs.length){const g=gs[0];const it=g.items.slice().sort((a,b)=>b.score-a.score)[0];const e=g.fam||it.e;if(!e){cache.set(n,null);return null;}
    const hw=g.fam?en.dictionaryForm(g.fam):L.headword(it);
    r={h:hw.text||L.displayForm(it),pos:e.pos,mean:L.cleanMean(e.mean),id:e.id!==undefined?e.id:null,
       alts:gs.slice(1,5).map(x=>{const i2=x.items.slice().sort((a,b)=>b.score-a.score)[0];const e2=x.fam||i2.e;if(!e2)return null;const h2=x.fam?en.dictionaryForm(x.fam):L.headword(i2);return {h:h2.text||L.displayForm(i2),pos:e2.pos,mean:L.cleanMean(e2.mean)}}).filter(Boolean)};}
  cache.set(n,r);return r;}
const out=[];let miss=0,tot=0;
bible.books.forEach((b,bi)=>{const book=dr.order[bi];
  for(const p of b.paras){tot++;const en_=(dr.b[book]||{})[p.ch]?.[p.v];if(!en_){miss++;continue;}
    out.push({ref:`${b.entry.code} ${p.k}`,en:en_,w:T.words(p.t).map(w=>[w,read(w)])});}});
console.error("verses",tot,"no DR match",miss);
fs.writeFileSync(path.join(WORK,"aligned.json"),JSON.stringify(out));
