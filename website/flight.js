// One reversible camera move tied to native scroll. No wheel or touch interception.
const one = s=>document.querySelector(s);
const scene=one(".screen"), journey=one(".journey"), deck=one(".deck"), title=one(".title-block");
const finale=one(".finale"), words=one(".lyric-space"), cue=one(".scrollcue");
const covers=Array.from(document.querySelectorAll(".sleeve"));
const still=matchMedia("(prefers-reduced-motion: reduce), (max-height:560px)");
const clamp=x=>Math.max(0,Math.min(1,x));
// The feature tiles are below the 3D stage, so only draw on pointer input.
const glassHover=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
for(const tile of document.querySelectorAll("#features .illustration")){
  let pending=0;
  tile.addEventListener("pointermove",event=>{
    if(!glassHover.matches||event.pointerType==="touch")return;
    cancelAnimationFrame(pending);
    pending=requestAnimationFrame(()=>{
      const box=tile.getBoundingClientRect();
      const x=clamp((event.clientX-box.left)/box.width);
      const y=clamp((event.clientY-box.top)/box.height);
      tile.style.setProperty("--glint",x*100+"% "+y*100+"%");
      tile.style.setProperty("--rx",(0.5-y)*4+"deg");
      tile.style.setProperty("--ry",(x-0.5)*5+"deg");
    });
  });
  tile.addEventListener("pointerleave",()=>cancelAnimationFrame(pending));
}
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
// Gather briefly before the sweep. Audio owns the handoff and can
// cancel it independently of animation frames.
let pulse=null;
const bell=(x,width)=>Math.exp(-((x/width)**2));
function clearPulse(){
  if(!pulse.released){
    scene.style.setProperty("--tone",pulse.previous.base);
    scene.style.setProperty("--accent",pulse.previous.light);
  }
  window.islandSweep?.end();
  pulse=null;
  scene.classList.remove("gather","release");
  compose(progress);
  request();
}
window.addEventListener("previewimpact",({detail:{next,impactMs}})=>{
  if(pulse)clearPulse();
  if(still.matches||!shown||document.hidden)return;
  pulse={next,previous:collection[current],at:performance.now(),wait:impactMs/1000,
    radius:0,power:0,exit:0,entry:0,depth:0,age:0};
  scene.classList.add("gather");
  scene.style.setProperty("--tone",next.base);
  scene.style.setProperty("--accent",next.light);
  request();
});
window.addEventListener("cancelimpact",()=>{if(pulse)clearPulse()});
function advancePulse(t){
  const age=Math.max(0,(t-pulse.at)/1000);
  if(still.matches||document.hidden||age>(window.islandSweep?4.19:2.35)){
    clearPulse();
    return;
  }
  pulse.age=age;
  pulse.exit=pulse.released?0:smooth(.15,.58,age);
  pulse.entry=pulse.released?Math.pow(1-clamp((age-pulse.wait)/1.04),3):0;
  pulse.depth=-.42*bell(age-.24,.14)+.18*bell(age-.45,.16);
  window.islandSweep?.paint(pulse,w,h);
}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&pulse)clearPulse()});
// x%, y%, size, yaw, roll and depth. Stagger the close and distant
// sleeves independently to keep open space around the central controls.
const wide=[
  [12.5,44,14.6,17,-12,1.02],[83,27,10.6,-16,11,1.49],
  [25,75,8.4,16,10,1.79],[97,45,8,-20,15,1.15],
  [24,19,8.6,15,11,1.62],[85,62,14.6,-18,13,1.04],
  [4.7,73,10,22,-9,1.32],[73,80,7.2,-16,-10,1.81],
  [3.8,20,7,20,-13,1.29],[65,15,5.7,-15,-6,1.9]
];
const medium=[
  [8,24,15],[81,19,10],[14,82,9],[97,38,12],
  [34,17,8],[92,75,15],[2,65,11],[70,84,8],
  [4.2,46,9],[62,20,6.8]
];
const phone=[
  [12,20,19],[82,18,14],[29,82.5,12],[97,41,14],
  [35,15.7,11],[89,80,18],[7,75.5,13],[59,77.5,14],
  [3.8,39,12],[57,21,11.5]
];
let w,h,travel,layout,progress=0,target=0,raf=0,last=0,shown=true,drawField;
const lines=Array.from({length:10},()=>{
  const el=document.createElement("div");el.className="verse-line";words.append(el);return el;
});
let current=0;
// Scroll controls a finite arc. Playback keeps its own cursor while the
// listener browses; neither input changes the page position or seeks audio.
const ribbon=document.createElement("div");
ribbon.className="ribbon";
words.append(ribbon);
const wheel={
  rows:[], centers:[], radius:1, playing:0, cursor:0,
  browsing:false, anchor:null, idle:0, first:null
};
const wheelFraction=p=>clamp((p-.218)/.402);
const inPassage=p=>p>.116&&p<.735;
function measureWheel(){
  if(!w||!h||!wheel.rows.length)return;
  // Wrapped lines need more space around the cylinder than one-line lyrics.
  const heights=wheel.rows.map(row=>row.offsetHeight);
  wheel.radius=Math.max(Math.min(w*.49,h*.35),Math.max(...heights)*1.42);
  let distance=0;
  wheel.centers=heights.map((height,i)=>{
    if(i)distance+=Math.max((heights[i-1]+height)/2,Math.min(w*.115,h*.126));
    return distance;
  });
  renderWheel(progress);
}
const rowSizes=new ResizeObserver(measureWheel);
function updateRibbon(){
  const source=one(".captions");
  const active=Array.from(source.children).findIndex(row=>row.hasAttribute("aria-current"));
  if(active<0)return;
  const fresh=wheel.first!==source.firstChild;
  wheel.playing=active;
  if(fresh){
    wheel.first=source.firstChild;
    rowSizes.disconnect();
    wheel.rows=Array.from(source.children,child=>{
      const line=document.createElement("div");
      line.textContent=child.textContent;
      return line;
    });
    ribbon.replaceChildren(...wheel.rows);
    wheel.rows.forEach(row=>rowSizes.observe(row));
    wheel.cursor=active;
    wheel.anchor=null;
    measureWheel();
  }
  if(!inPassage(progress))wheel.cursor=active;
  wheel.rows.forEach((row,i)=>row.classList.toggle("lit",i===active));
  request();
}
function follow(){
  wheel.browsing=false;
  wheel.anchor=null;
  clearTimeout(wheel.idle);
  request();
}
function browse(){
  if(current<0||still.matches||!inPassage(target)){
    follow();
    return;
  }
  if(!wheel.browsing){
    // After automatic follow, pick up exactly where the wheel is now.
    const at=wheelFraction(progress);
    wheel.anchor=at>0&&at<1?{at,line:wheel.cursor}:null;
    wheel.browsing=true;
  }
  clearTimeout(wheel.idle);
  wheel.idle=setTimeout(follow,1000);
}
function manualCursor(p){
  const u=wheelFraction(p), last=wheel.rows.length-1;
  const a=wheel.anchor;
  if(!a)return u*last;
  return u<a.at ? a.line*u/a.at : a.line+(last-a.line)*(u-a.at)/(1-a.at);
}
function renderWheel(p){
  const {centers,rows,radius}=wheel;
  if(current<0||!centers.length||!inPassage(p))return;
  if(wheel.browsing)wheel.cursor=manualCursor(p);
  const index=Math.floor(wheel.cursor);
  const from=centers[index], to=centers[index+1]??from;
  const center=from+(to-from)*(wheel.cursor-index);
  const yaw=(.43-p)*.8;
  rows.forEach((row,i)=>{
    const outgoing=pulse?.exit||0;
    const incoming=pulse?.entry||0;
    const lag=Math.min(.32,Math.abs(i-wheel.cursor)*.085);
    const lift=clamp(incoming/(1-lag));
    const angle=(centers[i]-center)/radius-.25*outgoing+.51*lift;
    const d=Math.abs(angle);
    if(d>=1.46){
      row.style.opacity=0;
      return;
    }
    const y=Math.sin(angle)*radius;
    const z=(Math.cos(angle)-1)*radius*1.65-radius*(outgoing*.84+lift*.95);
    row.style.opacity=(1-smooth(0,1.46,d))**2*(1-outgoing)*(1-smooth(.2,.98,lift));
    row.style.transform="translateY(-50%) rotateY("+yaw+"rad) translate3d(0,"+y+"px,"+z+"px) rotateX("+(-angle)+"rad)";
  });
}
updateRibbon();
window.addEventListener("captionchange",updateRibbon);
function verse(){
  const trackLines=one(".roll").children;
  if(trackLines.length)lines.forEach((el,i)=>{el.textContent=trackLines[(i+10)%trackLines.length].textContent});
}
window.addEventListener("selection",({detail})=>{
  if(detail.automatic&&pulse&&pulse.next===detail.t){
    scene.classList.replace("gather","release");
    pulse.released=true;
    advancePulse(performance.now());
  }else if(pulse)clearPulse();
  follow();
  current=detail.i;
  if(current<0)verse();
  compose(progress);
  request();
});
new MutationObserver(verse).observe(one(".roll"),{childList:true});
let px=0,py=0,aimX=0,aimY=0;
scene.addEventListener("pointermove",event=>{
  if(still.matches||event.pointerType==="touch"||target>.24)return;
  aimX=event.clientX/w-.5;
  aimY=event.clientY/h-.5;
  request();
},{passive:true});
scene.addEventListener("pointerleave",()=>{aimX=aimY=0;request()});
function fade(el,a){
  el.style.opacity=a;
  if(el.inert!==(a<.28))el.inert=a<.28;
}
function compose(p){
  const flat=still.matches;
  const s=flat?0:p;
  const enter=smooth(0,.26,s), exit=smooth(.61,.89,s);
  const lunge=pulse?.depth||0;
  const dolly=s*3.35;
  covers.forEach((el,i)=>{
    const [x,y,size,turn,roll,depth]=layout[i];
    const k=dolly/depth, distance=Math.max(.17,1-k);
    const edge=.48+(y*.01-.48)/distance;
    const opacity=(1-smooth(.46,.8,k))*(1-smooth(.02,.19,s)*(1-smooth(.068,.165,edge)* (1-smooth(.85,.953,edge))));
    el.disabled=opacity<.35;
    el.style.opacity=opacity;
    if(!opacity)return;
    const near=clamp((1.95-depth)/.95);
    let crest=0;
    if(pulse?.power){
      const r=Math.hypot((x-50)*w,(y-55)*h)/(100*Math.hypot(w,h)*distance);
      crest=pulse.power*Math.exp(-(((r-pulse.radius)/.075)**2));
    }
    const z=1000*(1-distance)+distance*(lunge*(80+near*73)+crest*(18+near*25));
    const drift=flat?0:(5+near*18)*(1-smooth(0,.25,s));
    const shift="translate3d("+(-px*drift+(x-50)*crest*.31)+"px,"+(-py*drift+(y-55)*crest*.31)+"px,"+z+"px) ";
    el.style.transform="translate(-50%,-50%) "+shift+"rotateZ("+(roll+20*k*Math.sign(roll))+"deg) rotateY("+(turn*(1-k*.83)+px*drift*.47)+"deg) rotateX("+(-4+10*k-py*drift*.36)+"deg)";
  });
  fade(title,1-smooth(.018,.19,s));
  title.style.transform="perspective(980px) translate3d(0,"+(enter*h*.24)+"px,"+(enter*(w<710?180:490)+lunge*118)+"px) rotateX("+(-enter*29)+"deg)";
  fade(deck,1-smooth(.715,.825,s));
  deck.style.transform="translate(-50%,-50%) perspective(960px) translate3d(0,"+((-enter*.102+exit*.37)*h)+"px,"+(enter*48+exit*154+lunge*82)+"px) rotateX("+(-14*enter+exit*75)+"deg)";

  const passage=smooth(.116,.238,s)*(1-smooth(.605,.735,s));
  words.style.opacity=passage;
  if(current>=0){
    renderWheel(s);
  }else if(passage>0){
    words.style.transform="";
    const center=2+clamp((s-.21)/.46)*5;
    const step=Math.min(w*.105,h*.133);
    const angle=(.44-s)*.79;
    lines.forEach((el,i)=>{
      const offset=i-center, arc=offset*.56;
      const y=Math.sin(arc)*step*1.86, z=(Math.cos(arc)-1)*step*3.3;
      el.style.opacity=Math.max(0,1-Math.abs(offset)/3.25)**2.1;
      el.style.transform="translate(0,-50%) rotateY("+angle+"rad) translate3d(0,"+y+"px,"+z+"px) rotateX("+(-arc)+"rad)";
    });
  }
  fade(finale,flat?1:smooth(.705,.84,s));
  const reveal=flat?1:smooth(.68,.93,s);
  finale.style.transform="translate(-50%,-50%) perspective(1100px) translate3d(0,"+((1-reveal)*h*.2)+"px,"+((reveal-1)*720+lunge*144)+"px) rotateX("+((reveal-1)*48)+"deg)";
  const middle=s>.15;
  const link=middle?"#experience":"#verse";
  if(cue.getAttribute("href")!==link){
    cue.href=link;
    cue.querySelector("span").textContent=middle?"Skip to player":"Scroll to explore";
  }
  fade(cue,1-smooth(.78,.9,s));
}
function read(event){
  const bounds=journey.getBoundingClientRect();
  target=clamp(-bounds.top/travel);
  // Bring the fade into view gradually, even when scrolling mid-sweep.
  const gap=Math.max(0,bounds.bottom-innerHeight);
  const nearFeatures=gap<h/3;
  scene.classList.toggle("at-features",nearFeatures);
  if(nearFeatures)scene.style.setProperty("--feature-gap",gap+"px");
  if(event?.type==="scroll")browse();
  request();
}
function measure(){
  w=scene.clientWidth;
  h=scene.clientHeight/(still.matches?2:1);
  travel=Math.max(1,journey.offsetHeight-h);
  const points=w<550?phone:w<860?medium:wide;
  layout=wide.map((card,i)=>{
    const [x,y,size]=points[i];
    const side=w>=860 && w<1140;
    return [side&&i===2?17:side&&i===7?82:x,y,size,...card.slice(3)];
  });
  covers.forEach((el,i)=>{
    const [x,y,size]=layout[i];
    const fit=Math.min(w,h*(points===wide?1.7:points===medium ? .96 : .62));
    el.style.width=Math.max(44,Math.round(size*fit/100))+"px";
    const near=clamp((1.95-layout[i][5])/.95);
    el.style.setProperty("--lift",Math.round(7+near*21)+"px");
    el.style.setProperty("--shade",String(.18*(1-near)));
    el.style.zIndex=String(Math.round(near*20));
    el.style.left=x+"%";
    el.style.top=y+"%";
  });
  read();progress=target;measureWheel();compose(progress);
}
function request(){if(!raf&&shown)raf=requestAnimationFrame(frame)}
function frame(t){
  raf=0;
  if(!shown)return;
  const dt=Math.min(55,t-last);
  last=t;
  const moving=Math.abs(aimX-px)+Math.abs(aimY-py)>.001 && !still.matches && progress<.26;
  if(moving){
    const ease=1-Math.exp(-dt/145);
    px+=(aimX-px)*ease;
    py+=(aimY-py)*ease;
  }
  const pulsing=!!pulse;
  if(pulsing)advancePulse(t);
  if(target!==progress||moving||pulsing){
    progress+=(target-progress)*(1-Math.exp(-dt/64));
    if(Math.abs(progress-target)<.00025)progress=target;
    compose(progress);
  }
  const following=current>=0&&!wheel.browsing&&wheel.cursor!==wheel.playing;
  if(following){
    const delta=wheel.playing-wheel.cursor;
    wheel.cursor=!inPassage(progress)||Math.abs(delta)<.002
      ? wheel.playing : wheel.cursor+delta*(1-Math.exp(-dt/144));
    renderWheel(progress);
  }
  drawField?.(still.matches?0:progress,t);
  if(pulse||following||moving||progress!==target||drawField&&!still.matches&&!document.body.classList.contains("paused"))request();
}
addEventListener("scroll",read,{passive:true});
new ResizeObserver(measure).observe(scene);
still.addEventListener("change",measure);
new IntersectionObserver(([e])=>{shown=e.isIntersecting;read()}).observe(journey);
new MutationObserver(request).observe(document.body,{attributes:true,attributeFilter:["class"]});
measure();

