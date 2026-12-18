// Ship the same entry point and player as the website/ preview.
const fs=require("node:fs");
const path=require("node:path");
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
// Remove only the two obsolete files left by the previous demo-only build.
for(const name of ["public-demo.js","records.webp"]){
  fs.rmSync(path.join(target,name),{force:true});
}
for(const file of files){
  const dest=path.join(target,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(path.join(source,file),dest);
}
// Same ten covers, player, transitions and wheel as the prototype. Only the
// soundtrack and matching captions are local demos on the public site.
const {tracks}=require("../website/original.js");
const render=require("./render-demo.cjs");
const allowed=new Set(files);
const catalog=fs.readFileSync(path.join(source,"collection.js"),"utf8");
const records=JSON.parse(catalog.slice(catalog.indexOf("["),catalog.lastIndexOf("]")+1));
const roots=[220,196,174.61,220,164.81,246.94,146.83,196,233.08,261.63];
if(records.length!==roots.length)throw Error("Missing demo arrangement");
const demos=records.map(({title,artist,album,id,name,cover,base,light},i)=>{
  const piece=tracks[[0,1,2,2,0,1,1,0,2,0][i]];
  const filename="instrumental-"+i+".wav";
  fs.writeFileSync(path.join(target,filename),render(roots[i]));
  allowed.add(filename);
  const sampleLines=Array.from({length:16},(_,n)=>({
    at:n*2,text:piece.lines[(n+i*4)%piece.lines.length]
  }));
  return {title,artist:"Demo audio · "+artist,album,id,name,cover,base,light,
    preview:"./"+filename,sampleLines,clipLength:32,mixIn:2,mixOut:30};
});
fs.writeFileSync(path.join(target,"collection.js"),"const collection = "+JSON.stringify(demos,null,2)+";\n");
const publicPage=html
  .replace('<link rel="preconnect" href="https://p.scdn.co">',"")
  .replace(/Select a cover to hear.*?full track\./,"Select a cover to hear original demo audio with sample lyrics. The Spotify link opens the actual track.")
  .replace(/<details id="privacy">.*?<\/details>/,'<details id="privacy"><summary>What music plays here?</summary><p>The covers come from Spotify. The instrumentals and sample lyrics are original demos, not recordings or lyrics from the displayed albums. Use the Spotify link to hear the actual track.</p></details>');
if(/p\.scdn\.co|mp3-preview/.test(publicPage+JSON.stringify(demos)))throw Error("Unexpected streaming preview");
fs.writeFileSync(path.join(target,"index.html"),publicPage);
for(const file of fs.readdirSync(target,{recursive:true})){
  if(fs.statSync(path.join(target,file)).isFile()&&!allowed.has(file.split(path.sep).join("/"))){
    throw Error("Unlisted file in Pages output: "+file);
  }
}
console.log("Full Lyrics Island collection ready in dist/pages.");
