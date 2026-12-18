const $ = selector => document.querySelector(selector);
const tracks = [
  {name:"Moonrise", artist:"Arden Vale", hue:0, tint:"116 180 255", root:220, lines:[
    "The tide is coming in","We left our shoes behind","Salt on the windowsill","Your hand was holding mine",
    "The last train rolls away","Streetlights count the hours","The city glows","With every window gold",
    "And all along the coast","The lights are drifting out","I hear the ocean call","Beneath the evening clouds",
    "Hold on a little longer","Before the day is gone","The sky is turning over","And we’re still singing on",
    "We run into the sunset","Into the blue again","The horizon melts away","Your voice is in the wind",
    "There’s gold along the water","The sand is cooling down","Leave the lights behind us","Let the night come round"
  ]},
  {name:"Golden Hour",artist:"Indigo Bay",hue:0,tint:"255 158 102",root:196,lines:[
    "Half a world away","I can see the morning","Moving in slow motion","Across an empty bay",
    "Turn the radio low","Let the hours slide","Count the stars above us","On the other side"
  ]},
  {name:"Orchid Sky",artist:"Noa Lane",hue:75,tint:"255 136 235",root:174.61,lines:[
    "Violet on the ceiling","Orchid in the sky","Passing through the station","The clouds are rolling by",
    "The city folds around us","We take the long way home","The colors turn to silver","And the stars come out alone"
  ]}
];
const player = $(".island"), range = $("input"), roll = $(".roll");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let track = 0, position = 63, running = !reduced.matches, muted = true;
let lastTick = performance.now(), active = -1, phase = 0, note = -1, audio, master;
let lastSecond=-1;
const clock = s => Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function display() {
  const seconds=Math.floor(position);
  if(seconds===lastSecond)return;
  lastSecond=seconds;
  const index = Math.floor(position / 4);
  if (active !== index) {
    roll.children[active]?.removeAttribute("aria-current");
    roll.children[index].setAttribute("aria-current","true");
    roll.style.transform = "translateY(-"+(100*index/roll.children.length)+"%)";
    if (player.dataset.mode === "Glance") $("#by").textContent = roll.children[index].textContent;
    $(".now span").textContent = roll.children[index].textContent;
    active = index;
  }
  range.value = Math.floor(position);
  range.setAttribute("aria-valuetext",clock(position));
  range.style.setProperty("--elapsed",100*position/192+"%");
  $("time").textContent = clock(position);
}
function change(delta) {
  track = (track+delta+tracks.length)%tracks.length;
  const t = tracks[track];
  if(delta) position = 0;
  $("#song").textContent = t.name;
  $("#by").textContent = t.artist;
  $(".now strong").textContent=t.name;
  for(const img of document.querySelectorAll(".album img,.thumb img")){
    img.src=track===1?"cover.webp":"night.webp";
    img.style.filter="hue-rotate("+t.hue+"deg)";
  }
  for(const el of document.querySelectorAll(".atmosphere")){
    el.style.filter="hue-rotate("+[0,150,68][track]+"deg)";
  }
  lastSecond=-1;
  player.style.setProperty("--tint",t.tint);
  roll.style.transition="none";
  roll.replaceChildren();
  for(let i=0;i<48;i++) {
    const line = document.createElement("button");
    line.textContent = t.lines[i%t.lines.length];
    line.tabIndex = -1;
    line.onclick = () => {position = i*4; display()};
    roll.append(line);
  }
  active = note = -1;
  display();
  requestAnimationFrame(()=>requestAnimationFrame(()=>roll.style.transition=""));
  draw();
}
function mode(name) {
  player.dataset.mode = name;
  $(".hint span").textContent = name==="Full"?"Click a lyric to jump to it":"Tap the cover to expand";
  if(selected>=0){
    $(".hint span").textContent=name==="Full"?"LRCLIB · Click a line to seek":"Tap the cover to expand";
  }else $("#by").textContent = name==="Glance" ? roll.children[active].textContent : tracks[track].artist;
  document.querySelectorAll(".modes button").forEach(b=>b.setAttribute("aria-pressed",b.textContent===name));
}
document.querySelectorAll(".modes button").forEach(b=>b.onclick=()=>mode(b.textContent));
$(".album").onclick = () => mode(player.dataset.mode==="Full"?"Mini":"Full");
$(".close").onclick = () => {mode("Mini"); $(".album").focus({preventScroll:true})};
range.oninput = () => {
  if(selected>=0){
    cancelHandoff();
    preview.currentTime=Number(range.value);
    previewTime();
    return
  }
  position = Math.min(191.99,Number(range.value)); display()};
