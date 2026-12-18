// Render the tutorial's original score at build time for the two-deck player.
const {score}=require("../website/original.js");
module.exports=function render(root){
  const rate=24000, seconds=32;
  const pcm=new Float32Array(rate*seconds);
  for(let beat=0;beat<seconds*2;beat++){
    const offset=beat*rate/2;
    score(beat,(key,level,duration)=>{
      const step=2*Math.PI*root*2**(key/12)/rate;
      const attack=.06*rate;
      const decay=(.0001/level)**(1/(duration*rate-attack));
      let amp=level;
      for(let i=0;i<duration*rate && offset+i<pcm.length;i++){
        const gain=i<attack?level*i/attack:amp*=decay;
        pcm[offset+i]+=Math.sin(step*i)*gain;
      }
    });
  }
  const wav=Buffer.alloc(44+pcm.length*2);
  wav.write("RIFF",0);
  wav.writeUInt32LE(wav.length-8,4);
  wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);
  wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24);
  wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34);
  wav.write("data",36);
  wav.writeUInt32LE(wav.length-44,40);
  for(let i=0;i<pcm.length;i++){
    const tail=Math.min(1,(pcm.length-i)/(rate*.1));
    wav.writeInt16LE(Math.round(18000*tail*pcm[i]),44+i*2);
  }
  return wav;
};
