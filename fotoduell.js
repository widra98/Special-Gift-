const mottos = [
  'Dienstfoto nach gestrichenem Urlaub', 'Stell einen unserer Insider nach',
  'Dein Gesicht, wenn der Lieferdienst klingelt', 'Das schlechteste Urlaubsprospekt der Welt',
  'Ein Albumcover aus deinem Alltag', 'Kurz vor der Bescherung erwischt',
  'Das dramatischste Wetterfoto', 'Ein winziger Gegenstand, ganz groß',
  'Ein stilles „Ich vermisse dich“', 'Dein Filmplakat für einen ganz normalen Montag',
  'So sieht Feierabend aus', 'Ein Gesicht in einem Alltagsgegenstand',
  'Eine Liebeserklärung in drei Gegenständen', 'Undercover in der eigenen Küche',
  'Wer wohnt denn hier?', 'Ein Foto, das man beinahe hören kann'
];
const motto = r => mottos[(r-1) % mottos.length];
const node = (tag,text,cls) => {
  const x = document.createElement(tag);
  if (text) x.textContent = text;
  if (cls) x.className = cls;
  return x;
};
function button(label,fn) {
  const b=node('button',label,'secondary');
  b.type='button'; b.onclick=fn; return b;
}
let reference = null;
export function clearReference() { reference = null; }
async function referencePhoto(api) {
  const key64 = await api.rpc('rq_fotoduell',{aktion:'vorlage'});
  const key = await crypto.subtle.importKey('raw',Uint8Array.from(atob(key64),c=>c.charCodeAt(0)),{name:'AES-GCM'},false,['decrypt']);
  const response = await fetch(new URL('./ausweis-foto.bin',import.meta.url));
  if (!response.ok) throw Error();
  const bytes = new Uint8Array(await response.arrayBuffer());
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
  return new Blob([plain],{type:'image/jpeg'});
}
export async function mountReference(holder,api) {
  const image=node('img'); image.alt='Kiras Schmollfoto aus dem Kalender vom letzten Jahr';
  holder.append(image);
  try {
    reference ??= referencePhoto(api);
    const blob = await reference;
    if (!holder.isConnected) return;
    const url = URL.createObjectURL(blob);
    image.onload=image.onerror=()=>URL.revokeObjectURL(url);
    image.src=url;
  } catch {
    reference=null;
    image.replaceWith(button('Vorlage erneut laden',event=>{event.currentTarget.remove();void mountReference(holder,api);}));
  }
}
export async function compactPhoto(file) {
  if (!file) throw Error('Bitte wähle ein Foto.');
  const url=URL.createObjectURL(file), image=new Image();
  try {
    image.src=url;
    await image.decode().catch(()=>{throw Error('Dieses Bild lässt sich nicht öffnen. Wähle bitte ein JPEG, PNG oder WebP.');});
    const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    for (let attempt=0;attempt<5;attempt++) {
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',.84).split(',')[1];
      if (data && data.length<=400000) return data;
      canvas.width=Math.max(1,Math.floor(canvas.width*.75));
      canvas.height=Math.max(1,Math.floor(canvas.height*.75));
    }
    throw Error('Das Foto ist zu groß. Bitte wähle einen kleineren Ausschnitt.');
  } finally { URL.revokeObjectURL(url); }
}

