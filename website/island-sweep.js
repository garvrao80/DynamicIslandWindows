// Use the same center-wave model and color renderer as the Liquid Glass
// landing slider. The lens samples live content (including the 3D canvas)
// with an SVG filter, without capturing cross-origin album art.
import { defaultStyle, duration, waveFront, newFront, rimLumps, particleAt,
  makeParticles, hexToRgb } from "./sweep/glass-wave-model.js";
import { WaveRenderer } from "./sweep/glass-wave-renderer.js";

function makeLens(scene){
  const document=scene.ownerDocument;
  const side=384;
  const map=document.createElement("canvas");
  map.width=map.height=side;
  const ctx=map.getContext("2d");
  const pixels=ctx.createImageData(side,side);
  // Red/green encode radial refraction. Blue masks a soft focus strip
  // behind the crest. The same displacement texture is reused every frame.
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=(2*x+1)/side-1,v=(2*y+1)/side-1;
    const r=Math.hypot(u,v),d=(r-.78)/.105;
    const slope=-d*Math.exp(-d*d)*2.24;
    const i=(y*side+x)*4;
    pixels.data[i]=127.5+126*slope*u/r;
    pixels.data[i+1]=127.5+126*slope*v/r;
    pixels.data[i+2]=230*Math.exp(-((d+.35)**2));
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("aria-hidden","true");
  svg.style.cssText="position:absolute;width:0;height:0;pointer-events:none";
  svg.innerHTML=`<defs><filter id="sweep-lens" color-interpolation-filters="sRGB"
    filterUnits="userSpaceOnUse" x="0" y="0">
    <feImage preserveAspectRatio="none" result="field"/>
    <feFlood flood-color="#808080" result="neutral"/>
    <feMerge result="offsets"><feMergeNode in="neutral"/><feMergeNode in="field"/></feMerge>
    <feDisplacementMap in="SourceGraphic" in2="offsets" xChannelSelector="R" yChannelSelector="G" result="bent"/>
    <feColorMatrix in="field" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="crest"/>
    <feGaussianBlur in="bent" stdDeviation="4" result="soft"/>
    <feComposite in="soft" in2="crest" operator="in" result="mist"/>
    <feMerge><feMergeNode in="bent"/><feMergeNode in="mist"/></feMerge>
  </filter></defs>`;
  document.body.append(svg);
  const filter=svg.querySelector("filter"),image=svg.querySelector("feImage");
  const displacement=svg.querySelector("feDisplacementMap");
  image.setAttribute("href",map.toDataURL());
  return (x,y,r,strength,w,h)=>{
    if(strength<.5){
      scene.style.removeProperty("filter");
      return;
    }
    filter.setAttribute("width",w);
    filter.setAttribute("height",h);
    const half=r/.78;
    image.setAttribute("x",x-half);
    image.setAttribute("y",y-half);
    image.setAttribute("width",half*2);
    image.setAttribute("height",half*2);
    displacement.setAttribute("scale",strength);
    scene.style.filter="url(#sweep-lens)";
  };
}

// The overlay supplies the luminous band, particles and edge afterglow.
// Leave all hit testing, scrolling and playback in the page underneath.
export function createSweep(scene){
  const document=scene.ownerDocument;
  const surface=document.createElement("canvas");
  surface.className="glass-sweep";
  surface.setAttribute("aria-hidden","true");
  surface.hidden=true;
  scene.append(surface);
  let renderer,ctx;
  try{
    renderer=new WaveRenderer(surface,{alpha:true});
    if(renderer.lost)renderer=null;
  }catch{renderer=null}
  if(!renderer)ctx=surface.getContext("2d");
  const lens=makeLens(scene);
  const front=newFront(),spot={};
  let last,style,particles,dots,total;
  function paint(pulse,w,h){
    if(w<=0||h<=0)return;
    const scale=Math.max(.65,Math.min(2.2,Math.sqrt(w*h/(393*852))));
    const width=w/scale,height=h/scale;
    if(pulse!==last){
      last=pulse;
      style=defaultStyle("center");
      style.cornerRadius=0;
      style.hairlineWidth/=Math.sqrt(scale);
      style.particleSize/=Math.sqrt(scale);
      const deep=hexToRgb(pulse.next.base),tint=hexToRgb(pulse.next.light);
      const pearl=tint.map(c=>.45*c+140);
      style.palette={colors:[tint,pearl,deep,hexToRgb(pulse.previous.light),tint,pearl,deep],
        ahead:pearl,behind:deep};
      total=duration(style);
      particles=makeParticles(style);
      dots={data:new Float32Array(particles.length*3),count:0};
      surface.hidden=false;
    }
    const density=Math.min(document.defaultView.devicePixelRatio||1,1.5,2000/Math.max(w,h));
    const pw=Math.round(w*density),ph=Math.round(h*density);
    if(surface.width!==pw||surface.height!==ph){
      surface.width=pw;
      surface.height=ph;
    }
    const source={x:width*.5-29,y:height*.55-29,w:58,h:58};
    waveFront(pulse.age/total,source,width,height,style,null,front);
    const radius=front.radius*scale;
    const reach=Math.hypot(.5*w,.55*h);
    const strength=front.energy*Math.min(2*style.amplitude*scale,.19*radius);
    lens(w*.5,h*.55,radius,radius<reach*1.37?strength:0,w,h);
    if(renderer&&!renderer.lost){
      dots.count=0;
      for(const particle of particles){
        particleAt(particle,front,source,style,spot);
        if(spot.a<=.002)continue;
        const j=dots.count++*3;
        dots.data[j]=spot.x;
        dots.data[j+1]=spot.y;
        dots.data[j+2]=Math.floor(particle.size*10)+Math.min(.999,spot.a);
      }
      renderer.setSize(width,height);
      renderer.render(front,style,rimLumps(pulse.age,width,height,0,style.rimPulse),dots,
        {floor:0,same:true,round:true});
    }else if(ctx){
      ctx.setTransform(pw/w,0,0,ph/h,0,0);
      ctx.clearRect(0,0,w,h);
      const size=radius+scale*style.lead;
      const band=ctx.createRadialGradient(w*.5,h*.55,0,w*.5,h*.55,size);
      const peak=radius/size;
      band.addColorStop(Math.max(0,peak-scale*style.tail/size),"transparent");
      band.addColorStop(peak*.94,pulse.next.base);
      band.addColorStop(peak,pulse.next.light);
      band.addColorStop(1,"transparent");
      ctx.globalAlpha=front.glow*.68;
      ctx.fillStyle=band;
      ctx.fillRect(0,0,w,h);
      ctx.globalAlpha=front.rim;
      ctx.strokeStyle=pulse.next.light;
      ctx.lineWidth=3;
      ctx.strokeRect(0,0,w,h);
    }
    surface.style.opacity=String(Math.min(1,Math.max(0,(total-pulse.age)/.65)));
    pulse.radius=radius/Math.hypot(w,h);
    pulse.power=front.energy;
  }
  function end(){
    surface.hidden=true;
    scene.style.removeProperty("filter");
    last=null;
  }
  return {paint,end};
}
function prepare(){
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
    window.islandSweep=createSweep(document.querySelector(".screen"));
  }
}
if(typeof window!=="undefined"){
  if(window.requestIdleCallback)requestIdleCallback(prepare,{timeout:1800});
  else setTimeout(prepare,0);
}