function icon(id,label,symbol) {
  const el = $(id);
  el.title = label;
  el.setAttribute("aria-label",label);
  el.querySelector("use").setAttribute("href","#"+symbol);
}
function playback() {
  cancelAnimationFrame(clockFrame);
  lastTick=performance.now();
  if(running)clockFrame=requestAnimationFrame(tick);
  document.body.classList.toggle("paused",!running);
  $("#audio span").textContent = muted?"Sound off":"Sound on";
  $("#audio").setAttribute("aria-pressed",!muted);
  icon("[data-act=toggle]",running?"Pause preview":"Play preview",running?"pause":"play");
  icon("#toggle", running?"Pause demo":"Play demo", running?"pause":"play");
  icon("#volume", muted?"Unmute instrumental demo":"Mute demo",muted?"quiet":"sound");
  if (master) master.gain.setTargetAtTime(muted||!running?0:.11, audio.currentTime,.04);
  note = -1;
}
$("#volume").onclick = () => {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
  }
  audio.resume();
  muted = !muted;
  if (!muted) running = true;
  playback();
};
document.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>$("#"+b.dataset.act).click());
// A quiet, locally synthesized backing track, only when the visitor opts in.
function soundtrack() {
  const beat = Math.floor(position*2);
  if (!audio || muted || note===beat) return;
  note = beat;
  const chord = [[0,4,7,11],[7,11,14,16],[5,9,12,16],[9,12,16,19]][Math.floor(beat/8)%4];
  function tone(key,level,duration) {
    const o = audio.createOscillator(), g = audio.createGain(), t=audio.currentTime;
    o.frequency.value=tracks[track].root*2**(key/12);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(level,t+.06);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(master);
    o.start();o.stop(t+duration);
  }
  if(beat%4===0) tone(chord[0]-12,.6,3);
  tone(chord[[0,2,1,3,2,1,3,1][beat%8]],.36,2.6);
}
const waves = Array.from(document.querySelectorAll(".art>canvas,.silk canvas,.album canvas,.thumb canvas"), c=>c.getContext("2d"));
const onScreen=new Set();
const visibility=new IntersectionObserver(items=>{
  for(const item of items){
    if(item.isIntersecting) onScreen.add(item.target);
    else onScreen.delete(item.target);
  }
  draw();
});
waves.forEach(ctx=>visibility.observe(ctx.canvas));
function draw() {
  waves.forEach((ctx,i)=>{
    if(!onScreen.has(ctx.canvas))return;
    const {width:w,height:h}=ctx.canvas;
    ctx.clearRect(0,0,w,h);
    const tint = ctx.canvas.closest(".silk") ? tracks[1].tint : selected<0?tracks[track].tint:
      collection[selected].light.slice(1).match(/../g).map(c=>parseInt(c,16)).join(" ");
    ctx.lineWidth=w/70;
    for(let j=0;j<3;j++){
      ctx.beginPath();
      ctx.strokeStyle=j===0?"#ffedda":"rgb("+tint+" / "+(j===1?.97:.64)+")";
      for(let k=0;k<=80;k++){
        const x=k/80;
        const a=(.165+.085*Math.sin(phase*(j+1)+i+j))*Math.sin(x*Math.PI)**.6;
        ctx.lineTo((i===3||i===5?1-x:x)*w,h*(.5+a*Math.sin(x*7.8+phase*(1+j*.21)+j*2+i*.4)));
      }
      ctx.stroke();
    }
  });
}
function tick(t) {
  const delta = (t-lastTick)/1000;
  if(delta>=1/36){
    lastTick=t;
    if(selected>=0){
      captions.sync();
      checkQueue();
      phase+=delta*1.55;
      if(!reduced.matches)draw();
    }else if(running){
      phase+=delta*2.3;
      position+=delta;
      if(position>=192) change(1);
      display();
      soundtrack();
      if(!reduced.matches)draw();
    }
  }
  if(running||(selected>=0&&!reduced.matches))clockFrame=requestAnimationFrame(tick);
}
let clockFrame;