export class FotoDuell {
  constructor(api,refreshPoints) {
    this.api=api; this.refreshPoints=refreshPoints;
    this.root=document.getElementById('duellPanel'); this.version=0;
    setInterval(()=>{if(this.user && !document.hidden) void this.read();},8000);
  }
  route(name,user) {
    const next=name==='fotoduell' ? user : null;
    if (!user) clearReference();
    if (next?.id===this.user?.id) return;
    this.version++;this.user=next;this.runde=null;this.key='';this.busy=false;this.loading=false;
    this.root.replaceChildren();
    if (next) void this.read();
  }
  async read() {
    if (this.busy || this.loading || !this.user) return;
    const token=this.version;this.loading=true;
    try {
      const d=await this.api.rpc('rq_fotoduell',{daten:{runde:this.runde}});
      if(token===this.version) this.draw(d);
    } catch(e) {if(token===this.version) this.error(e.message);}
    finally {if(token===this.version)this.loading=false;}
  }
  error(text) {
    let line=this.root.querySelector('.duell-error');
    if(!line){line=node('p','','duell-error');line.setAttribute('role','alert');this.root.append(line);}
    line.textContent=text;
  }
  async submit(action,data,runde,control) {
    if(this.busy) return;
    const token=++this.version;this.loading=false;this.busy=true;control.disabled=true;
    try {
      if(action==='foto') data={bild:await compactPhoto(data)};
      if(token!==this.version)return;
      const d=await this.api.rpc('rq_fotoduell',{aktion:action,daten:{...data,runde}});
      if(token===this.version)this.draw(d);
    } catch(e){if(token===this.version)this.error(e.message);}
    finally {if(token===this.version){this.busy=false;control.disabled=false;}}
  }
  async photo(holder,person,runde) {
    const load=async()=>{
      try {
        const data=await this.api.rpc('rq_fotoduell',{aktion:'bild',daten:{person,runde}});
        if(!data)throw Error();
        const img=node('img');img.alt='Beitrag zum Fotoduell';img.src='data:image/jpeg;base64,'+data;
        holder.replaceChildren(img);
      } catch {holder.replaceChildren(button('Foto erneut laden',load));}
    };
    await load();
  }
  draw(d) {
    const key=JSON.stringify(d);
    if(key===this.key)return;
    const changedResult=this.lastRound===d.runde && this.lastVotes<2 && d.stimmen===2;
    this.lastRound=d.runde;this.lastVotes=d.stimmen;this.key=key;
    this.root.replaceChildren();
    const label=node('label','Runde auswählen');
    const select=node('select');
    for(let i=d.aktuell;i>=1;i--)select.add(new Option(i+' · '+motto(i),String(i),false,i===d.runde));
    select.onchange=()=>{
      if(this.busy){select.value=String(d.runde);return;}
      this.version++;this.loading=false;this.runde=Number(select.value);void this.read();
    };
    label.append(select);this.root.append(label,node('h2',motto(d.runde)));
    if(d.runde===1){
      const ref=node('figure','','duell-card');ref.append(node('figcaption','Die Vorlage aus dem letzten Jahr'));
      this.root.append(ref);void mountReference(ref,this.api);
    }
    this.root.append(node('p','Ihr ladet je ein Foto hoch. Sobald beide da sind, stimmt ihr verdeckt ab. Zwei Stimmen für dasselbe Bild bringen einen Prämienpunkt. Bei Gleichstand teilt ihr den Sieg ohne Punkt.'));
    if(d.runde===d.aktuell)this.root.append(node('p','Nächstes Motto am '+d.naechste.split('-').reverse().join('.')+'.'));
    const mine=d.fotos.some(f=>f.person===this.user.id);
    if(!mine) {
      const field=node('label','Dein Foto');const input=node('input');input.type='file';input.accept='image/*';
      const upload=button('Foto verbindlich abgeben',()=>this.submit('foto',input.files[0],d.runde,upload));
      upload.disabled=true;input.onchange=()=>{upload.disabled=!input.files.length;};
      field.append(input);this.root.append(field,upload);
    } else if(d.fotos.length===1)this.root.append(node('p','Dein Foto ist abgegeben. Das andere bleibt bis zur gemeinsamen Aufdeckung verborgen.'));
    const grid=node('div','','duell-grid');this.root.append(grid);
    for(const f of d.fotos){
      const card=node('article','','duell-card'),pic=node('div');
      card.append(node('h3',f.name),pic);grid.append(card);void this.photo(pic,f.person,d.runde);
      if(d.fotos.length===2 && !d.gewaehlt){
        const vote=button('Für '+f.name+' stimmen',()=>this.submit('stimme',{favorit:f.person},d.runde,vote));
        card.append(vote);
      }
    }
    if(d.stimmen===2){
      const winner=d.fotos.find(f=>f.person===d.sieger);
      this.root.append(node('p',winner ? winner.name+' gewinnt und bekommt 1 Prämienpunkt!' : 'Gleichstand! Ihr teilt euch diesen Sieg.','duell-result'));
      if(changedResult)void this.refreshPoints();
    } else if(d.gewaehlt)this.root.append(node('p','Deine Stimme ist gespeichert. Das Ergebnis erscheint, sobald ihr beide abgestimmt habt.'));
  }
}
