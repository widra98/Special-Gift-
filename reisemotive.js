// Coordinates use the same print area for all nine luggage labels.
export const vehicles = [
  'Cityrad','Lastenrad','Tandem',
  'Retro-Roller','Sportroller','Tourenroller',
  'Kleinwagen','Cabrio','Kombi'
];
const colors=['#8c4135','#286858','#476681','#b44851','#bd662a','#3a6771','#c78a25','#a9493b','#4a7380'];
export function vehicleArt(id){
 const canvas=document.createElement('canvas');
 canvas.width=288;canvas.height=144;canvas.setAttribute('aria-hidden','true');
 const g=canvas.getContext('2d');g.scale(2,2);
 const ink='#293d40',paper='#ffeed1',color=colors[id];
 g.lineJoin='round';g.lineCap='round';
 function line(points,stroke=ink,width=3,fill){
  g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));
  if(fill){g.closePath();g.fillStyle=fill;g.fill();}
  g.strokeStyle=stroke;g.lineWidth=width;g.stroke();
 }
 function wheel(x,r){
  g.beginPath();g.arc(x,53,r,0,Math.PI*2);g.fillStyle=paper;g.fill();
  g.lineWidth=3.5;g.strokeStyle=ink;g.stroke();
  g.beginPath();g.arc(x,53,2,0,Math.PI*2);g.fillStyle=ink;g.fill();
 }
 line([[6,66],[138,66]],'#c4afa0',1);
 if(id<3){
  const front=id===1?125:114;wheel(23,12);wheel(front,12);
  line([[23,53],[42,32],[56,53],[23,53]],color,4);
  line([[40,29],[46,29]],ink,4);
  if(id===1){
   line([[56,53],[70,48],[109,48],[114,30],[125,53]],color,4);
   line([[68,32],[108,32],[103,45],[74,45]],ink,2,'#d7a563');
   line([[112,32],[109,22],[101,22]]);
  }else{
   line([[56,53],[100,29],[114,53]],color,4);
   line([[100,29],[97,20],[104,20]]);
   if(id===2){line([[49,33],[67,33],[78,51],[100,29]],color,4);line([[67,32],[65,24]]);line([[60,23],[70,23]],ink,4);}
   else{line([[42,32],[55,45],[95,30]],color,3);line([[103,27],[116,27],[119,18],[101,18]],ink,2,'#c79862');}
  }
 }else if(id<6){
  wheel(29,9);wheel(114,9);
  const shapes=[
   [[15,48],[20,35],[39,31],[56,34],[59,49],[77,49],[91,35],[95,19],[103,19],[106,40],[117,45],[120,49],[101,48],[95,41],[84,55],[46,55],[42,45],[27,42]],
   [[14,35],[53,29],[69,43],[85,43],[99,20],[114,26],[104,39],[122,47],[117,50],[100,45],[83,54],[51,54],[39,42],[22,44]],
   [[13,47],[16,34],[51,33],[63,42],[81,44],[95,23],[108,24],[106,40],[121,46],[121,50],[101,47],[92,44],[82,55],[49,55],[39,43],[23,43]]
  ];
  line(shapes[id-3],ink,2,color);line([[27,31],[49,31]],ink,5);line([[94,23],[91,16],[85,16]]);
  if(id===5){line([[13,21],[33,21],[33,31],[13,31]],ink,2,'#b09a73');line([[96,23],[99,6],[109,7],[106,24]],ink,2,'#c7e6dd');}
 }else{
  const roof=[
   [[14,49],[17,35],[34,33],[45,17],[78,17],[96,32],[114,35],[124,45],[123,54],[14,54]],
   [[11,48],[16,35],[35,34],[40,36],[72,36],[83,20],[87,20],[85,34],[119,38],[130,47],[127,54],[12,54]],
   [[10,46],[14,24],[21,18],[80,18],[101,33],[122,37],[131,46],[128,54],[10,54]]
  ];
  line(roof[id-6],ink,2,color);
  if(id===7){line([[44,34],[40,26],[35,26]],ink,4);line([[66,34],[63,26],[58,26]],ink,4);}
  else{line([[id===8?21:40,32],[id===8?23:48,21],[76,21],[89,32]],ink,1.8,'#c9e6df');line([[61,22],[61,32]],ink,2);}
  wheel(33,9);wheel(102,9);line([[116,41],[122,42]],'#fff5c3',3);
 }
 return canvas;
}
