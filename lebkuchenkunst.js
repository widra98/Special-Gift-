// Coordinates are shared by the large house and the three detail previews.
export const details=[
  ['Dach','Zuckerspitze','Mandelziegel','Bonbondach',[272,40,325,184]],
  ['Haustür','Herztür','Schokoladentür','Zuckerstangenbogen',[232,253,93,123]],
  ['Fenster','Zuckersprossen','Kreuz aus Schokolade','Buntglasbonbons',[150,244,77,82]],
  ['Fassade','Zuckertupfen','Zimtstreifen','Mandelblüten',[131,198,276,165]],
  ['Dachfirst','Zuckerperlen','Kakaoherzen','Pistazien',[256,24,201,72]],
  ['Giebelschmuck','Lebkuchenherz','Zuckerstern','Keksrosette',[230,125,95,88]],
  ['Schornstein','Zimtrolle','Schokoriegel','Keks mit Schnee',[423,14,87,98]],
  ['Fensterläden','Pistaziengrün','Himbeerrot','Schokobraun',[135,244,109,82]],
  ['Türkranz','Wintergrün','Beerenschleife','Goldstern',[254,268,57,58]],
  ['Türschwelle','Waffelstufen','Schokostufen','Mandeltritt',[216,347,118,52]],
  ['Fensterbank','Zuckerbeeren','Mandelreihe','Winterzweige',[137,294,100,47]],
  ['Seitenfenster','Rundes Licht','Zwei Bögen','Rautenfenster',[444,228,100,76]],
  ['Dachkante','Zuckerschlaufen','Schokospitzen','Perlenband',[402,154,200,94]],
  ['Giebelrand','Eiszapfen','Schokotropfen','Sternchen',[135,68,281,165]],
  ['Vorplatz','Puderzuckerschnee','Kokosflocken','Pistazienwiese',[95,354,494,99]],
  ['Gartenweg','Kekssteine','Schokoladentaler','Bunte Kiesel',[255,372,136,84]],
  ['Gartenzaun','Salzstangen','Zuckerstangen','Schokostäbe',[409,334,191,77]],
  ['Tanne','Zimtgrün','Schneetanne','Beerenbaum',[34,220,110,177]],
  ['Beleuchtung','Honiglaterne','Lichterkette','Kerzenpaar',[102,328,108,87]],
  ['Vor der Tür','Nala und Mausi','Zwei Kekstannen','Uwes Bank',[154,347,91,68]]
];
const cream='#fff2d6', chocolate='#66301f', green='#486a48', red='#b93441', amber='#ffd783';
let crumbs;
function cookieTexture(context){
 if(!crumbs){
  crumbs=document.createElement('canvas');crumbs.width=96;crumbs.height=96;
  const g=crumbs.getContext('2d');let seed=17;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<290;i++){
   g.fillStyle=i%2?'#5e271f35':'#fff3ba50';g.beginPath();g.ellipse(rnd()*96,rnd()*96,rnd()*1.4+.3,.7,0,0,Math.PI*2);g.fill();
  }
 }
 return context.createPattern(crumbs,'repeat');
}
export function paintHouse(canvas,picks,crop){
 const c=canvas.getContext('2d');
 c.save();c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);
 const [x,y,w,h]=crop||[0,0,660,464];
 const scale=Math.min(canvas.width/w,canvas.height/h);
 c.translate((canvas.width-w*scale)/2,(canvas.height-h*scale)/2);c.scale(scale,scale);c.translate(-x,-y);
 const fill=(color)=>{c.fillStyle=color;c.fill();};
 const stroke=(color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();};
 function shape(points,color,edge,width=2){
  c.beginPath();points.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));c.closePath();fill(color);if(edge)stroke(edge,width);
 }
 function line(points,color,width=2){c.beginPath();points.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));stroke(color,width);}
 function oval(px,py,rx,ry,col,angle=0){c.beginPath();c.ellipse(px,py,rx,ry,angle,0,Math.PI*2);fill(col);}
 function candy(px,py,r,col){const g=c.createRadialGradient(px-r*.4,py-r*.5,.1,px,py,r*1.15);g.addColorStop(0,'#ffecce');g.addColorStop(.24,col);g.addColorStop(.74,col);g.addColorStop(1,'#763c29');oval(px+.7,py+1.8,r,r,'#6f361e50');oval(px,py,r,r,g);oval(px-r*.27,py-r*.3,r*.26,r*.16,'#ffffff95',-.5);}
 function star(px,py,r,col){shape(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,sz=i%2?r*.46:r;return [px+Math.cos(a)*sz,py+Math.sin(a)*sz];}),col);}
 function heart(px,py,r,col){
  c.beginPath();c.moveTo(px,py+r);c.bezierCurveTo(px-2*r,py-r*.35,px-r*.6,py-r*1.6,px,py-r*.55);
  c.bezierCurveTo(px+r*.6,py-r*1.6,px+2*r,py-r*.35,px,py+r);fill(col);
 }
 function pine(px,py,r,col){c.fillStyle=chocolate;c.fillRect(px-r*.09,py-r*.45,r*.18,r*.45);
  for(let i=0;i<3;i++){const a=r*(.53-i*.10),base=py-r*(.22+i*.28);shape([[px-a,base],[px,base-r*.7],[px+a,base]],col);}
 }
 let seed=1138;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 function biscuit(points,light,dark){
  const ys=points.map(p=>p[1]),xs=points.map(p=>p[0]);
  const top=Math.min(...ys),bottom=Math.max(...ys),left=Math.min(...xs),right=Math.max(...xs);
  const grad=c.createLinearGradient(left,top,right,bottom);grad.addColorStop(0,light);grad.addColorStop(.52,light);grad.addColorStop(1,dark);
  shape(points,grad,'#81442a',4);c.save();c.clip();
  c.fillStyle=cookieTexture(c);c.fillRect(left,top,right-left,bottom-top);c.restore();
 }
 const v=picks,has=i=>Number.isInteger(v[i]);
 const bg=c.createLinearGradient(0,0,0,465);bg.addColorStop(0,'#323c37');bg.addColorStop(.57,'#706347');bg.addColorStop(.62,'#ae805e');bg.addColorStop(1,'#754731');
 c.fillStyle=bg;c.fillRect(-60,-60,810,600);
 for(let i=0;i<45;i++){
  const px=random()*740,py=random()*230,r=random()*12+3;
  const glow=c.createRadialGradient(px,py,.1,px,py,r);
  glow.addColorStop(0,'#ffe5a684');glow.addColorStop(.25,'#ffc77960');glow.addColorStop(1,'#ecbc7100');
  oval(px,py,r,r,glow);
 }
 for(let i=0;i<135;i++){
  const py=282+random()*183,px=random()*660,len=40+random()*150;
  c.beginPath();c.moveTo(px,py);c.bezierCurveTo(px+len*.3,py-3,px+len*.65,py+2,px+len,py);stroke(i%2?'#60371928':'#f3d09f29',.7+random()*1.1);
 }
 oval(326,374,297,74,'#43251f66');oval(326,367,296,73,'#bc9872');oval(326,360,296,72,'#e7cbaa');
 if(has(14)){
  oval(326,365,286,63,['#f8eaca','#efdfbf','#9f9a60'][v[14]]);
  for(let i=0;i<420;i++){const a=random()*6.28,dist=Math.sqrt(random());
   oval(326+Math.cos(a)*dist*279,365+Math.sin(a)*dist*60,random()*2+1,.9,v[14]===2?'#677c44':'#fff9e7');}
 }
 if(has(15))for(let i=0;i<10;i++){let px=280+i*7+Math.sin(i*.7)*11,py=379+i*6;
  oval(px+(i%2?7:-9),py,9,4,[['#b97d47'],['#75402f'],[red,green,'#dfb950']][v[15]][v[15]===2?i%3:0]);}
 if(has(17)){pine(82,379,102,['#577047','#547556','#406c49'][v[17]]);
  for(let i=0;i<13;i++){const py=284+i*5,px=82+Math.sin(i*8)*i*2.3;if(v[17]===1)oval(px,py,7,3,cream);if(v[17]===2)candy(px,py,4,red);}}
 biscuit([[404,218],[579,166],[579,321],[404,372]],'#ab6840','#894526');
 biscuit([[136,220],[271,78],[406,218],[406,372],[136,372]],'#d59a61','#b77243');
 if(has(3)){
  c.save();c.beginPath();c.moveTo(136,220);c.lineTo(271,78);c.lineTo(406,218);c.lineTo(406,372);c.lineTo(136,372);c.closePath();c.clip();for(let i=0;i<31;i++){const px=145+(i%9)*30,py=216+Math.floor(i/9)*44+(i%2)*7;
   if(v[3]===0)oval(px,py,2.2,2.2,cream);
   if(v[3]===1)line([[px-9,py+6],[px+6,py-8]],'#aa583a',3);
   if(v[3]===2){for(let j=0;j<4;j++)oval(px+Math.cos(j*1.57)*3,py+Math.sin(j*1.57)*3,2.6,1.8,'#efd5a2',j*1.57);}
  }c.restore();
 }
 biscuit([[265,78],[445,32],[592,168],[411,225]],'#be8056','#a25932');
 if(has(0)){
  c.save();c.transform(1,-.258,.84,.83,270,78);c.beginPath();c.rect(1,0,177,170);c.clip();
  for(let row=0;row<8;row++)for(let j=-1;j<11;j++){const px=j*19+(row%2)*9,py=row*24;
   if(v[0]===0){c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+9,py+24,px+19,py);stroke(cream,3.8);}
   if(v[0]===1){oval(px+8,py+7,8,13,'#986538',-.13);oval(px+8,py+5,7.8,12,'#e6bd77',-.13);line([[px+6,py-3],[px+9,py+11]],'#f6d69d',1.2);}
   if(v[0]===2)candy(px+8,py+7,7,[red,green,'#da9f48'][(j+row+4)%3]);
  }c.restore();
 }
 line([[128,225],[270,78],[411,228],[595,172]],'#77432980',11);
 line([[128,223],[270,76],[411,225],[595,170]],'#79442b',9);
 line([[128,220],[270,74],[411,222],[595,167]],'#e5b583',4);
 if(has(4))for(let i=0;i<15;i++){const px=268+i*12.6,py=74-i*3.2;
  if(v[4]===0)candy(px,py,4.7,cream);else if(v[4]===1)heart(px,py,6,chocolate);else oval(px,py,6,3,green,-.5);}
 if(has(6)){const col=['#9d5730','#603720','#c58a58'][v[6]];
  shape([[441,77],[441,32],[469,28],[469,69]],col,chocolate);
  shape([[469,28],[484,34],[484,77],[469,69]],'#875035',chocolate);
  line([[440,32],[468,27],[484,33]],v[6]===2?cream:'#b78a60',6);}
 if(has(12))for(let i=0;i<15;i++){const px=412+i*12,py=224-i*3.7;
  if(v[12]===0){c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+7,py+12,px+12,py-3.7);stroke(cream,3);}
  else if(v[12]===1)shape([[px,py],[px+8,py-2],[px+5,py+7]],chocolate);else candy(px,py,4,cream);}
 if(has(13))for(let i=0;i<24;i++){const px=134+i*11.8,py=82+Math.abs(px-270)*1.03;
  if(v[13]===2)star(px,py,4.7,'#ecc66e');else line([[px,py],[px,py+6+(i%3)*3]],v[13]===0?cream:chocolate,3.4);}
 if(has(5)){const px=271,py=169;
  if(v[5]===0){heart(px,py,23,cream);heart(px,py,18,red);}else if(v[5]===1)star(px,py,26,cream);else for(let j=0;j<8;j++)oval(px+Math.cos(j*.785)*12,py+Math.sin(j*.785)*12,8,6,cream,j*.785);}
 for(const px of [180,353]){
  if(has(7))for(const dx of [-28,28]){c.fillStyle=[green,red,chocolate][v[7]];c.fillRect(px+dx-5,256,11,45);for(let n=0;n<4;n++)line([[px+dx-4,262+n*9],[px+dx+4,262+n*9]],'#fff4',1);}
  c.fillStyle='#77462c';c.fillRect(px-19,252,38,51);
  if(has(2)){const g=c.createLinearGradient(px,251,px,302);g.addColorStop(0,'#ffe9a8');g.addColorStop(1,'#edaa4d');c.fillStyle=g;c.fillRect(px-16,255,32,45);
   if(v[2]===2){shape([[px-15,255],[px+14,255],[px,279]],'#bb6262');shape([[px-15,299],[px+14,299],[px,279]],'#91a976');}
   const edge=v[2]===1?chocolate:cream;line([[px,254],[px,301]],edge,4);line([[px-17,277],[px+17,277]],edge,4);}
  if(has(10)){line([[px-25,305],[px+25,305]],chocolate,5);for(let j=-2;j<=2;j++){
    if(v[10]===0)candy(px+j*9,303,4,red);else oval(px+j*9,301,6,3,v[10]===1?'#e1bd82':green,-.6);}}
 }
 if(has(1)){c.fillStyle=v[1]===1?chocolate:'#a35c35';c.beginPath();c.roundRect(244,276,59,94,[26,26,2,2]);c.fill();stroke(v[1]===2?cream:'#de9b62',5);
  if(v[1]===0)heart(274,307,13,'#e4b587');
  if(v[1]===1)for(let i=0;i<6;i++)c.strokeRect(249+(i%2)*24,299+Math.floor(i/2)*21,22,18);
  if(v[1]===2)for(let i=0;i<6;i++){line([[241,300+i*11],[246,295+i*11]],red,3);line([[301,300+i*11],[306,295+i*11]],red,3);}
  candy(293,337,3.2,amber);
 }else{c.beginPath();c.roundRect(247,283,50,87,[24,24,1,1]);fill('#875231');}
 if(has(8)){if(v[8]===2)star(273,286,13,amber);
  else for(let j=0;j<12;j++)candy(273+Math.cos(j*.524)*10,285+Math.sin(j*.524)*10,4,v[8]===0?green:red);}
 if(has(9)){for(let i=0;i<2;i++)shape([[236-i*5,366+i*5],[306+i*5,366+i*5],[312+i*5,370+i*5],[230-i*5,370+i*5]],['#cf9b68',chocolate,'#e3bf84'][v[9]],'#985f40',1);}
 if(has(11)){c.save();c.transform(1,-.28,0,1,493,263);
  if(v[11]===2)shape([[0,-25],[25,0],[0,25],[-25,0]],amber,cream,4);
  else for(const off of v[11]===1?[-14,14]:[0]){oval(off,0,v[11]===0?21:10,21,cream);oval(off,0,v[11]===0?17:7,17,amber);}
  c.restore();}
 if(has(16)){const col=['#ab7547',cream,chocolate][v[16]];
  for(let j=0;j<9;j++){let px=415+j*19,py=390-j*5;
   line([[px,py],[px,py-26]],col,5);if(v[16]===1)line([[px-1,py-15],[px+1,py-18]],red,4);}
  line([[410,373],[575,330]],col,4);}
 if(has(18)){
  if(v[18]===1){line([[117,342],[151,350],[187,342]],chocolate,2);for(let j=0;j<7;j++)candy(119+j*11,344+Math.sin(j*.52)*7,3,amber);}
  else for(const px of v[18]===0?[123]:[119,135]){line([[px,386],[px,350]],chocolate,3);oval(px,350,v[18]===0?9:4,9,amber);if(v[18]===0)shape([[px-12,346],[px,338],[px+12,346]],green);}
 }
 if(has(19)){
  if(v[19]===1){pine(181,390,23,green);pine(209,390,33,'#66805e');}
  else if(v[19]===2){for(const px of [174,220])line([[px,376],[px,390]],chocolate,4);line([[168,373],[224,373]],'#bf8550',7);line([[170,363],[224,363]],chocolate,5);}
  else for(const [px,py] of [[180,382],[207,386]]){oval(px,py,9,13,'#b57644');oval(px,py-12,9,8,'#cd945f');
   shape([[px-9,py-14],[px-8,py-25],[px-2,py-18]],'#cb925e');shape([[px+1,py-17],[px+8,py-25],[px+9,py-13]],'#cb925e');
   oval(px-3,py-12,1,1,chocolate);oval(px+3,py-12,1,1,chocolate);c.beginPath();c.moveTo(px+7,py+6);c.quadraticCurveTo(px+22,py+9,px+15,py-3);stroke('#b57644',4);}
 }
 c.restore();
}
