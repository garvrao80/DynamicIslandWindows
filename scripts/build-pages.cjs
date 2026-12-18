// Publish only the offline instrumental demo, never the collection player.
const fs=require("node:fs");
const path=require("node:path");
const source=path.resolve(__dirname,"../website");
const target=path.resolve(__dirname,"../dist/pages");
fs.mkdirSync(target,{recursive:true});
const files=[
  "original.js","public-demo.js","flight.js","island-sweep.js","style.css",
  "sweep/glass-wave-model.js","sweep/glass-wave-renderer.js",
  "three/build/three.module.min.js","three/LICENSE","LICENSE",
  "coast.webp","night.webp","cover.webp","records.webp","stream.webp",
  "inter-latin-wght-normal.woff2","mark.svg"
];
for(const file of files){
  const dest=path.join(target,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(path.join(source,file),dest);
}
const html=fs.readFileSync(path.join(source,"index.html"),"utf8")
  .replace(/<link rel="preconnect"[^>]+>/g,"")
  .replace(/<script defer src="(?:collection|captions|mix)\.js"><\/script>/g,"")
  .replace('src="demo.js"','src="public-demo.js"')
  .replace('<strong>Watch This</strong><span>Lil Uzi Vert</span>','<strong>Moonrise</strong><span>Arden Vale</span>')
  .replace(/<img src="night.webp" alt="">/g,"")
  .replace('aria-label="Pause demo"><svg><use href="#pause"','aria-label="Play demo"><svg><use href="#play"')
  .replace('class="timeline"><time>1:04','class="timeline"><time>0:00')
  .replace('max="192" value="64"><time>3:12','max="32" step="0.1" value="0"><time>0:32')
  .replace('aria-label="Synced lyrics" hidden','aria-label="Demo lyrics"')
  .replace('<span>Sound off</span>','<span>Play demo</span>')
  .replace(/<a hidden class="source".*?<\/a>/,'<a class="source" href="#privacy">About the music</a>')
  .replace(/Select a cover to hear.*?full track\./,"Click a cover here to play the original instrumental demo, then scroll to follow the sample lyrics.")
  .replace(/<details id="privacy">.*?<\/details>/,'<details id="privacy"><summary>What music plays on this page?</summary><p>These are original instrumental demos synthesized in your browser. The lyrics and artist names are illustrative. This page does not stream Spotify previews or require a sign-in.</p></details>');
if(!html.includes("public-demo.js")||/spotifycdn|scdn\.co|collection\.js|captions\.js|mix\.js|Watch This|Lil Uzi Vert/i.test(html)){
  throw Error("Unexpected collection content in the Pages build");
}
fs.writeFileSync(path.join(target,"index.html"),html);
const allowed=new Set([...files,"index.html"]);
for(const file of fs.readdirSync(target,{recursive:true})){
  if(fs.statSync(path.join(target,file)).isFile()&&!allowed.has(file.split(path.sep).join("/"))){
    throw Error("Unlisted file in Pages output: "+file);
  }
}
console.log("Original demo ready in dist/pages.");