// A selected record and the interactive lyric tutorial are separate modes.
const gallery=$(".gallery"), captionPane=$(".captions"), stage=$(".screen");
let selected=-1, lastPick=0;
const urlFor=t=>"https://open.spotify.com/track/"+t.id;
const label=t=>t.name+" · "+t.artist+" (explicit)";
// Two native players: prepare the next recording without disturbing the
// current lyric clock. Only promote it after its matching beat arrives.
const channels=[new Audio(),new Audio()];
for(const channel of channels){
  channel.preload="none";
  if(window.AudioContext)channel.crossOrigin="anonymous";
}
const mixer=createPreviewMixer(channels);
let preview=channels[0],queued=null,fadeFrame=0,fadeTimeout=0;
let handoff=null, mixFrame=0, blocked=false;
const spare=()=>channels.find(channel=>channel!==preview);
const captions=createCaptions($(".captions"),()=>preview,at=>{
  cancelHandoff();
  preview.currentTime=at;
  previewTime();
  if(preview.paused)playPreview();
});
function finishFade(){
  cancelAnimationFrame(fadeFrame);
  clearTimeout(fadeTimeout);
  fadeTimeout=0;
  spare().pause();
  mixer.set(preview);
}
function cancelHandoff(){
  if(!handoff)return;
  const notify=handoff.wave;
  handoff=null;
  cancelAnimationFrame(mixFrame);
  queued=null;
  finishFade();
  if(notify)window.dispatchEvent(new Event("cancelimpact"));
}
function switchChannel(track,autoplay){
  finishFade();
  blocked=false;
  const old=preview;
  if(autoplay)preview=spare();
  else stopPreview();
  if(!autoplay||queued!==track||preview.error)preview.src=track.preview;
  queued=null;
  if(old.paused||!autoplay||document.hidden){
    old.pause();
    mixer.set(preview,1,0,0,true);
    return;
  }
  // Explicit selections stay quick, without triggering an automatic sweep.
  mixer.set(preview,0,0,0,true);
  const begin=performance.now();
  function ramp(now){
    const fraction=Math.max(0,Math.min(1,(now-begin)/210));
    mixer.set(old,Math.cos(fraction*Math.PI/2));
    mixer.set(preview,Math.sin(fraction*Math.PI/2));
    if(fraction<1)fadeFrame=requestAnimationFrame(ramp);
    else finishFade();
  }
  fadeFrame=requestAnimationFrame(ramp);
  fadeTimeout=setTimeout(finishFade,290);
}
function checkQueue(){
  if(selected<0||preview.paused||preview.seeking||fadeTimeout||handoff||blocked)return;
  const left=preview.duration-preview.currentTime;
  if(!(left>0&&left<=9))return;
  const next=collection[(selected+1)%collection.length];
  const incoming=spare();
  if(queued!==next){
    queued=next;
    incoming.preload="auto";
    incoming.src=next.preview;
    captions.preload(next);
  }
  // Align an attack in the new clip to one near the end of this clip.
  // Never fade out a healthy stream to make room for an unbuffered one.
  if(preview.currentTime>=collection[selected].mixOut-next.mixIn &&
     incoming.readyState>=3&&!incoming.error&&!incoming.seeking)beginMix();
}
function beginMix(){
  const index=(selected+1)%collection.length,next=collection[index];
  const to=spare(),from=preview;
  if(queued!==next||to.error)to.src=next.preview;
  queued=null;
  const left=Math.max(0,from.duration-from.currentTime);
  const pivot=Math.min(next.mixIn,left*.72);
  const mix=handoff={from,to,index,pivot,tail:Math.max(.08,left-pivot),wave:false};
  mixer.set(to,0,1,1,true);
  to.play().catch(()=>{
    // The ended fallback can promote the new player before play() settles.
    if(preview===to&&mix.ticket===requestId){
      cancelHandoff();
      previewUI("failed");
    }else if(handoff===mix){
      cancelHandoff();
      blocked=true;
    }
  });
  function run(){
    if(handoff!==mix)return;
    updateMix();
    if(handoff===mix)mixFrame=requestAnimationFrame(run);
  }
  run();
}
function updateMix(){
  if(!handoff)return;
  const mix=handoff;
  const {from,to,index,pivot,tail}=mix;
  const t=to.currentTime;
  const ended=from.ended||from.currentTime>=from.duration;
  // If playback stalled before the handoff, leave the old deck audible.
  if(!ended&&(to.paused||to.readyState<3)){
    if(preview===from)mixer.set(from);
    return;
  }
  if(!mix.wave&&(ended||t>=pivot-1)){
    mix.wave=true;
    window.dispatchEvent(new CustomEvent("previewimpact",{
      detail:{next:collection[index],impactMs:Math.max(0,pivot-t)*1000}
    }));
  }
  if(ended||t>=pivot+tail){
    mixer.set(to);
  }else{
    mixer.blend(from,to,t,pivot,tail);
  }
  if(preview===from&&(ended||t>=pivot)){
    preview=to;
    mix.ticket=++requestId;
    showRecord(index,true);
  }
  if(ended||t>=pivot+tail){
    handoff=null;
    cancelAnimationFrame(mixFrame);
    from.pause();
  }
}
function naturalEnd(){
  if(selected<0||stage.dataset.playback!=="playing")return;
  if(handoff){updateMix();return}
  if(blocked){previewUI("paused");return}
  // A late seek or a slow network can bypass the normal overlap.
  beginMix();
}
let requestId=0;
function previewUI(state){
  if(selected<0)return;
  const t=collection[selected];
  const playing=state==="playing";
  const label=state==="failed"?"Retry preview":playing?"Pause preview":"Play preview";
  for(const control of ["[data-act=toggle]","#toggle"])icon(control,label+": "+t.title,playing?"pause":"play");
  stage.dataset.playback=state;
  $("#audio span").textContent=playing?"Pause preview":"Play preview";
  $(".now span").textContent=$("#by").textContent=state==="failed"?"Preview unavailable · Retry":t.artist;
}
function previewTime(){
  if(selected<0)return;
  captions.sync();
  const length=Number.isFinite(preview.duration)?preview.duration:0;
  const elapsed=preview.currentTime||0;
  range.disabled=!length;
  range.max=length||1;
  range.step=.1;
  range.value=elapsed;
  range.style.setProperty("--elapsed",(length?elapsed*100/length:0)+"%");
  range.setAttribute("aria-label","Preview position");
  range.setAttribute("aria-valuetext",clock(elapsed));
  $("time").textContent=clock(elapsed);
  $(".timeline time:last-child").textContent=length?clock(length):"–:––";
}
function stopPreview(){
  cancelHandoff();
  ++requestId;
  finishFade();
  preview.pause();
  previewUI("paused");
}
function playPreview(){
  mixer.enable();
  blocked=false;
  const ticket=++requestId;
  const t=collection[selected];
  if(preview.src!==t.preview||preview.error)preview.src=t.preview;
  if(preview.ended)preview.currentTime=0;
  previewUI("playing");
  preview.play().catch(()=>{
    if(ticket===requestId){finishFade();previewUI("failed")}
  });
}
for(const channel of channels){
  const latest=fn=>()=>{if(channel===preview)fn()};
  channel.onended=()=>{
    if(!channel.ended)return;
    if(channel===handoff?.from)updateMix();
    else if(channel===preview)naturalEnd();
  };
  channel.onpause=latest(()=>{
    if(channel.paused&&!channel.ended&&!channel.error){
      cancelHandoff();
      previewUI("paused");
    }
  });
  channel.onplaying=latest(()=>{if(!channel.paused)previewUI("playing")});
  channel.onerror=latest(()=>{if(channel.error){cancelHandoff();finishFade();previewUI("failed")}});
  channel.onloadedmetadata=channel.onseeked=latest(previewTime);
  channel.ontimeupdate=()=>{
    if(handoff)updateMix();
    if(channel===preview){previewTime();checkQueue()}
  };
}
for(const [i,t] of collection.entries()){
  const el=document.createElement("button");
  el.className="sleeve";
  el.setAttribute("aria-label","Play preview: "+label(t));
  el.style.setProperty("--glow",t.light);
  el.dataset.title=t.title;
  el.title=label(t)+" · "+t.album;
  const img=new Image();
  img.alt="";
  img.referrerPolicy="no-referrer";
  img.onload=()=>el.classList.add("loaded");
  img.onerror=()=>el.classList.add("unavailable");
  img.src=t.cover;
  el.append(img);
  gallery.append(el);
  el.onclick=()=>pick(i);

}

