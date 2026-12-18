// Ten visual arrangements of the three original demo pieces. No streams,
// logins, lyric requests or media downloads are needed for playback.
const collection=[
  [0,"Moonrise",220,"#824ace","#ff91bb"],
  [1,"Golden Hour",196,"#c13c32","#ff956a"],
  [2,"Orchid Sky",174.61,"#117580","#70f6dc"],
  [2,"Orchid Sky · Bloom",220,"#9b4196","#ffbfdd"],
  [0,"Moonrise · Midnight",164.81,"#2352ba","#76d5ff"],
  [1,"Golden Hour · Dusk",246.94,"#be3e76","#ffad90"],
  [1,"Golden Hour · Alpine",146.83,"#914ab7","#ffb2d0"],
  [0,"Moonrise · Stone",196,"#636389","#c6dbff"],
  [2,"Orchid Sky · Rush",233.08,"#c03826","#ff875a"],
  [0,"Moonrise · Coast",261.63,"#4e66ae","#dda2ff"]
].map(([piece,title,root,base,light])=>({...tracks[piece],title,root,base,light}));
const $=s=>document.querySelector(s);
const sceneRoot=$(".screen"),list=$(".captions"),island=$(".island"),slider=$("input");
const motionOff=matchMedia("(prefers-reduced-motion: reduce)");
const duration=32;
let index=0,position=0,beat=-1,line=-1,playing=false,muted=false;
let context,master,started=0,frameId=0,transitioning=false;
function artwork(el,i){
  el.style.backgroundImage=i===9?"url(cover.webp)":"url(records.webp)";
  el.style.backgroundSize=i===9?"cover":"300% 300%";
  el.style.backgroundPosition=(i%3*50)+"% "+(Math.floor(i/3)*50)+"%";
}
const sleeves=collection.map((item,i)=>{
  const button=document.createElement("button");
  button.className="sleeve loaded";
  button.title=item.title;
  button.setAttribute("aria-label","Play demo: "+item.title);
  button.style.setProperty("--glow",item.light);
  artwork(button,i);
  button.onclick=()=>{selectPiece(i);play()};
  $(".gallery").append(button);
  return button;
});
function centerLine(){
  const active=list.children[line];
  if(active)list.style.transform="translateY("+(-active.offsetTop-active.offsetHeight/2)+"px)";
}
new ResizeObserver(centerLine).observe(list);
function display(){
  const n=Math.min(7,Math.floor(position/4));
  if(line!==n){
    list.children[line]?.removeAttribute("aria-current");
    line=n;
    list.children[line].setAttribute("aria-current","true");
    centerLine();
    window.dispatchEvent(new Event("captionchange"));
  }
  slider.value=position;
  slider.style.setProperty("--elapsed",position/duration*100+"%");
  $("time").textContent="0:"+String(Math.floor(position)).padStart(2,"0");
  slider.setAttribute("aria-valuetext",$("time").textContent);
}
function cancelSweep(){
  transitioning=false;
  window.dispatchEvent(new Event("cancelimpact"));
}
function selectPiece(i,automatic=false){
  if(!automatic)cancelSweep();
  transitioning=false;
  index=(i+collection.length)%collection.length;
  const item=collection[index];
  position=0;beat=line=-1;
  if(context)started=context.currentTime;
  sleeves.forEach((el,k)=>el.setAttribute("aria-pressed",k===index));
  sceneRoot.style.setProperty("--tone",item.base);
  sceneRoot.style.setProperty("--accent",item.light);
  for(const cover of document.querySelectorAll(".album,.thumb"))artwork(cover,index);
  $(".now strong").textContent=$("#song").textContent=item.title;
  $(".now span").textContent=$("#by").textContent=item.artist;
  list.replaceChildren(...Array.from({length:8},(_,i)=>{
    const button=document.createElement("button");
    button.textContent=item.lines[(i+8*Math.floor(index/3))%item.lines.length];
    button.onclick=()=>{seek(i*4);if(!playing)play()};
    return button;
  }));
  display();
  window.dispatchEvent(new CustomEvent("selection",{detail:{i:index,t:item,automatic}}));
  drawWaves();
}
function updateControls(){
  sceneRoot.dataset.playback=playing?"playing":"paused";
  const label=playing?"Pause demo":"Play demo";
  for(const button of document.querySelectorAll("#toggle,[data-act=toggle]")){
    button.setAttribute("aria-label",label);
    button.querySelector("use").setAttribute("href",playing?"#pause":"#play");
  }
  $("#audio span").textContent=label;
  $("#volume use").setAttribute("href",muted?"#quiet":"#sound");
  $("#volume").title=muted?"Unmute demo":"Mute demo";
  $("#volume").setAttribute("aria-label",$("#volume").title);
  if(master)master.gain.setTargetAtTime(playing&&!muted ? .11 : 0,context.currentTime,.025);
}
function play(){
  if(!context){
    context=new AudioContext();
    master=context.createGain();
    master.gain.value=0;
    master.connect(context.destination);
  }
  context.resume();
  started=context.currentTime-position;
  playing=true;
  updateControls();
  cancelAnimationFrame(frameId);
  tick();
}
function toggle(){
  if(!playing){play();return}
  playing=false;
  cancelAnimationFrame(frameId);
  cancelSweep();
  updateControls();
}
function seek(t){
  cancelSweep();
  position=Math.min(duration-.01,t);
  if(context)started=context.currentTime-position;
  beat=-1;display();
}
function tick(){
  if(!playing)return;
  position=context.currentTime-started;
  if(position>=duration){
    selectPiece(index+1,transitioning);
  }else if(!transitioning&&position>=duration-1){
    transitioning=true;
    window.dispatchEvent(new CustomEvent("previewimpact",{detail:{
      next:collection[(index+1)%collection.length],impactMs:(duration-position)*1000
    }}));
  }
  const currentBeat=Math.floor(position*2);
  if(beat!==currentBeat){
    beat=currentBeat;
    if(!muted)playBeat(context,master,collection[index].root,beat);
  }
  display();
  if(!motionOff.matches)drawWaves();
  frameId=requestAnimationFrame(tick);
}
const strands=Array.from(document.querySelectorAll(".art>canvas,.silk canvas"));
function drawWaves(){
  strands.forEach((canvas,i)=>{
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    const w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.lineWidth=w/76;
    for(let j=0;j<3;j++){
      ctx.beginPath();
      ctx.strokeStyle=[collection[index].light,"#ffe7df",collection[index].base][j];
      for(let k=0;k<=64;k++){
        const x=k/64;
        const a=(.15+.07*Math.sin(position*4+i+j))*Math.sin(x*Math.PI)**.65;
        ctx.lineTo((i%2?1-x:x)*w,h*(.5+a*Math.sin(x*8+position*(3+j*.43)+j*2+i*.6)));
      }
      ctx.stroke();
    }
  });
}
function mode(name){
  island.dataset.mode=name;
  $(".hint span").textContent=name==="Full"?"Click a lyric to jump to it":"Tap the cover to expand";
  for(const b of document.querySelectorAll(".modes button"))b.setAttribute("aria-pressed",b.textContent===name);
  centerLine();
}
for(const b of document.querySelectorAll(".modes button"))b.onclick=()=>mode(b.textContent);
$(".album").onclick=()=>mode(island.dataset.mode==="Full"?"Mini":"Full");
$(".close").onclick=()=>mode("Mini");
slider.oninput=()=>seek(Number(slider.value));
$("#prev").onclick=()=>{selectPiece(index-1);play()};
$("#next").onclick=()=>{selectPiece(index+1);play()};
$("#audio").onclick=$("#toggle").onclick=toggle;
$("#volume").onclick=()=>{muted=!muted;updateControls()};
for(const b of document.querySelectorAll("[data-act]"))b.onclick=()=>$("#"+b.dataset.act).click();
sceneRoot.classList.add("records","original");
selectPiece(0);
updateControls();