const canvas=one(".ocean");
const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
function fallback(){
  drawField=null;
  canvas.style.display="none";
  one(".atmosphere").classList.add("fallback");
}
if(gl && location.protocol!=="file:")import("./three/build/three.module.min.js").then(start).catch(fallback);
else fallback();
function start(T){
  const r=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const sky=new T.Scene(), camera=new T.PerspectiveCamera(59,1,.1,90);
  const uniforms={ink:{value:new T.Vector3()},shine:{value:new T.Vector3()},time:{value:0},motion:{value:0},pixel:{value:1}};
  function layer(coords,vertexShader,fragmentShader,isLine=false){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(coords,3));
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      blending:T.AdditiveBlending,depthTest:false,depthWrite:false});
    const obj=isLine?new T.LineSegments(geo,mat):new T.Points(geo,mat);
    obj.frustumCulled=false;
    sky.add(obj);
  }
  const shared=`
    uniform float time,motion,pixel;
    uniform vec3 ink,shine;
    varying vec3 pigment;
    varying float energy;
  `;
  const point=`
    void main(){
      float radius=distance(gl_PointCoord,vec2(.5))*2.;
      gl_FragColor=vec4(pigment,energy*(1.-smoothstep(.08,1.,radius)));
    }`;
  const dust=[];
  for(let i=0;i<2300;i++)dust.push((Math.random()-.5)*62,(Math.random()-.5)*33,Math.random()*32);
  layer(dust,shared+`
    void main(){
      float depth=mod(position.z-motion*52.,32.)+.4;
      float seed=fract(sin(position.y*43.)*267.1);
      gl_Position=projectionMatrix*vec4(position.x+sin(time*.23+position.x)*.4,position.y,-depth,1.);
      gl_PointSize=pixel*clamp((.75+seed*2.1)*13./depth,1.,5.);
      pigment=mix(ink,shine,seed)+.16;
      energy=(.35+.24*sin(seed*130.+time*.5))*smoothstep(0.,1.4,depth)*(1.-smoothstep(26.,32.,depth));
    }`,shared+point);
  // Long, perspective-correct rows fan out toward the viewer. The vertices
  // travel forward with the page while the ripples have an independent clock.
  const surf=shared+`
    void main(){
      float d=mod(position.z-motion*22.,15.);
      float z=2.+d;
      float x=position.x*max(1.,projectionMatrix[1][1]/projectionMatrix[0][0]);
      float s=motion, t=time+s*9.;
      float side=smoothstep(.4,8.,abs(x));
      float amp=.3+side*.64+.25*sin(s*3.14);
      float h=amp*(.64*sin(x*.91+t*.46+d*.43)+.31*cos(d*1.15-x*.8+t*.5)+.25*sin(x*1.86+d*.52-t*.72));
      float floorY=-2.06-.088*z+side*.45;
      float rise=smoothstep(.0,.35,s)*(1.-smoothstep(.45,.79,s));
      float slope=mix(-1.,1.,smoothstep(.2,.6,s));
      float y=floorY+h+rise*(.5+side*.65)+x*.12*rise*slope;
      gl_Position=projectionMatrix*vec4(x,y,-z,1.);
      gl_PointSize=pixel*clamp(19./z,.9,5.5);
      float u=clamp(.5+.37*sin(x*.42+d*.2+t*.13)+.12*h,0.,1.);
      pigment=mix(ink,shine,u);
      pigment+=vec3(.3,.32,.4)*smoothstep(.05,.86,h);
      energy=(.22+.59*smoothstep(-.57,.78,h))*(1.-smoothstep(10.,15.,d))*smoothstep(0.,2.,d);
    }`;
  const grid=[];
  for(let i=0;i<300;i++)for(let j=0;j<154;j++)grid.push((i-150)*.066,0,j*15/154);
  layer(grid,surf,shared+point);
  const strips=[];
  for(let j=0;j<74;j++){
    for(let i=0;i<240;i++){
      strips.push((i-120)*.089,0,j*15/74,(i-119)*.089,0,j*15/74);
    }
  }
  layer(strips,surf,shared+`void main(){gl_FragColor=vec4(pigment,energy*.21);}`,true);
  const size=()=>{
    uniforms.pixel.value=Math.min(1.65,devicePixelRatio);
    r.setPixelRatio(uniforms.pixel.value);
    r.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    request();
  };
  size();new ResizeObserver(size).observe(scene);
  canvas.addEventListener("webglcontextlost",fallback);
  let before=0;
  const color=hex=>new T.Vector3(...hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255));
  let blend=0;
  function palette(){
    const t=collection[current];
    const a=color(t?.base||"#2e5cff"), b=color(t?.light||"#fc4ad6");
    const from=uniforms.ink.value.clone(), to=uniforms.shine.value.clone();
    cancelAnimationFrame(blend);
    const start=performance.now();
    function step(now){
      const u=still.matches||!before?1:smooth(0,780,now-start);
      uniforms.ink.value.lerpVectors(from,a,u);
      uniforms.shine.value.lerpVectors(to,b,u);
      request();
      if(u<1)blend=requestAnimationFrame(step);
    }
    step(start);
  }
  palette(); window.addEventListener("selection",palette);
  drawField=(s,t)=>{
    if(!still.matches&&!document.body.classList.contains("paused"))
      uniforms.time.value+=Math.min(50,t-before)/1000;
    before=t;
    uniforms.motion.value=s;
    r.render(sky,camera);
  };
  request();
}
