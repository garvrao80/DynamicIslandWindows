// Shared by the standalone public demo and the desktop collection tutorial.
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

function score(beat,tone){
  const chord = [[0,4,7,11],[7,11,14,16],[5,9,12,16],[9,12,16,19]][Math.floor(beat/8)%4];
  if(beat%4===0) tone(chord[0]-12,.6,3);
  tone(chord[[0,2,1,3,2,1,3,1][beat%8]],.36,2.6);
}
if(typeof module!=="undefined")module.exports={score,tracks};

function playBeat(audio,master,root,beat){
  score(beat,(key,level,duration)=>{
    const o = audio.createOscillator(), g = audio.createGain(), t=audio.currentTime;
    o.frequency.value=root*2**(key/12);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(level,t+.06);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(master);
    o.start();o.stop(t+duration);
  });
}
