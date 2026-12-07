/* ---------- Pets ----------
   Drawing code ported from the 'Plate animals.html' reference (A data, build, eye, mouth, moods, petList).
   Art is unchanged; only CSS variable names were mapped to the app's theme. */
(function(){
var BODY='M72 206C66 176 84 150 120 150C156 150 174 176 168 206C166 226 150 238 120 238C90 238 74 226 72 206Z';
var BELLY='M92 206C90 186 102 168 120 168C138 168 150 186 148 206C146 223 134 231 120 231C106 231 94 223 92 206Z';
var BELLYP='M88 204C84 182 100 164 120 164C140 164 156 182 152 204C150 224 136 233 120 233C104 233 90 224 88 204Z';
var PL='M86 216C82 230 85 240 98 240C111 240 113 230 109 216Z',PR='M131 216C127 230 129 240 142 240C155 240 158 230 154 216Z';
var MUZ='M40 122C64 116 84 126 100 126C108 126 112 117 120 117C128 117 132 126 140 126C156 126 176 116 200 122L204 175L36 175Z';
var WH='<path d="M72 134L48 130M72 140L50 148M168 134L192 130M168 140L190 148" stroke="#3B2418" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>';
var NDARK='<path d="M113 124C113 119 127 119 127 124C127 129 122 133 120 133C118 133 113 129 113 124Z" fill="#3B2418"/><ellipse cx="117" cy="122.5" rx="3" ry="1.5" fill="#fff" opacity="0.55"/>';
var npink=function(o){return '<path d="M114 123C114 120 126 120 126 123C126 127 122 131 120 131C118 131 114 127 114 123Z" fill="#E58FA6" stroke="'+o+'" stroke-width="1.6" stroke-linejoin="round"/>';};
var FLAG='<rect x="103" y="178" width="34" height="34" fill="#fff" stroke="#1A1A1A" stroke-width="2"/><rect x="103" y="178" width="17" height="17" fill="#FFD520"/><rect x="120" y="195" width="17" height="17" fill="#FFD520"/><rect x="120" y="178" width="17" height="17" fill="#D4202F"/><rect x="103" y="195" width="17" height="17" fill="#D4202F"/><path d="M103 185L113 195M108 179L120 191M120 202L130 212M125 196L137 208" stroke="#1A1A1A" stroke-width="3.6"/><path d="M128.5 181V192M123 186.5H134M111.5 198V209M106 203.5H117" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>';
var A={
fox:{sp:'fox',n:'Fox',o:'#3B2418',main:'#E8833A',bel:'#FBE6CF',paw:'#5A3A2A',toe:'#8A6350',lid:'#E8833A',muz:'#FFF6EA',wh:1,ms:'w',ph:1,
 head:'M120 62C150 62 176 74 184 98C187 108 184 116 180 122L194 128L179 135L185 148L168 147C156 157 138 161 120 161C102 161 84 157 72 147L55 148L61 135L46 128L60 122C56 116 53 108 56 98C64 74 90 62 120 62Z',
 ear:'<path d="M58 100C48 72 54 46 66 28C86 36 104 54 114 74Z" fill="#E8833A" stroke="#3B2418" stroke-width="3" stroke-linejoin="round"/><path d="M67 84C62 68 63 54 68 44C80 50 91 61 97 74Z" fill="#5A3A2A"/><path d="M73 78L79 66M80 80L88 70" stroke="#FFF6EA" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
 patch:'<path d="M94 74C108 64 132 64 146 74C138 84 102 84 94 74Z" fill="#D06A28"/>',
 back:'<path d="M168 208C206 214 238 192 233 150C230 128 215 112 198 107C204 126 197 140 185 150C176 158 170 174 168 208Z" fill="#E8833A"/><path d="M170 204C190 198 205 182 209 160C197 168 178 178 170 204Z" fill="#D06A28"/><path d="M198 107C215 112 230 128 233 150C232 157 228 161 222 162L224 151L213 148L215 137L204 133C207 124 203 117 198 107Z" fill="#FFF6EA"/><path d="M168 208C206 214 238 192 233 150C230 128 215 112 198 107C204 126 197 140 185 150C176 158 170 174 168 208Z" fill="none" stroke="#3B2418" stroke-width="3" stroke-linejoin="round"/>',
 chest:'<path d="M104 170L110 180L120 172L130 180L136 170" fill="none" stroke="#F2D3B0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',nose:NDARK},
bunny:{sp:'bunny',n:'Bunny',o:'#3B2418',main:'#F2EBE2',bel:'#FFFFFF',paw:'#E4D9CC',toe:'#C9B9A6',lid:'#F2EBE2',muz:'#FFFFFF',wh:1,ms:'w',ph:1,
 head:'M120 60C152 60 176 78 183 102C186 112 184 118 181 123L195 129L180 136L186 149L168 148C156 158 138 162 120 162C102 162 84 158 72 148L54 149L60 136L45 129L59 123C56 118 54 112 57 102C64 78 88 60 120 60Z',
 ear:'<path d="M86 76C70 46 68 14 82 8C98 4 108 38 110 72Z" fill="#F2EBE2" stroke="#3B2418" stroke-width="3" stroke-linejoin="round"/><path d="M88 66C80 46 80 26 85 19C93 19 99 44 101 64Z" fill="#F2A9B8"/>',
 patch:'',back:'<circle cx="180" cy="214" r="17" fill="#fff" stroke="#3B2418" stroke-width="3"/>',chest:'',nose:npink('#3B2418')},
cat:{sp:'cat',n:'Cat',o:'#2F2A3D',main:'#9AA0BC',bel:'#E9E4F3',paw:'#7F86A3',toe:'#5E6580',lid:'#9AA0BC',muz:'#F3EEF8',wh:1,ms:'w',ph:1,
 head:'M120 62C152 62 178 76 184 100C187 110 184 117 181 123L192 128L179 134L184 146L168 146C156 156 138 160 120 160C102 160 84 156 72 146L56 146L61 134L48 128L59 123C56 117 53 110 56 100C62 76 88 62 120 62Z',
 ear:'<path d="M60 98C54 72 58 48 68 34C86 40 102 54 110 72Z" fill="#9AA0BC" stroke="#2F2A3D" stroke-width="3" stroke-linejoin="round"/><path d="M69 82C67 68 69 56 73 48C83 54 92 62 97 72Z" fill="#E8A9B8"/>',
 patch:'<path d="M120 64V80M107 66L110 79M133 66L130 79" stroke="#7F86A3" stroke-width="5" stroke-linecap="round" fill="none"/>',
 back:'<path d="M166 214C210 224 242 198 228 156" fill="none" stroke="#2F2A3D" stroke-width="24" stroke-linecap="round"/><path d="M166 214C210 224 242 198 228 156" fill="none" stroke="#9AA0BC" stroke-width="17" stroke-linecap="round"/><path d="M237 186C235 174 232 166 228 156" fill="none" stroke="#7F86A3" stroke-width="17" stroke-linecap="round"/>',chest:'',nose:npink('#2F2A3D')},
dog:{sp:'dog',n:'Dog',o:'#3B2418',main:'#D9A05B',bel:'#F7E3C3',paw:'#B9803F',toe:'#8A5A2B',lid:'#D9A05B',muz:'#FFF1DC',wh:0,ms:'w',ph:1,
 head:'M120 62C154 62 178 76 183 102C186 112 184 118 181 124L195 130L180 137L186 150L168 149C158 158 140 162 120 162C100 162 82 158 72 149L54 150L60 137L45 130L59 124C56 118 54 112 57 102C62 76 86 62 120 62Z',
 earF:'<path d="M64 74C44 72 38 104 46 122C56 128 70 114 72 96Z" fill="#8A5A2B" stroke="#3B2418" stroke-width="3" stroke-linejoin="round"/>',
 patch:'<path d="M96 70C110 64 130 64 144 70C136 80 104 80 96 70Z" fill="#B9803F"/>',
 back:'<path d="M168 212C196 218 212 196 204 168" fill="none" stroke="#3B2418" stroke-width="22" stroke-linecap="round"/><path d="M168 212C196 218 212 196 204 168" fill="none" stroke="#D9A05B" stroke-width="15" stroke-linecap="round"/>',chest:'',
 nose:'<path d="M111 123C111 118 129 118 129 123C129 129 123 134 120 134C117 134 111 129 111 123Z" fill="#3B2418"/><ellipse cx="116" cy="121.5" rx="3.4" ry="1.7" fill="#fff" opacity="0.55"/>'},
penguin:{sp:'penguin',n:'Penguin',o:'#1E1B2B',main:'#2E2B3F',bel:'#FFFFFF',belP:BELLYP,paw:'#F2A33C',toe:'#C77F1E',lid:'#FFFFFF',muz:'#FFFFFF',wh:0,ms:'u',ph:0,beak:1,
 head:'M120 58C154 58 180 80 182 108C184 132 168 154 148 160C140 162 130 163 120 163C110 163 100 162 92 160C72 154 56 132 58 108C60 80 86 58 120 58Z',
 muzP:'M50 110C56 84 92 82 106 100C112 96 128 96 134 100C148 82 184 84 190 110C192 140 160 164 120 164C80 164 48 140 50 110Z',
 wing:'<path d="M76 176C58 190 56 218 70 230C80 218 84 198 86 182Z" fill="#2E2B3F" stroke="#1E1B2B" stroke-width="3" stroke-linejoin="round"/>',
 patch:'',back:'',chest:'',
 nose:'<ellipse cx="120" cy="123" rx="14" ry="5.5" fill="#F2A33C" stroke="#1E1B2B" stroke-width="2"/><ellipse cx="114" cy="121" rx="4" ry="1.4" fill="#fff" opacity="0.6"/>'},
terrapin:{sp:'terrapin',n:'Terrapin',o:'#1A1A1A',main:'#8A5A3B',bel:'#F7D44A',paw:'#6B4128',toe:'#3F2614',lid:'#8A5A3B',muz:'#B88A62',wh:0,ms:'u',ph:0,
 head:'M120 66C150 66 176 82 182 106C186 126 172 150 150 158C140 162 130 163 120 163C110 163 100 162 90 158C68 150 54 126 58 106C64 82 90 66 120 66Z',
 patch:'',chest:FLAG,
 back:'<path d="M168 222L192 230L170 236Z" fill="#8A5A3B" stroke="#1A1A1A" stroke-width="3" stroke-linejoin="round"/><path d="M50 202C42 150 78 126 120 126C162 126 198 150 190 202C187 228 160 236 120 236C80 236 53 228 50 202Z" fill="#D4202F" stroke="#1A1A1A" stroke-width="3" stroke-linejoin="round"/><path d="M120 130V152M84 142L98 160M156 142L142 160M56 176L86 182M184 176L154 182M70 214L92 204M170 214L148 204" stroke="#FFD520" stroke-width="3.2" stroke-linecap="round" fill="none"/>',
 nose:'<circle cx="115" cy="125" r="1.8" fill="#1A1A1A"/><circle cx="125" cy="125" r="1.8" fill="#1A1A1A"/>'}
};
var KEYS=['fox','bunny','cat','dog','penguin','terrapin'];
function build(a,s){
  var o=a.o,h='';
  h+=a.back||'';
  h+='<path d="'+BODY+'" fill="'+a.main+'" stroke="'+o+'" stroke-width="3" stroke-linejoin="round"/>';
  h+='<path d="'+(a.belP||BELLY)+'" fill="'+a.bel+'"/>'+(a.chest||'');
  h+='<path d="'+PL+'" fill="'+a.paw+'" stroke="'+o+'" stroke-width="3" stroke-linejoin="round"/><path d="'+PR+'" fill="'+a.paw+'" stroke="'+o+'" stroke-width="3" stroke-linejoin="round"/>';
  h+='<path d="M95 232V238M101 232V238M139 232V238M145 232V238" stroke="'+a.toe+'" stroke-width="1.8" stroke-linecap="round"/>';
  h+=a.wing?a.wing+'<g transform="translate(240 0) scale(-1 1)">'+a.wing+'</g>':'';
  h+=a.ear?'<g>'+a.ear+'</g><g transform="translate(240 0) scale(-1 1)">'+a.ear+'</g>':'';
  h+='<use href="#hp'+s+'" fill="'+a.main+'"/>';
  h+='<g clip-path="url(#hc'+s+')">'+a.patch+'<path d="'+(a.muzP||MUZ)+'" fill="'+a.muz+'"/></g>';
  h+='<use href="#hp'+s+'" fill="none" stroke="'+o+'" stroke-width="3" stroke-linejoin="round"/>';
  h+=a.earF?a.earF+'<g transform="translate(240 0) scale(-1 1)">'+a.earF+'</g>':'';
  h+=a.wh?WH.replace(/#3B2418/g,o):'';
  h+=a.nose;
  return '<defs><path id="hp'+s+'" d="'+a.head+'"/><clipPath id="hc'+s+'"><use href="#hp'+s+'"/></clipPath></defs><ellipse cx="120" cy="242" rx="82" ry="8" fill="#000" opacity="0.08"/><g id="fx'+s+'">'+h+'<g id="face'+s+'"></g><g id="extra'+s+'"></g></g>';
}
var EY=104;
function eye(t,x,a){
  var S=a.o;
  if(t==='lid')return '<circle cx="'+x+'" cy="'+EY+'" r="10.5" fill="'+S+'"/><circle cx="'+(x+3)+'" cy="'+(EY+2)+'" r="3" fill="#fff"/><path d="M'+(x-12)+' '+(EY-1)+'L'+(x+12)+' '+(EY-1)+'L'+(x+12)+' '+(EY-14)+'L'+(x-12)+' '+(EY-14)+'Z" fill="'+a.lid+'"/><path d="M'+(x-10.5)+' '+(EY-1)+'L'+(x+10.5)+' '+(EY-1)+'" stroke="'+S+'" stroke-width="3" stroke-linecap="round"/>';
  if(t==='lidlow')return '<g transform="translate(0 3)">'+eye('lid',x,a)+'</g>';
  if(t==='tall')return '<ellipse cx="'+x+'" cy="'+EY+'" rx="8.5" ry="12.5" fill="'+S+'"/><circle cx="'+(x+2.8)+'" cy="'+(EY-4.5)+'" r="3.4" fill="#fff"/><circle cx="'+(x-2.5)+'" cy="'+(EY+5.5)+'" r="1.6" fill="#fff"/>';
  if(t==='tallbig')return '<ellipse cx="'+x+'" cy="'+EY+'" rx="10" ry="14.5" fill="'+S+'"/><circle cx="'+(x+3.4)+'" cy="'+(EY-5.5)+'" r="4.2" fill="#fff"/><circle cx="'+(x-3)+'" cy="'+(EY+6.5)+'" r="2" fill="#fff"/>';
  if(t==='happy')return '<path d="M'+(x-11)+' '+(EY+5)+'Q'+x+' '+(EY-9)+' '+(x+11)+' '+(EY+5)+'" fill="none" stroke="'+S+'" stroke-width="4" stroke-linecap="round"/>';
  if(t==='closed')return '<path d="M'+(x-11)+' '+(EY+1)+'Q'+x+' '+(EY+11)+' '+(x+11)+' '+(EY+1)+'" fill="none" stroke="'+S+'" stroke-width="4" stroke-linecap="round"/>';
}
var LB='<ellipse cx="120" cy="130" rx="10" ry="4.5" fill="#E48E1F" stroke="#1E1B2B" stroke-width="2"/>';
var LBO='<path d="M109 128Q120 150 131 128Z" fill="#8C2F39" stroke="#1E1B2B" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="120" cy="143" rx="8" ry="3.6" fill="#E48E1F" stroke="#1E1B2B" stroke-width="2"/>';
function mouth(t,a){
  var S=a.o;
  if(a.beak)return (t==='open'||t==='o')?LBO:LB;
  var ph=a.ph?'<path d="M120 133V138" stroke="'+S+'" stroke-width="2.6" stroke-linecap="round"/>':'',st=' fill="none" stroke="'+S+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
  if(t==='smile')return ph+(a.ms==='w'?'<path d="M106 139Q113 148 120 138Q127 148 134 139"'+st:'<path d="M108 140Q120 152 132 140"'+st);
  if(t==='open')return ph+'<path d="M108 138Q120 162 132 138Z" fill="#8C2F39" stroke="'+S+'" stroke-width="2.6" stroke-linejoin="round"/><path d="M114 150Q120 156 126 150Q120 145 114 150Z" fill="#F2848F"/>';
  if(t==='o')return ph+'<ellipse cx="120" cy="147" rx="5" ry="6.5" fill="#8C2F39" stroke="'+S+'" stroke-width="2"/>';
  if(t==='tiny')return ph+'<ellipse cx="120" cy="144" rx="3.5" ry="3" fill="#8C2F39"/>';
  if(t==='flat')return ph+'<path d="M108 146Q114 141 120 140Q126 141 132 146"'+st;
  if(t==='smirk')return ph+'<path d="M108 141Q118 147 128 140Q132 137 135 133"'+st;
  if(t==='grit')return ph+'<path d="M108 142H132" stroke="'+S+'" stroke-width="3.2" stroke-linecap="round"/>';
}
var blush='<ellipse cx="70" cy="113" rx="9.5" ry="5.5" fill="#F2848F" opacity="0.6"/><ellipse cx="170" cy="113" rx="9.5" ry="5.5" fill="#F2848F" opacity="0.6"/>';
var star=function(x,y,s){return '<path d="M'+x+' '+(y-s)+'L'+(x+s*.3)+' '+(y-s*.3)+'L'+(x+s)+' '+y+'L'+(x+s*.3)+' '+(y+s*.3)+'L'+x+' '+(y+s)+'L'+(x-s*.3)+' '+(y+s*.3)+'L'+(x-s)+' '+y+'L'+(x-s*.3)+' '+(y-s*.3)+'Z" fill="#F5B83D" stroke="#3B2418" stroke-width="1.2" stroke-linejoin="round"/>';};
var heart=function(x,y){return '<path d="M'+x+' '+(y+5)+'C'+(x-10)+' '+(y-2)+' '+(x-5)+' '+(y-9)+' '+x+' '+(y-3)+'C'+(x+5)+' '+(y-9)+' '+(x+10)+' '+(y-2)+' '+x+' '+(y+5)+'Z" fill="#F2748F" stroke="#3B2418" stroke-width="1.2" stroke-linejoin="round"/>';};
var zz='<text x="190" y="52" font-size="20" style="fill:var(--muted);font-family:inherit">z</text><text x="208" y="32" font-size="15" style="fill:var(--muted);font-family:inherit">z</text>';
var moods={
 happy:{n:'Happy',e:'lid',m:'smile',b:1,x:function(){return ''},l:['Hi! Ready to log something tasty?']},
 excited:{n:'Excited',e:'tallbig',m:'open',b:1,x:function(){return star(22,70,9)+star(218,62,7)+star(28,108,5)},l:['Goal hit! Let\'s go!']},
 sleepy:{n:'Sleepy',e:'closed',m:'tiny',b:0,x:function(){return zz},l:['So sleepy... zzz. Goodnight!']},
 hungry:{n:'Hungry',e:'tall',m:'o',b:0,x:function(){return ''},l:['My tummy is making noises. Meal time?']},
 proud:{n:'Proud',e:'happy',m:'smile',b:1,x:function(){return star(120,30,9)+star(40,80,6)+star(200,80,6)},l:['Nice!','Good job!']},
 gentle:{n:'Gentle',e:'lidlow',m:'flat',b:0,x:function(){return '<path d="M80 118Q75 126 80 129Q85 126 80 118Z" fill="#6FB4E8" stroke="#3B2418" stroke-width="1"/>'},l:['Don\'t worry, tomorrow is a new day.']}
};
function petList(a){return [
 {l:'You\'re lookmaxing.',e:'lid',m:'smirk',b:1,x:function(){return star(56,92,6)+star(186,88,5)},a:'tilt',t:1600},
 {l:'Sigma '+a.sp+' grindset: log your calories, workout, touch grass.',e:'tall',m:'grit',b:0,x:function(a){return '<path d="M76 88L102 96M164 88L138 96" stroke="'+a.o+'" stroke-width="4" stroke-linecap="round"/>'},a:'jump',t:1200},
 {l:'You are giving main character energy, no cap.',e:'happy',m:'open',b:1,x:function(){return '<g class="fl">'+heart(36,80)+heart(204,72)+heart(120,34)+'</g>'},a:'flip',t:900},
 {l:'huss huss huss',e:'closed',m:'smile',b:1,x:function(){return '<path d="M44 96Q36 108 44 120M30 90Q18 108 30 126M196 96Q204 108 196 120M210 90Q222 108 210 126" style="stroke:var(--muted)" stroke-width="2.5" stroke-linecap="round" fill="none"/>'},a:'huss',t:1100}
];}

/* ---------- App glue ---------- */
var uid=0;
var PET_NAMES={};KEYS.forEach(function(k){PET_NAMES[k]=A[k].n;});
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function paintInto(svg,a,d,s){
  svg.querySelector('#face'+s).innerHTML=eye(d.e,90,a)+eye(d.e,150,a)+mouth(d.m,a)+(d.b?blush:'');
  svg.querySelector('#extra'+s).innerHTML=d.x(a);
}
/* Full <svg> string for one pet in one mood. Used by Home and by the setup flow. */
function petSVG(species,mood,label){
  var a=A[species]||A.fox,d=moods[mood]||moods.happy,s='p'+(++uid);
  var face=eye(d.e,90,a)+eye(d.e,150,a)+mouth(d.m,a)+(d.b?blush:'');
  return '<svg viewBox="0 0 240 250" role="img" aria-label="'+(label||a.n).replace(/[<>&"]/g,'')+'">'+build(a,s).replace('<g id="face'+s+'"></g><g id="extra'+s+'"></g>','<g id="face'+s+'">'+face+'</g><g id="extra'+s+'">'+d.x(a)+'</g>')+'</svg>';
}

/* Which mood the pet is in, from data already on the phone.
   Order: sleepy, gentle (over calories), excited, proud, gentle (missed a day), hungry, happy. */
var MILESTONES=[3,7,14,21,30,50,75,100,150,200,250,300,365];
function petMood(s){
  var now=new Date(),h=now.getHours(),d=today(),es=d.entries||[];
  var fasting=typeof inFastingWindow==='function'?inFastingWindow(now):null,night=typeof isNight==='function'?isNight(now):(h>=21||h<6);
  /* Sleepy every night, from sunset to sunrise. The line says "Fasting" only while a fast is running. */
  if(night)return 'sleepy';
  /* A cheat day: excited all day in place of Happy, and never Gentle (spec 6). */
  var cheat=typeof isCheatDay==='function'&&isCheatDay(dayKey());
  if(!cheat&&s.goal>0&&s.kcal>s.goal)return 'gentle';
  var hit=(s.goal>0&&s.kcal>=s.goal*.9)||(profile.waterGoal&&d.water>=profile.waterGoal)||(s.tp>0&&s.p>=s.tp);
  if(hit)return 'excited';
  var n=streakCount();
  if(es.length&&MILESTONES.indexOf(n)>=0)return 'proud';
  var y=new Date();y.setDate(y.getDate()-1);
  if(!cheat&&!es.length&&!hasFood(dayKey(y))&&Object.keys(days).some(function(k){return k<dayKey(y)&&hasFood(k);}))return 'gentle';
  if(fasting===true){
    /* During a fast: hungry only in the last 30 minutes before its goal, never a meal-overdue nudge. */
    var tg=typeof fastToGoal==='function'?fastToGoal(+now):null;
    return tg!=null&&tg<=30*6e4&&tg>0?'hungry':cheat?'excited':'happy';
  }
  if(h>=7&&h<21){
    var last=es.reduce(function(m,e){var t=+e.id;return t>1e12&&t>m?t:m;},0);
    var ever=es.length||Object.keys(days).some(hasFood);
    if(ever&&(!es.length?h>=10:(last&&now-last>5*36e5)))return 'hungry';
  }
  return cheat?'excited':'happy';
}

var cur=null,last=-1,tm=null,shown=null;
function petInfo(){var p=(profile&&profile.pet)||{};return {sp:A[p.species]?p.species:'fox',name:p.name||''};}
/* Called from render() with today's totals. Only redraws when the pet or mood changes,
   so a petting animation is not cut off by an unrelated render. */
function fastingNow(){return typeof inFastingWindow==='function'&&inFastingWindow()===true;}
/* The sleepy line mentions the fast only while one is running. */
var CHEAT_LINES=['Cheat day! Enjoy every bite.','Treat day! Have fun with it.','Today is for your favourites!','Cheat day. Savour it!'];
function moodLine(m){if(m==='excited'&&typeof isCheatDay==='function'&&isCheatDay(dayKey()))return pick(CHEAT_LINES);return m==='sleepy'&&fastingNow()?'Fasting... zzz. See you in the morning.':pick(moods[m].l);}
function renderPet(s){
  var box=document.getElementById('pet');if(!box||!profile)return;
  var info=petInfo(),mood=petMood(s),key=info.sp+'|'+info.name+'|'+mood+'|'+fastingNow();
  if(key===shown)return;
  shown=key;cur=mood;clearTimeout(tm);
  var label=(info.name||A[info.sp].n)+', feeling '+moods[mood].n.toLowerCase()+'. Tap to pet.';
  box.innerHTML=petSVG(info.sp,mood,label);
  document.getElementById('petBub').textContent=moodLine(mood);
}
function petTap(){
  var box=document.getElementById('pet'),svg=box.querySelector('svg');if(!svg||!cur)return;
  if(window.fx)fx.pop();
  var info=petInfo(),a=A[info.sp],g=svg.querySelector('[id^="fx"]'),s=g.id.slice(2);
  clearTimeout(tm);g.setAttribute('class','');
  var list=petList(a),i;
  do{i=Math.floor(Math.random()*list.length);}while(i===last);last=i;
  var p=list[i];
  document.getElementById('petBub').textContent=p.l;
  paintInto(svg,a,p,s);void g.getBBox();g.setAttribute('class','pa-'+p.a);
  tm=setTimeout(function(){g.setAttribute('class','');paintInto(svg,a,moods[cur],s);document.getElementById('petBub').textContent=moodLine(cur);},p.t+300);
}
/* Log food page: the pet (happy, never sleepy) plays one random petting reaction ~300ms after the page opens,
   with its bubble line, then settles into a calm happy pose. It does not loop or replay until the next open. */
var onceT=[];
function petOnce(box,bubBox,bub,line){
  onceT.forEach(clearTimeout);onceT=[];
  var info=petInfo(),a=A[info.sp];
  box.innerHTML=petSVG(info.sp,'happy',(info.name||a.n)+', happy to see you');
  bubBox.classList.remove('on');bub.textContent='';
  var svg=box.querySelector('svg'),g=svg&&svg.querySelector('[id^="fx"]');if(!g)return;
  var s=g.id.slice(2),list=petList(a),i;
  do{i=Math.floor(Math.random()*list.length);}while(i===last&&list.length>1);last=i;
  var p=list[i];
  /* Start only after the page has slid in and painted: two frames, then ~300ms (spec), so the motion is never skipped. */
  var go=function(fn){requestAnimationFrame(function(){requestAnimationFrame(function(){onceT.push(setTimeout(fn,300));});});};
  go(function(){
    if(!box.isConnected||!svg.isConnected)return;
    bub.textContent=line||p.l;bubBox.classList.add('on');
    paintInto(svg,a,p,s);void g.getBBox();g.setAttribute('class','pa-'+p.a);
    onceT.push(setTimeout(function(){g.setAttribute('class','');paintInto(svg,a,moods.happy,s);bubBox.classList.remove('on');},Math.max(2000,p.t+300)));
  });
}
window.petOnce=petOnce;
(function(){
  var box=document.getElementById('pet');if(!box)return;
  box.addEventListener('click',petTap);
  box.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();petTap();}});
})();

window.PET_KEYS=KEYS.slice();window.PET_NAMES=PET_NAMES;window.petSVG=petSVG;window.petMood=petMood;window.renderPet=renderPet;
window.petRefresh=function(){shown=null;if(profile)render();};
})();