function view(records){
  stage.classList.toggle("records",records);
  captionPane.hidden=!records;
  roll.hidden=records;
  $(".lyrics").setAttribute("aria-label","Select a line to seek");
  $(".now").setAttribute("aria-live",records?"polite":"off");
  $(".source").hidden=false;
  $(".finale h2").textContent=records?"Synced lyrics":"Try Lyrics Island";
  $("#audio span").textContent=records?"Play preview":muted?"Sound off":"Sound on";
  $("#show-demo").textContent=records?"Demo":"Collection";
  $("#show-demo").href=records?"#experience":"#top";
}
function setPick(i){
  for(let j=0;j<collection.length;j++){
    gallery.children[j].setAttribute("aria-pressed",i===j);
  }
}
function pick(index,autoplay=true){
  cancelHandoff();
  const i=(index+collection.length)%collection.length;
  const t=collection[i];
  if(selected===-1){
    muted=true;running=false;playback();
    document.body.classList.remove("paused");
    if(!reduced.matches)clockFrame=requestAnimationFrame(tick);
    view(true);
    $("#audio").removeAttribute("aria-pressed");
  }
  switchChannel(t,autoplay);
  showRecord(i,false);
  if(autoplay)playPreview();
}
function showRecord(i,automatic){
  const t=collection[i];
  if(!automatic&&selected>=0&&!reduced.matches){
    for(const node of document.querySelectorAll(".now,.info,.thumb,.album")){
      node.animate([{opacity:.38,translate:"0 3px"},{opacity:1,translate:"0 0"}],{duration:300,easing:"ease-out"});
    }
  }
  selected=lastPick=i;
  setPick(i);
  stage.style.setProperty("--accent",t.light);
  stage.style.setProperty("--tone",t.base);
  $(".atmosphere").style.filter="";
  $(".source").href=urlFor(t);
  $(".source").title="Open "+t.name+" on Spotify";
  $(".source").setAttribute("aria-label",$(".source").title);
  $(".now strong").textContent=$("#song").textContent=t.title;
  $(".now span").textContent=$("#by").textContent=t.artist;
  $(".now").title=$(".info").title=label(t);
  for(const img of document.querySelectorAll(".album img,.thumb img")){
    img.style.filter="";
    img.referrerPolicy="no-referrer";
    img.src=t.cover;
  }
  previewTime();
  previewUI(automatic?"playing":"paused");
  captions.select(t);
  mode(player.dataset.mode);
  window.dispatchEvent(new CustomEvent("selection",{detail:{i,t,automatic}}));
  draw();
}

