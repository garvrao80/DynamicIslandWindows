// Times are relative to each exact preview URL, not to the start of the song.
function createCaptions(pane, audio, seek) {
  const cache=new Map();
  let rows=[], active=-1, revision=0;
  const clean=text=>text.replace(/\r/g,"").trim();
  function excerpt(lrc,track){
    const timed=[];
    for(const match of lrc.matchAll(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/gm)){
      const stamp=60*Number(match[1])+Number(match[2]);
      const at=stamp-track.offset;
      if(at<track.clipLength)timed.push({at,text:clean(match[3])||"♪"});
    }
    timed.sort((a,b)=>a.at-b.at);
    const start=timed.findLastIndex(line=>line.at<=0);
    const result=timed.slice(Math.max(start,0));
    if(result.length<2)throw Error("No timed excerpt");
    if(result[0].at>.6)result.unshift({at:0,text:"♪"});
    result[0].at=0;
    return result;
  }
  async function retrieve(track){
    for(let attempt=0;;attempt++){
      let delay=attempt===0?360:1100;
      try{
        const res=await fetch("https://lrclib.net/api/get/"+track.lrc,{signal:AbortSignal.timeout(4500)});
        if(res.ok)return excerpt((await res.json()).syncedLyrics,track);
        const retry=Number(res.headers?.get("retry-after"));
        if(res.status===404||retry>5)break;
        delay=Math.max(delay,retry*1000);
      }catch{
        // Short network failures shouldn't require a new click or interrupt audio.
      }
      if(attempt===2)break;
      await new Promise(resolve=>setTimeout(resolve,delay));
    }
    throw Error("Lyrics unavailable");
  }
  function read(track){
    if(!cache.has(track.lrc)){
      const entry={};
      entry.pending=retrieve(track).then(lines=>{
        entry.lines=lines;
        return lines;
      }).catch(err=>{
        cache.delete(track.lrc);
        throw err;
      });
      cache.set(track.lrc,entry);
    }
    return cache.get(track.lrc).pending;
  }
  function center(){
    const row=pane.children[active];
    if(!row)return;
    pane.style.transform="translateY("+(-row.offsetTop-row.offsetHeight/2)+"px)";
  }
  new ResizeObserver(center).observe(pane);
  function sync(){
    const index=rows.findLastIndex(row=>row.at<=audio().currentTime+.001);
    if(index===active||index<0)return;
    pane.children[active]?.removeAttribute("aria-current");
    active=index;
    pane.children[index].setAttribute("aria-current","true");
    center();
    window.dispatchEvent(new Event("captionchange"));
  }
  function paint(lines,retry){
    active=-1;
    rows=lines;
    pane.replaceChildren(...lines.map(({at,text})=>{
      const btn=document.createElement("button");
      btn.textContent=text;
      btn.disabled=at==null&&!retry;
      btn.onclick=retry||(()=>seek(at));
      return btn;
    }));
    pane.style.transition="none";
    if(lines[0].at==null){
      active=0;
      pane.children[0].setAttribute("aria-current","true");
      center();
      window.dispatchEvent(new Event("captionchange"));
    }else sync();
    requestAnimationFrame(()=>requestAnimationFrame(()=>pane.style.transition=""));
  }
  async function select(track){
    const ticket=++revision;
    if(!track){ rows=[]; active=-1; pane.replaceChildren(); return }
    if(track.sampleLines){paint(track.sampleLines);return}
    const ready=cache.get(track.lrc)?.lines;
    if(ready){paint(ready);return}
    paint([{text:"Loading lyrics…"}]);
    try{
      const lines=await read(track);
      if(ticket===revision)paint(lines);
    }catch{
      if(ticket===revision)paint([{text:"Lyrics unavailable · Retry"}],()=>select(track));
    }
  }
  // A failed warm-up must not interrupt the current song; select retries it.
  function preload(track){if(!track.sampleLines)read(track).catch(()=>{})}
  return {select,sync,preload};
}
