// Ship the same entry point and player as the website/ preview.
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const source=path.resolve(__dirname,"../website");
const target=path.resolve(__dirname,"../dist/pages");
const scripts=["original.js","collection.js","captions.js","mix.js","demo.js","flight.js","island-sweep.js"];
const files=[
  "index.html",...scripts,"style.css",
  "sweep/glass-wave-model.js","sweep/glass-wave-renderer.js",
  "three/build/three.module.min.js","three/LICENSE","LICENSE",
  "coast.webp","night.webp","cover.webp","stream.webp",
  "inter-latin-wght-normal.woff2","mark.svg"
];
const html=fs.readFileSync(path.join(source,"index.html"),"utf8");
const loaded=Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g),match=>match[1]);
if(loaded.join(",")!==scripts.join(",")){
  throw Error("Expected the full collection player and its dependencies in load order.");
}
fs.mkdirSync(target,{recursive:true});
// Clear generated assets from earlier demo builds in reused output folders.
const legacyAudio=Array.from({length:10},(_,i)=>"instrumental-"+i+".wav");
for(const name of ["public-demo.js","records.webp",...legacyAudio]){
  fs.rmSync(path.join(target,name),{force:true});
}
for(const file of files){
  const dest=path.join(target,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  if(file!=="index.html")fs.copyFileSync(path.join(source,file),dest);
}
// A new page URL alone doesn't invalidate cached styles or player scripts.
let entry=html;
for(const file of ["style.css",...scripts]){
  const content=fs.readFileSync(path.join(target,file),"utf8").replaceAll("\r\n","\n");
  const version=createHash("sha256").update(content).digest("hex").slice(0,12);
  entry=entry.replace(`"${file}"`,`"${file}?v=${version}"`);
}
fs.writeFileSync(path.join(target,"index.html"),entry);
const allowed=new Set(files);
for(const file of fs.readdirSync(target,{recursive:true})){
  if(fs.statSync(path.join(target,file)).isFile()&&!allowed.has(file.split(path.sep).join("/"))){
    throw Error("Unlisted file in Pages output: "+file);
  }
}
console.log("Full Lyrics Island collection ready in dist/pages.");
