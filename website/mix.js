// Cue times (seconds) are measured on these specific MP3 cuts. The entry
// and exit mark percussion hits, not the start or end of the full song.
function createPreviewMixer(channels){
  // Keep 2 dB of headroom on both decks, including solo playback. Decoded
  // MP3 peaks and two short transients can otherwise exceed full scale.
  const headroom=.79;
  let context;
  const paths=new Map();
  function attach(media){
    if(paths.has(media))return;
    const filter=(type,hz,q)=>{
      const node=context.createBiquadFilter();
      node.type=type;
      node.frequency.value=hz;
      node.Q.value=q;
      return node;
    };
    const bass=filter("lowshelf",165,.7);
    const vocal=filter("peaking",1450,.46);
    const air=filter("highshelf",5000,.7);
    const level=context.createGain();
    level.gain.value=media.volume*headroom;
    const source=context.createMediaElementSource(media);
    source.connect(bass).connect(vocal).connect(air).connect(level).connect(context.destination);
    paths.set(media,{bass,vocal,air,level});
    media.volume=1;
  }
  // Don't redirect a media element through a suspended context. Without
  // Web Audio the same cue points still work with native volume fades.
  async function enable(){
    if(!window.AudioContext)return;
    try{
      context??=new AudioContext();
      if(context.state!=="running")await context.resume();
      if(context.state==="running")channels.forEach(attach);
    }catch{/* native audio remains connected for unbound channels */}
  }
  function set(media,volume=1,mid=0,low=0,instant=false){
    const path=paths.get(media);
    if(!path){media.volume=volume;return}
    const time=context.currentTime;
    function apply(param,value){
      if(instant){
        param.cancelScheduledValues(time);
        param.setValueAtTime(value,time);
      }else param.setTargetAtTime(value,time,.016);
    }
    apply(path.level.gain,volume*headroom);
    apply(path.vocal.gain,-14*mid);
    apply(path.air.gain,-5*mid);
    apply(path.bass.gain,-17*low);
  }
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  function blend(from,to,t,pivot,tail){
    // Give the bass to one deck at a time, just ahead of the matched hit.
    // The incoming mids open after the outgoing vocal has receded.
    const beat=t-pivot;
    const swap=smooth((beat+.25)/.27);
    const phase=beat<0?smooth(t/pivot):1+smooth(beat/tail);
    const theta=phase*Math.PI/4;
    set(from,Math.cos(theta),smooth((beat+.80)/.75),swap);
    set(to,Math.sin(theta),1-smooth((beat+.15)/.64),1-swap);
  }
  return {enable,set,blend};
}