function tutorial(){
  cancelAnimationFrame(clockFrame);
  stopPreview();
  range.disabled=false;
  range.step=1;
  range.max=192;
  range.setAttribute("aria-label","Demo position");
  $(".timeline time:last-child").textContent="3:12";
  selected=-1;
  captions.select(null);
  setPick(-1);
  view(false);
  $(".now").title=$(".info").title="";
  window.dispatchEvent(new CustomEvent("selection",{detail:{i:-1}}));
  $(".lyrics").scrollTop=0;
  change(0);mode("Full");
  running=!reduced.matches;
  playback();
}
$("#show-demo").onclick=e=>{
  e.preventDefault();
  const goDemo=selected!==-1;
  if(goDemo)tutorial();else pick(lastPick,false);
  location.hash=goDemo?"experience":"top";
};
$("#audio").onclick=()=>{
  if(selected===-1)$("#volume").click();
  else $("#toggle").click();
};
$("#prev").onclick=()=>selected<0?change(-1):pick(selected-1);
$("#next").onclick=()=>selected<0?change(1):pick(selected+1);
$("#toggle").onclick=()=>{
  if(selected>=0){ if(preview.paused&&!handoff)playPreview();else stopPreview() }
  else {running=!running;playback()}
};
pick(0,false);

new ResizeObserver(draw).observe(player);
reduced.onchange=()=>{if(reduced.matches && selected<0){running=false;playback()}};
document.addEventListener("visibilitychange",()=>{lastTick=performance.now()});
