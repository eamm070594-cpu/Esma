/* Chat del equipo dentro de la app de ESMA.
   Lee hubChat (lo escribe solo el puente de la compu) y deja los mensajes nuevos en hubChatEntrada. */
(function(){
  "use strict";
  const COLORES={edgar:"#111827",ana_paula:"#db2777",grok_bot:"#7c3aed",claude:"#c2410c",gemini:"#1d4ed8",steve:"#047857",codex:"#be185d"};
  const GENTE={"4xBCCFal1iRdW9zTGoShgq8tlp53":"edgar","Ngs2VAvyH9MHFvQMM3EJAEfJmPa2":"ana_paula"};
  const MAX_TEXTO=4000, MAX_FOTO=650000;
  const VERSION=15;
  let bajas=[], mensajes=[], enviando=[], foto="", yo="", montado=false, ultimoLatido=0, reloj=null, pegado=true, perfiles={}, rec=null; const pdfs={};
  const LLAVE="BNMPkT197eCr0vfs6bDlMZSz61gqWXvlrsSw8XMFonvZA46KnTPB39_R4OOAM4zXVji3nsi--muAUxMvpRExUh8", CTL="[[avisos]]", CLAVE_AV="esma_avisos"; let regSW=null;

  const el=(tag,clase,texto)=>{ const n=document.createElement(tag); if(clase) n.className=clase; if(texto!=null) n.textContent=texto; return n; };
  const $c=(id)=>document.getElementById(id);
  const fecha=(v)=>{ const d=v&&v.toDate?v.toDate():new Date(v||0); return isNaN(d)||!d.getTime()?null:d; };
  const hora=(d)=>d?d.toLocaleString("es-MX",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}):"";
  // Solo se dibujan fotos incrustadas; nunca una liga externa.
  const fotoSegura=(s)=>typeof s==="string"&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);

  function estilos(){
    if($c("chatCss")) return;
    const s=el("style"); s.id="chatCss";
    s.textContent=`
    #page-chat.active{display:flex;flex-direction:column;height:100%;min-height:0;}
    body:has(#page-chat.active) #btnFloatBack{display:none!important;} /* tapaba el boton de fotos */
    #chatCaja{display:flex;flex-direction:column;flex:1;min-height:0;max-width:820px;width:100%;margin:0 auto;}
    #chatCab{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;border-bottom:1px solid var(--border);}
    #chatCab h1{font-size:20px;margin:0;flex:1;}
    #chatEstado{font-size:12px;color:var(--muted);}
    #chatEstado.ok{color:var(--green);} #chatEstado.mal{color:var(--amber);}
    #chatLista{flex:1;min-height:0;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain;}
    .cf{display:flex;gap:8px;align-items:flex-end;max-width:92%;align-self:flex-start;} .cf.mio{align-self:flex-end;flex-direction:row-reverse;}
    .cp{width:34px;height:34px;flex:none;border-radius:50%;object-fit:cover;display:grid;place-items:center;color:#fff;font-weight:700;font-size:14px;overflow:hidden;}
    .cm{min-width:0;background:var(--card);border:1px solid var(--border);border-radius:14px 14px 14px 4px;padding:8px 12px;}
    .cm.mio{background:#e6f4f1;border-color:#bfe3dc;border-radius:14px 14px 4px 14px;}
    .cm b{font-size:12.5px;} .cm time{font-size:11px;color:var(--muted);margin-left:8px;}
    .cm p{margin:3px 0 0;font-size:15px;line-height:1.42;white-space:pre-wrap;overflow-wrap:anywhere;}
    .cm img{display:block;max-width:100%;max-height:340px;border-radius:8px;margin-top:6px;}
    .cm small{display:block;margin-top:5px;color:var(--muted);font-size:12px;overflow-wrap:anywhere;}
    .cPdf{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin-top:8px;padding:8px 12px;border:1px solid var(--accent);border-radius:10px;background:var(--bg);color:var(--text);font:inherit;font-size:14px;font-weight:600;text-align:left;text-decoration:none;cursor:pointer;overflow-wrap:anywhere;} .cPdf span{flex:1;min-width:0;} .cPdf i{font-style:normal;color:var(--accent);white-space:nowrap;}
    .cVid{position:relative;display:block;width:100%;max-width:300px;min-height:120px;margin-top:8px;padding:0;border:0;border-radius:10px;background:#111;color:#fff;font:inherit;cursor:pointer;overflow:hidden;} .cm .cVid img{margin:0;width:100%;max-height:300px;object-fit:cover;opacity:.8;} .cVid span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.72);border-radius:22px;padding:10px 16px;font-size:14px;font-weight:600;white-space:nowrap;}
    #chatVideo{position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center;} #chatVideo video{width:100%;height:100%;object-fit:contain;} #chatVideo button{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;z-index:1;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:rgba(255,255,255,.92);color:#111;font:inherit;font-weight:600;cursor:pointer;}
    .cF{display:block;max-width:100%;padding:0;border:0;background:none;cursor:zoom-in;}
    #chatGrande{position:fixed;inset:0;z-index:9999;background:#000;} #chatGrande>div{position:absolute;inset:0;overflow:auto;display:flex;-webkit-overflow-scrolling:touch;} #chatGrande img{margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in;} #chatGrande.zoom img{max-width:none;max-height:none;flex:none;cursor:zoom-out;} #chatGrande>button{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#fff;color:#111;font:inherit;font-weight:600;cursor:pointer;}
    .cr{display:inline-flex;align-items:center;min-height:32px;margin-top:6px;padding:0 10px;border:0;border-radius:16px;background:rgba(15,118,110,.1);color:var(--accent);font:inherit;font-size:13px;font-weight:600;cursor:pointer;}
    .cq{display:block;width:100%;min-width:0;margin-top:5px;padding:5px 9px;border:0;border-left:3px solid var(--accent);border-radius:6px;background:rgba(100,116,139,.13);color:inherit;font:inherit;font-size:12.5px;text-align:left;cursor:pointer;} .cq b,.cq span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .cq span{opacity:.8;}
    #chatCita{display:none;align-items:center;gap:8px;margin-bottom:8px;} #chatCita .cq{flex:1;margin:0;}
    #chatNueva{display:block;width:100%;min-height:44px;border:0;background:var(--accent);color:#fff;font:inherit;font-size:14px;font-weight:600;cursor:pointer;}
    .cv{display:block;margin:4px 0 0 auto;padding:2px 0;border:0;background:none;color:inherit;opacity:.8;font:inherit;font-size:12px;line-height:1.5;text-align:right;cursor:pointer;} .cv span{display:block;}
    #chatCampana{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid var(--border);border-radius:20px;background:var(--card);color:var(--text);font:inherit;font-size:13px;cursor:pointer;} #chatCampana.falta{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600;}
    #chatUso,#chatLiga{flex:none;width:40px;height:40px;margin-left:6px;border:1px solid var(--border);border-radius:20px;background:var(--card);font-size:16px;cursor:pointer;}
    #chatLigas{display:none;padding:4px 16px 14px;border-bottom:1px solid var(--border);background:var(--card);color:var(--text);font-size:15px;max-height:60vh;overflow-y:auto;} #chatLigas b{display:block;margin:12px 0 2px;font-size:13px;opacity:.75;} #chatLigas div{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--border);} #chatLigas a{flex:1;min-height:44px;display:flex;align-items:center;color:var(--text);font-weight:600;text-decoration:none;} #chatLigas button{min-height:36px;padding:0 12px;border:1px solid var(--border);border-radius:8px;background:transparent;color:var(--text);font-size:13px;}
    #chatTokens{display:none;padding:12px 16px;border-bottom:1px solid var(--border);background:var(--card);color:var(--text);font-size:14px;max-height:60vh;overflow-y:auto;} #chatTokens b{display:block;margin:8px 0 2px;} #chatTokens small{display:block;opacity:.75;font-size:12.5px;} #chatTokens .barra{height:8px;border-radius:4px;background:var(--border);overflow:hidden;margin:4px 0;} #chatTokens .barra i{display:block;height:100%;background:#1f9d55;} #chatTokens .barra i.medio{background:#d98a00;} #chatTokens .barra i.lleno{background:#d33;}
    #chatAvisos{display:none;padding:12px 16px;border-bottom:1px solid var(--border);background:var(--card);} #chatAvisos p{margin:0 0 8px;font-size:14px;line-height:1.4;} #chatAvisos div{display:flex;flex-wrap:wrap;gap:8px;} #chatAvisos button{min-height:44px;padding:0 14px;border:1px solid var(--border);border-radius:22px;background:var(--bg);color:var(--text);font:inherit;font-size:14px;cursor:pointer;} #chatAvisos button.on{background:var(--accent);border-color:var(--accent);color:#fff;} #chatAvisos button:disabled{opacity:.5;}
    .cm.espera{opacity:.65;}
    #chatPie{border-top:1px solid var(--border);padding:8px 12px calc(10px + env(safe-area-inset-bottom));background:var(--bg);}
    #chatLista a.cl{color:#0b6bcb;text-decoration:underline;overflow-wrap:anywhere;} #chatLista .cm.mio a.cl{color:inherit;}
    #chatPara{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;}
    #chatPara button{border:1px solid var(--border);background:var(--card);color:var(--text);border-radius:18px;padding:7px 14px;font:inherit;font-size:14px;cursor:pointer;}
    #chatPara button.on{background:var(--accent);border-color:var(--accent);color:#fff;}
    #chatFila{display:flex;gap:8px;align-items:flex-end;}
    #chatTxt{flex:1;resize:none;font:inherit;font-size:16px;line-height:1.35;border:1px solid var(--border);border-radius:14px;padding:10px 12px;max-height:130px;background:var(--card);color:var(--text);}
    .chatBtn{width:44px;height:44px;flex:none;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:19px;cursor:pointer;display:grid;place-items:center;}
    .chatBtn.enviar{background:var(--accent);border-color:var(--accent);color:#fff;} .chatBtn:disabled{opacity:.45;}
    .chatBtn.oye{background:var(--red);border-color:var(--red);color:#fff;animation:chatOye 1.2s infinite;} @keyframes chatOye{50%{opacity:.6;}} @media(prefers-reduced-motion:reduce){.chatBtn.oye{animation:none;}}
    #chatPrev{display:none;align-items:center;gap:10px;margin-bottom:8px;font-size:13px;} #chatPrev img{height:56px;border-radius:8px;}
    #chatAviso{color:var(--red);font-size:13px;margin-bottom:6px;display:none;}
    @media(max-width:767px){#page-chat.active{padding:0;}#page-chat.active{height:calc(100dvh - var(--nav-h) - 60px - env(safe-area-inset-bottom));}}`;
    document.head.appendChild(s);
  }

  function pagina(){
    if($c("page-chat")) return;
    const p=el("div","page"); p.id="page-chat";
    p.innerHTML=`<div id="chatCaja"><div id="chatCab"><h1>Chat</h1><span id="chatEstado">Conectando…</span><button type="button" id="chatCampana" aria-expanded="false" aria-controls="chatAvisos">Avisos</button><button type="button" id="chatLiga" aria-label="Ligas importantes de ESMA" aria-expanded="false" aria-controls="chatLigas">🔗</button><button type="button" id="chatUso" aria-label="Uso de tokens" aria-expanded="false" aria-controls="chatTokens">📊</button></div><div id="chatAvisos"></div><div id="chatTokens"></div><div id="chatLigas"></div>
      <div id="chatLista" aria-live="polite"></div>
      <div id="chatPie"><div id="chatAviso" role="alert"></div>
        <div id="chatPrev"><img alt="Foto por enviar"><span>Foto lista</span><button type="button" class="btn small" id="chatQuita">Quitar</button></div>
        <div id="chatCita"></div>
        <div id="chatPara" aria-label="Para quién"><button type="button" data-a="@luck">Luck</button><button type="button" data-a="@layla">Layla</button><button type="button" data-a="@ana_paula">Ana Paula</button><button type="button" data-a="@pipilin">Luis</button><button type="button" data-a="@edgar">Edgar</button></div>
        <div id="chatFila"><input type="file" id="chatFile" accept="image/*" hidden>
          <button type="button" class="chatBtn" id="chatFoto" aria-label="Agregar foto"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L6 20"/></svg></button>
          <textarea id="chatTxt" rows="1" maxlength="${MAX_TEXTO}" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea>
          <button type="button" class="chatBtn" id="chatMic" aria-label="Dictar" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <button type="button" class="chatBtn enviar" id="chatEnviar" aria-label="Enviar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div></div>`;
    $c("screen").appendChild(p);
    p.querySelectorAll("[data-a]").forEach(b=>b.addEventListener("click",()=>b.classList.toggle("on")));
    const l=$c("chatLista"), nota=()=>{ pegado=l.scrollHeight-l.scrollTop-l.clientHeight<90; };
    ["wheel","touchmove","touchend","keyup","pointerup"].forEach(e=>l.addEventListener(e,()=>setTimeout(nota,120),{passive:true}));
    const t=$c("chatTxt");
    t.addEventListener("input",()=>{ t.style.height="auto"; t.style.height=Math.min(t.scrollHeight+2,130)+"px"; });
    t.addEventListener("keydown",e=>{ if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&matchMedia("(hover:hover)").matches){ e.preventDefault(); enviar(); } });
    $c("chatEnviar").addEventListener("click",enviar); $c("chatMic").addEventListener("click",dictar);
    $c("chatFoto").addEventListener("click",()=>$c("chatFile").click());
    $c("chatFile").addEventListener("change",async e=>{ const f=e.target.files[0]; e.target.value=""; if(!f) return;
      try{ foto=await reducir(f); $c("chatPrev").style.display="flex"; $c("chatPrev").querySelector("img").src=foto; aviso(""); }
      catch(_){ aviso("No pude abrir esa foto. Prueba con otra."); } });
    $c("chatQuita").addEventListener("click",quitarFoto);
    $c("chatLiga").addEventListener("click",()=>{ const a=$c("chatLigas"), v=a.style.display!=="block"; cerrarPanel(); cerrarTokens(); if(v) panelLigas(); a.style.display=v?"block":"none"; $c("chatLiga").setAttribute("aria-expanded",v); });
    $c("chatUso").addEventListener("click",()=>{ const a=$c("chatTokens"), v=a.style.display!=="block"; cerrarPanel(); a.style.display=v?"block":"none"; $c("chatUso").setAttribute("aria-expanded",v); if(v) panelTokens(); });
    $c("chatCampana").addEventListener("click",()=>{ const a=$c("chatAvisos"), v=a.style.display!=="block"; a.style.display=v?"block":"none"; $c("chatCampana").setAttribute("aria-expanded",v); if(v) panelAvisos(); });
    campana();
  }
  function quitarFoto(){ foto=""; $c("chatPrev").style.display="none"; }
  function aviso(t){ const a=$c("chatAviso"); a.textContent=t; a.style.display=t?"block":"none"; }

  async function reducir(file){
    const url=URL.createObjectURL(file);
    try{
      const im=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=url; });
      for(const [lado,cal] of [[1400,.8],[1200,.7],[900,.65],[700,.55]]){
        const k=Math.min(1,lado/Math.max(im.width,im.height)), c=document.createElement("canvas");
        c.width=Math.max(1,Math.round(im.width*k)); c.height=Math.max(1,Math.round(im.height*k));
        const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height);
        const d=c.toDataURL("image/jpeg",cal); if(d.length<=MAX_FOTO) return d;
      }
      throw new Error("grande");
    } finally { URL.revokeObjectURL(url); }
  }

  // Dictado: convierte la voz en texto dentro del cuadro; no manda nada hasta tocar Enviar.
  function dictar(){
    if(rec){ rec.stop(); return; }
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition, t=$c("chatTxt"), b=$c("chatMic");
    const teclado="Aquí no funciona este micrófono. Toca el cuadro para escribir y usa el micrófono del teclado.";
    if(!SR){ aviso(teclado); t.focus(); return; }
    const base=t.value.trim()?t.value.trim()+" ":"", r=new SR(); 
    r.lang="es-MX"; r.interimResults=true; r.continuous=!/Android/i.test(navigator.userAgent); // en Android el modo continuo repite palabras
    const fin=()=>{ if(rec===r) rec=null; b.classList.remove("oye"); b.setAttribute("aria-pressed","false"); b.setAttribute("aria-label","Dictar"); t.placeholder="Escribe un mensaje"; };
    r.onstart=()=>{ b.classList.add("oye"); b.setAttribute("aria-pressed","true"); b.setAttribute("aria-label","Detener dictado"); t.placeholder="Te escucho…"; aviso(""); };
    r.onresult=e=>{ if(rec!==r) return; t.value=(base+[...e.results].map(x=>x[0].transcript.trim()).join(" ")).replace(/\s+/g," ").slice(0,MAX_TEXTO); t.dispatchEvent(new Event("input")); };
    r.onerror=e=>{ if(e.error==="aborted") return; aviso(e.error==="not-allowed"?"Permite el micrófono en tu navegador para dictar, o usa el micrófono del teclado.":e.error==="no-speech"?"No te escuché. Toca el micrófono e intenta otra vez.":teclado); };
    r.onend=fin; rec=r;
    try{ r.start(); }catch(_){ fin(); aviso(teclado); }
  }
  function callar(){ const r=rec; if(r){ rec=null; r.onend&&r.onend(); try{ r.abort(); }catch(_){} } }

  async function enviar(){
    callar();
    const t=$c("chatTxt"); let texto=t.value.trim();
    const u=firebase.auth().currentUser;
    if((!texto&&!foto)||!u) return;
    const para=[...document.querySelectorAll("#chatPara .on")].map(b=>b.dataset.a).filter(a=>!new RegExp("(^|\\W)"+a+"(?!\\w)","i").test(texto));
    if(para.length) texto=(para.join(" ")+" "+texto).trim();
    if(citado) texto=`[[re:${citado}]]`+texto;
    if(texto.length>MAX_TEXTO){ aviso("El mensaje es muy largo. Mándalo en dos partes."); return; }
    const doc={uid:u.uid,texto,creado:firebase.firestore.FieldValue.serverTimestamp()}; if(foto) doc.foto=foto;
    const b=$c("chatEnviar"); b.disabled=true; aviso(""); pegado=true;
    try{ await firestore.collection("hubChatEntrada").add(doc); t.value=""; t.style.height="auto"; quitarFoto(); citar(); }
    catch(e){ console.error("chat:",e&&e.code); aviso("No se envió. Revisa tu internet y vuelve a intentar."); }
    b.disabled=false; t.focus();
  }

  // PDF: llega en pedazos; se arma en el teléfono y se abre. Si el navegador no deja abrirlo solo, el botón queda como liga.
  const ANDROID=/Android/i.test(navigator.userAgent);
  function botonPdf(json){
    let a; try{ a=JSON.parse(json); }catch(_){ return null; }
    if(!a||!/^pdf-\d+-\d+$/.test(a.clave)||!(a.partes>0&&a.partes<=12)) return null;
    const e=pdfs[a.clave]||{}, b=el(e.url?"a":"button","cPdf"); b.dataset.pdf=a.clave;
    b.append(el("span","",String(a.nombre||"Documento.pdf")),el("i","",e.url?"Toca para abrir":e.baja?"Abriendo…":"Abrir PDF"));
    if(e.url){ b.href=e.url; if(ANDROID) b.download=a.nombre; else { b.target="_blank"; b.rel="noopener"; } }
    else { b.type="button"; b.disabled=!!e.baja; b.addEventListener("click",()=>abrirPdf(a)); }
    return b;
  }
  async function abrirPdf(a){
    if(pdfs[a.clave]) return; pdfs[a.clave]={baja:true}; aviso(""); pintar();
    try{
      const ps=await Promise.all([...Array(a.partes).keys()].map(k=>firestore.collection("hubChatEstado").doc(a.clave+"-"+k).get()));
      const s=atob(ps.map(d=>{ if(!d.exists) throw new Error("falta"); return d.data().d; }).join("")), u=new Uint8Array(s.length);
      for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
      if(s.slice(0,5)!=="%PDF-") throw new Error("no es pdf");
      pdfs[a.clave]={url:URL.createObjectURL(new Blob([u],{type:"application/pdf"}))}; pintar();
      const l=document.querySelector('[data-pdf="'+a.clave+'"]'); if(l) l.click();
    }catch(e){ console.error("chat pdf:",e&&(e.code||e.message)); delete pdfs[a.clave]; pintar(); aviso("No se pudo abrir el PDF. Revisa tu internet y vuelve a tocarlo."); }
  }

  // Video: se guarda unos días en la nube en pedazos; se arma al tocarlo y se ve en pantalla completa.
  const videosListos={};
  function botonVideo(json){
    let a; try{ a=JSON.parse(json); }catch(_){ return null; }
    if(!a||!/^vid-\d+-\d+$/.test(a.clave)||!(a.partes>0&&a.partes<=14)) return null;
    if(!videosListos[a.clave]&&!(a.vence>Date.now())) return el("small","","🎬 "+(a.nombre||"Video")+" · video vencido, está en la laptop");
    const b=el("button","cVid"); b.type="button"; b.dataset.vid=a.clave; b.setAttribute("aria-label","Ver video "+(a.nombre||""));
    if(fotoSegura(a.foto)){ const i=el("img"); i.alt=""; i.onload=()=>{ const l=$c("chatLista"); if(pegado&&l) l.scrollTop=l.scrollHeight; }; i.src=a.foto; b.append(i); }
    const s=videosListos[a.clave]; b.append(el("span","",s==="baja"?"Cargando…":"▶ Ver video")); b.disabled=s==="baja";
    b.addEventListener("click",()=>verVideo(a)); return b;
  }
  async function verVideo(a){
    if(videosListos[a.clave]==="baja") return;
    if(!videosListos[a.clave]){
      videosListos[a.clave]="baja"; aviso(""); pintar();
      try{
        const ps=await Promise.all([...Array(a.partes).keys()].map(k=>firestore.collection("hubChatEstado").doc(a.clave+"-"+k).get()));
        const s=atob(ps.map(d=>{ if(!d.exists) throw new Error("falta"); return d.data().d; }).join("")), u=new Uint8Array(s.length);
        for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
        if(s.slice(4,8)!=="ftyp") throw new Error("no es video");
        videosListos[a.clave]=URL.createObjectURL(new Blob([u],{type:"video/mp4"})); pintar();
      }catch(e){ console.error("chat video:",e&&(e.code||e.message)); delete videosListos[a.clave]; pintar(); aviso("No se pudo cargar el video. Revisa tu internet y vuelve a tocarlo."); return; }
    }
    const c=el("div"); c.id="chatVideo"; c.setAttribute("role","dialog"); c.setAttribute("aria-modal","true"); c.setAttribute("aria-label","Video");
    const v=el("video"); v.controls=true; v.playsInline=true; v.preload="auto"; if(fotoSegura(a.foto)) v.poster=a.foto; v.src=videosListos[a.clave];
    const x=el("button","","Cerrar"); x.type="button"; const esc=e=>{ if(e.key==="Escape") cierra(); };
    const cierra=()=>{ v.pause(); v.removeAttribute("src"); v.load(); c.remove(); document.removeEventListener("keydown",esc); };
    x.addEventListener("click",cierra); document.addEventListener("keydown",esc); c.append(v,x); document.body.append(c); x.focus();
    const p=v.play(); if(p) p.catch(()=>{});
  }

  // Avisos al celular. En iPhone solo funcionan si la app está en la pantalla de inicio.
  const puedeAvisar=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
  const esIphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const enInicio=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
  const guardado=()=>{ try{ return JSON.parse(localStorage.getItem(CLAVE_AV))||{}; }catch(_){ return {}; } };
  const modoAv=()=>{ const g=guardado(), u=firebase.auth().currentUser; return puedeAvisar()&&Notification.permission==="granted"&&u&&g.uid===u.uid&&g.modo?g.modo:"apagados"; };
  const sw=()=>regSW||(regSW=navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).catch(e=>{ regSW=null; throw e; }));
  // El cuadro de avisos se cierra solo despues de elegir, o al tocar fuera.
  // Ligas importantes de ESMA (Edgar, Hub #2455). Solo ligas publicas.
  const LIGAS=[
    ["Página nueva",[["Inicio","https://esma-web-next.vercel.app"],["Letreros","https://esma-web-next.vercel.app/letreros"],["Simulador de neón","https://esma-web-next.vercel.app/simulador-neon"],["Termos","https://esma-web-next.vercel.app/termos"],["Corte láser","https://esma-web-next.vercel.app/corte-laser"],["Regalos y fiestas","https://esma-web-next.vercel.app/regalos"],["Trabajos","https://esma-web-next.vercel.app/trabajos"]]],
    ["Catálogos para mandar",[["Catálogo general 2026","https://drive.google.com/file/d/1bhdq36C7msXg9-HUNoGPWW5npNsik36Z/view"],["Catálogo de termos 2027","https://esma-web-next.vercel.app/catalogos/termos-2027-v3.pdf"],["Modelos en MDF","https://esma-web-next.vercel.app/regalos"]]],
    ["Redes",[["Instagram","https://www.instagram.com/esma_industrial/"],["Facebook","https://www.facebook.com/share/19DCwQRxJ1/"],["TikTok","https://www.tiktok.com/@esma_industrial"]]],
    ["WhatsApp para clientes",[["449 289 4246","https://wa.me/5214492894246"],["495 111 7411","https://wa.me/5214951117411"]]],
    ["Trabajo",[["Aplicación de ESMA","https://eamm070594-cpu.github.io/Esma/"],["Página anterior","https://www.esma-industrial.com"]]],
    ["Herramientas",[["Facturar en el SAT","https://portal.facturaelectronica.sat.gob.mx/"],["Publicaciones (Meta Business)","https://business.facebook.com/"],["Google Flow","https://flow.google.com/"]]]
  ];
  // Cuentas de pago: NO van en este archivo (es publico). Llegan de la base privada, solo a quien entra al chat.
  let pagos=[];
  function panelPagos(a){
    a.append(el("b","","Cuentas de pago")); if(!pagos.length){ const d=el("div",""); d.append(el("span","","Todavía no se agregan")); d.style.minHeight="44px"; a.append(d); return; }
    const copia=(t,b)=>b.addEventListener("click",async()=>{ const o=b.dataset.t; try{ await navigator.clipboard.writeText(t); b.textContent="Copiado"; }catch(_){ b.textContent="No se pudo"; } setTimeout(()=>b.textContent=o,1800); });
    const boton=(t,x)=>{ const b=el("button","",t); b.type="button"; b.dataset.t=t; copia(x,b); return b; };
    for(const [n,v] of pagos){ const d=el("div",""), x=el("span",""); x.style.cssText="flex:1;min-width:0;padding:7px 0;overflow-wrap:anywhere;font-weight:600"; const s=el("small","",n); s.style.cssText="display:block;font-weight:400;opacity:.75"; x.append(s,document.createTextNode(v)); d.append(x,boton("Copiar",v)); a.append(d); }
    const d=el("div",""); d.style.padding="8px 0"; d.append(boton("Copiar todos los datos",pagos.map(p=>p.join(": ")).join("\n"))); a.append(d);
  }
  function panelLigas(){
    const a=$c("chatLigas"); a.replaceChildren(); panelPagos(a);
    for(const [t,l] of LIGAS){ a.append(el("b","",t)); for(const [n,u] of l){ const d=el("div",""), x=el("a","",n), b=el("button","","Copiar"); x.href=u; x.target="_blank"; x.rel="noopener"; b.type="button"; b.setAttribute("aria-label","Copiar la liga: "+n); b.addEventListener("click",async()=>{ try{ await navigator.clipboard.writeText(u); b.textContent="Copiada"; }catch(_){ b.textContent="No se pudo"; } setTimeout(()=>b.textContent="Copiar",1800); }); d.append(x,b); a.append(d); } }
  }
  const cerrarLigas=()=>{ const a=$c("chatLigas"), b=$c("chatLiga"); if(a) a.style.display="none"; if(b) b.setAttribute("aria-expanded",false); };
  document.addEventListener("pointerdown",e=>{ if(!e.target.closest||!e.target.closest("#chatLigas,#chatLiga")) cerrarLigas(); });
  // Uso de tokens: lo mide cada agente y lo manda la compu; aqui no se inventa nada.
  let tokens={};
  function panelTokens(){
    const a=$c("chatTokens"); if(!a||a.style.display!=="block") return; a.replaceChildren();
    for(const [id,n] of [["claude","Luck"],["grok_bot","Layla"]]){
      const t=tokens[id]; a.append(el("b","",n)); if(!t||!Array.isArray(t.limites)){ a.append(el("small","","Sin dato todavía")); continue; }
      const cu=f=>new Date(f).toLocaleString("es-MX",{weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
      for(const l of t.limites){
        if(l.renueva&&new Date(l.renueva)<Date.now()){ a.append(el("div","",l.nombre+": ya se renovó, falta medir")); continue; }
        const u=Math.max(0,Math.min(100,Number(l.usado)||0)), b=el("div","barra"), i=el("i",u>=85?"lleno":u>=60?"medio":""); i.style.width=u+"%"; b.append(i);
        a.append(el("div","",l.nombre+": "+u+" % usado"),b); if(l.renueva) a.append(el("small","","Se renueva: "+cu(l.renueva)));
      }
      a.append(el("small","","Medido: "+cu(t.at)));
    }
  }
  const cerrarTokens=()=>{ const a=$c("chatTokens"), b=$c("chatUso"); if(a) a.style.display="none"; if(b) b.setAttribute("aria-expanded",false); };
  document.addEventListener("pointerdown",e=>{ if(!e.target.closest||!e.target.closest("#chatTokens,#chatUso")) cerrarTokens(); });
  let tPanel=0; const cerrarPanel=()=>{ clearTimeout(tPanel); const a=$c("chatAvisos"), b=$c("chatCampana"); if(a) a.style.display="none"; if(b) b.setAttribute("aria-expanded",false); };
  document.addEventListener("pointerdown",e=>{ if(!e.target.closest||!e.target.closest("#chatAvisos,#chatCampana")) cerrarPanel(); });
  function campana(){ const b=$c("chatCampana"); if(!b) return; const on=modoAv()!=="apagados"; b.textContent=on?"🔔 Avisos":"🔔 Activar avisos"; b.classList.toggle("falta",!on); }
  function panelAvisos(msg){
    const a=$c("chatAvisos"); a.replaceChildren(); const p=t=>a.append(el("p","",t));
    if(esIphone&&!enInicio()){ p("Para que tu iPhone te avise, primero pon ESMA en tu pantalla de inicio:"); p("1. Abre esta página en Safari y toca Compartir. 2. Elige “Agregar a inicio”. 3. Abre ESMA desde ese icono, entra con tu cuenta y vuelve a tocar “Activar avisos”."); return; }
    if(!puedeAvisar()){ p("Este navegador no puede recibir avisos. Actualiza tu celular o abre ESMA en Safari (iPhone) o Chrome (Android)."); return; }
    if(Notification.permission==="denied"){ p("Los avisos están bloqueados. Actívalos en Ajustes → Notificaciones → ESMA y vuelve aquí."); return; }
    p(msg||"¿Cuándo quieres que te avise?"); const f=el("div"), m=modoAv();
    [["todos","Todos los mensajes"],["mencion","Solo si me mencionan"],["apagados","Apagados"]].forEach(([k,t])=>{ const b=el("button",m===k?"on":"",t); b.type="button"; b.setAttribute("aria-pressed",m===k); b.addEventListener("click",()=>ponerAvisos(k)); f.append(b); }); a.append(f);
  }
  const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
  const anotarAv=(sub,modo)=>firestore.collection("hubChatEntrada").add({uid:firebase.auth().currentUser.uid,texto:CTL+JSON.stringify({sub:sub.toJSON(),modo}),creado:firebase.firestore.FieldValue.serverTimestamp()});
  async function ponerAvisos(modo){
    document.querySelectorAll("#chatAvisos button").forEach(b=>b.disabled=true);
    try{
      // El permiso se pide directo en el toque: iPhone lo exige.
      if(modo!=="apagados"&&Notification.permission!=="granted"&&await Notification.requestPermission()!=="granted"){ panelAvisos("No diste permiso. Toca una opción y elige “Permitir”."); return; }
      const reg=await sw(); let s=await reg.pushManager.getSubscription();
      if(modo==="apagados"){ if(s){ await anotarAv(s,modo); await s.unsubscribe(); } localStorage.removeItem(CLAVE_AV); campana(); panelAvisos("Avisos apagados en este aparato."); tPanel=setTimeout(cerrarPanel,2500); return; }
      if(!s) s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(LLAVE)});
      await anotarAv(s,modo);
      localStorage.setItem(CLAVE_AV,JSON.stringify({uid:firebase.auth().currentUser.uid,modo,fin:s.endpoint}));
      campana(); panelAvisos(vivo()?"Listo. En unos segundos te llega un aviso de prueba.":"Guardado. Empieza cuando la compu esté prendida."); tPanel=setTimeout(cerrarPanel,2500);
    }catch(e){ console.error("avisos:",e&&(e.code||e.name||e.message)); panelAvisos("No se pudieron activar. Revisa tu internet y vuelve a intentar."); }
  }
  // Si el celular cambió su dirección de avisos, se registra otra vez sin molestar.
  async function revisarAvisos(){
    const m=modoAv(); if(m==="apagados") return;
    try{ const reg=await sw(); let s=await reg.pushManager.getSubscription(); if(!s) s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(LLAVE)});
      if(s.endpoint!==guardado().fin){ await anotarAv(s,m); localStorage.setItem(CLAVE_AV,JSON.stringify({uid:firebase.auth().currentUser.uid,modo:m,fin:s.endpoint})); } }catch(e){ console.error("avisos:",e&&e.name); }
  }

  // Foto en grande: un toque acerca, otro aleja; con zoom se arrastra con el dedo.
  function verFoto(src){
    if($c("chatGrande")) return;
    const c=el("div"), z=el("div"), i=el("img"), x=el("button","","Cerrar"); c.id="chatGrande"; c.setAttribute("role","dialog"); c.setAttribute("aria-modal","true"); c.setAttribute("aria-label","Foto"); x.type="button"; i.alt="Foto en grande"; i.src=src;
    const esc=e=>{ if(e.key==="Escape") cierra(); }, cierra=()=>{ document.removeEventListener("keydown",esc); c.remove(); };
    i.addEventListener("click",e=>{ const b=i.getBoundingClientRect(), fx=(e.clientX-b.left)/b.width, fy=(e.clientY-b.top)/b.height, on=c.classList.toggle("zoom"); i.style.width=on?Math.max(b.width*2.5,innerWidth*2)+"px":""; if(on){ const n=i.getBoundingClientRect(); z.scrollLeft=fx*n.width-innerWidth/2; z.scrollTop=fy*n.height-innerHeight/2; } });
    z.addEventListener("click",e=>{ if(e.target===z) cierra(); }); x.addEventListener("click",cierra); document.addEventListener("keydown",esc); z.append(i); c.append(z,x); document.body.append(c); x.focus();
  }

  // Texto con las ligas http(s) tocables. Nunca se usa HTML del mensaje.
  function conLigas(t){
    const p=el("p"), re=/https?:\/\/[^\s<>"]+/gi; let i=0, m;
    while((m=re.exec(t))){
      const u=m[0].replace(/[.,;:!?)\]}»'*]+$/,""); let ok; try{ ok=new URL(u); }catch(_){ continue; }
      p.append(t.slice(i,m.index)); const a=el("a","cl",u); a.href=ok.href; a.target="_blank"; a.rel="noopener noreferrer"; p.append(a); i=m.index+u.length;
    }
    p.append(t.slice(i)); return p;
  }
  function burbuja(m,espera){
    const mio=espera||(!!yo&&m.autor===yo), d=el("div","cm"+(mio?" mio":"")+(espera?" espera":""));
    const n=el("b","",espera?"Tú":(m.nombre||m.autor||"")); n.style.color=COLORES[m.autor]||"var(--text)"; d.append(n);
    d.append(el("time","",espera?"":hora(fecha(m.at))));
    const re=espera&&RE.exec(m.texto||""), rn=re?Number(re[1]):m.responde; if(Number.isInteger(rn)) d.append(caja(rn));
    const tx=re?m.texto.slice(re[0].length):m.texto; if(tx) d.append(conLigas(tx)); if(!espera) d.dataset.num=m.num;
    (espera?[m.foto]:(m.fotos||[])).filter(fotoSegura).forEach(s=>{ const i=el("img"); i.alt="Foto"; i.onload=()=>{ const l=$c("chatLista"); if(pegado&&l) l.scrollTop=l.scrollHeight; }; i.src=s; const b=el("button","cF"); b.type="button"; b.setAttribute("aria-label","Ver foto en grande"); b.addEventListener("click",()=>verFoto(s)); b.append(i); d.append(b); });
    (m.pdfs||[]).map(botonPdf).filter(Boolean).forEach(b=>d.append(b));
    (m.videos||[]).map(botonVideo).filter(Boolean).forEach(b=>d.append(b));
    (m.archivos||[]).forEach(a=>d.append(el("small","","📎 "+a+" · está en la compu")));
    if(!espera){ const b=el("button","cr","↩ Responder"); b.type="button"; b.addEventListener("click",()=>citar(m.num)); d.append(b); }
    if(mio&&!espera){ const v=lineaVisto(m); if(v) d.append(v); }
    const quien=espera?yo:m.autor, f=perfiles[quien]; let c;
    if(fotoSegura(f)){ c=el("img","cp"); c.alt=""; c.src=f; }
    else { c=el("span","cp",(espera?"Tú":(m.nombre||"?")).charAt(0).toUpperCase()); c.style.background=COLORES[quien]||"#64748b"; }
    if(espera) d.append(el("small","",vivo()?"Enviando…":"Guardado. Llega cuando la compu esté prendida."));
    const fila=el("div","cf"+(mio?" mio":"")); fila.append(c,d); return fila;
  }
  // Visto por: quien ya vio cada mensaje (lo manda la compu) y hasta donde vio esta persona.
  const VIS="[[visto]]", NOMBRES={edgar:"Edgar",ana_paula:"Ana Paula",pipilin:"Pipilín",grok_bot:"Layla",claude:"Luck"};
  const esControl=d=>{ const t=String(d.texto||""); return t.startsWith(CTL)||t.startsWith(VIS); };
  // Responder a un mensaje: viaja como [[re:numero]] y la compu lo convierte en respuesta.
  let citado=null; const RE=/^\[\[re:(\d{1,8})\]\]/;
  function caja(num){ const o=mensajes.find(x=>x.num===num), c=el("button","cq"); c.type="button"; c.append(el("b","",o?(o.nombre||o.autor):"Mensaje #"+num),el("span","",o?(String(o.texto||"").replace(/\s+/g," ").slice(0,90)||"Foto o archivo"):"Mensaje anterior")); c.addEventListener("click",()=>{ const d=document.querySelector(`#chatLista [data-num="${num}"]`); if(d){ pegado=false; d.scrollIntoView({block:"center"}); } }); return c; }
  function citar(num){ citado=num||null; const c=$c("chatCita"); c.replaceChildren(); c.style.display=citado?"flex":"none"; if(!citado) return; const x=el("button","btn small","Quitar"); x.type="button"; x.addEventListener("click",()=>citar()); c.append(caja(citado),x); $c("chatTxt").focus(); }
  let vistos={}, vistoMandado=0, tVisto=0; const abiertosVisto=new Set();
  function lineaVisto(m){
    const q=vistos[m.num]; if(!q) return null;
    const si=Object.keys(NOMBRES).filter(k=>k!==m.autor&&k in q);
    const debe=["edgar","ana_paula"].concat(/@(layla|grok_?bot)(?!\w)/i.test(m.texto||"")?["grok_bot"]:[],/@(luck|jarvis|claude|cloud)(?!\w)/i.test(m.texto||"")?["claude"]:[]);
    const no=debe.filter(k=>k!==m.autor&&!(k in q)), ab=abiertosVisto.has(m.num), b=el("button","cv"); b.type="button"; b.setAttribute("aria-expanded",ab);
    const f=k=>NOMBRES[k]+(q[k]?" "+new Date(q[k]).toLocaleTimeString("es-MX",{hour:"numeric",minute:"2-digit"}):"");
    if(ab){ b.append(el("span","","Visto por"),...si.map(k=>el("span","","✓✓ "+f(k))),...no.map(k=>el("span","","Falta: "+NOMBRES[k]))); if(!si.length) b.append(el("span","","Nadie todavía")); }
    else b.textContent=si.length?"✓✓ Visto por "+si.map(f).join(", "):"✓ Enviado";
    b.addEventListener("click",()=>{ ab?abiertosVisto.delete(m.num):abiertosVisto.add(m.num); pintar(); }); return b;
  }
  function marcarVisto(){
    clearTimeout(tVisto); tVisto=setTimeout(async()=>{
      const p=$c("chatLista"), u=firebase.auth().currentUser, n=mensajes.length?mensajes[mensajes.length-1].num:0;
      if(!p||!p.offsetParent||!u||!yo||document.hidden||!pegado||n<=vistoMandado) return;
      const antes=vistoMandado; vistoMandado=n;
      if((vistos[n]||{})[yo]!==undefined) return;
      try{ await firestore.collection("hubChatEntrada").add({uid:u.uid,texto:VIS+n,creado:firebase.firestore.FieldValue.serverTimestamp()}); }catch(_){ vistoMandado=antes; }
    },1200);
  }
  // Si ya hay una version mas nueva publicada, ofrece actualizar con un toque.
  async function revisarVersion(){
    try{ const r=await fetch("chat-version.json?t="+Date.now(),{cache:"no-store"}); if(!r.ok||(await r.json()).v<=VERSION||$c("chatNueva")||!$c("chatCab")) return;
      const b=el("button","","Hay una versión nueva. Toca para actualizar"); b.id="chatNueva"; b.type="button"; b.addEventListener("click",()=>location.replace(location.pathname+"?a="+Date.now()+"#chat")); $c("chatCab").after(b); }catch(_){}
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ marcarVisto(); if(bajas.length) revisarVersion(); } });
  const vivo=()=>Date.now()-ultimoLatido<180000;
  function pintar(){
    const l=$c("chatLista"); if(!l) return;
    const antes=l.scrollTop;
    l.replaceChildren(...mensajes.map(m=>burbuja(m,false)),...enviando.map(m=>burbuja(m,true)));
    if(!mensajes.length&&!enviando.length) l.append(el("p","","Todavía no hay mensajes."));
    l.scrollTop=pegado?l.scrollHeight:antes; marcarVisto();
    const e=$c("chatEstado"); e.textContent=vivo()?"En línea":"La compu está apagada"; e.className=vivo()?"ok":"mal";
  }
  function sinPermiso(e){
    console.error("chat:",e&&e.code); const s=$c("chatEstado"); s.textContent="Sin acceso"; s.className="mal";
    aviso("Tu cuenta todavía no tiene permiso para el chat. Pídeselo a Edgar."); $c("chatEnviar").disabled=true;
  }
  async function conectar(){
    if(bajas.length) return;
    const u=firebase.auth().currentUser; if(!u) return;
    yo=GENTE[u.uid]||""; if(!yo) return sinPermiso({code:"sin-acceso"}); // el permiso real lo dan las reglas de Firestore
    document.querySelectorAll("#chatPara [data-a]").forEach(b=>{ b.hidden=b.dataset.a==="@"+yo; }); // a uno mismo no
    bajas.push(firestore.collection("hubChat").orderBy("num","desc").limit(80).onSnapshot(s=>{ mensajes=s.docs.map(d=>d.data()).filter(d=>!esControl(d)).reverse(); pintar(); },sinPermiso));
    bajas.push(firestore.collection("hubChatEntrada").where("uid","==",u.uid).onSnapshot(s=>{ enviando=s.docs.map(d=>d.data({serverTimestamps:"estimate"})).filter(d=>!esControl(d)).sort((a,b)=>(fecha(a.creado)||0)-(fecha(b.creado)||0)); pintar(); },sinPermiso));
    bajas.push(firestore.collection("hubChatEstado").doc("puente").onSnapshot(d=>{ const f=fecha((d.data()||{}).at); ultimoLatido=f?f.getTime():0; pintar(); },()=>{}));
    bajas.push(firestore.collection("hubChatEstado").doc("fotos").onSnapshot(d=>{ perfiles=d.data()||{}; pintar(); },()=>{}));
    bajas.push(firestore.collection("hubChatEstado").doc("pagos").onSnapshot(d=>{ try{ pagos=JSON.parse((d.data()||{}).j||"[]"); }catch(_){ pagos=[]; } const a=$c("chatLigas"); if(a&&a.style.display==="block") panelLigas(); },()=>{}));
    bajas.push(firestore.collection("hubChatEstado").doc("tokens").onSnapshot(d=>{ try{ tokens=JSON.parse((d.data()||{}).j||"{}"); }catch(_){ tokens={}; } panelTokens(); },()=>{}));
    bajas.push(firestore.collection("hubChatEstado").doc("vistos").onSnapshot(d=>{ try{ vistos=JSON.parse((d.data()||{}).j||"{}"); }catch(_){ vistos={}; } pintar(); },()=>{}));
    reloj=setInterval(pintar,60000); campana(); revisarVersion(); revisarAvisos();
  }
  function desconectar(){ callar(); bajas.forEach(f=>f()); bajas=[]; clearInterval(reloj); }

  function boton(){
    if(montado) return; montado=true;
    const ref=$c("snav-dashboard");
    if(ref){ const b=el("button","s-tile-full"); b.id="snav-chat"; b.innerHTML='<i class="ti ti-message-circle s-ico"></i>Chat'; b.onclick=()=>abrirChat(); ref.after(b); }
  }
  window.abrirChat=function(){ estilos(); pagina(); showPage("chat"); if(typeof sTileFullActive==="function") sTileFullActive("snav-chat"); conectar(); pintar(); };
  // Al salir del chat se dejan de leer mensajes (ahorra lecturas de Firebase).
  const original=window.showPage;
  window.showPage=function(n){ const r=original.apply(this,arguments); if(n!=="chat") desconectar(); return r; };
  if("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message",e=>{ if(e.data==="abrir-chat"&&firebase.auth().currentUser) abrirChat(); });
  boton();
  if(/[#?&]chat\b/.test(location.hash+location.search)){ const t=setInterval(()=>{ const a=$c("app"); if(a&&a.style.display!=="none"&&firebase.apps.length&&firebase.auth().currentUser){ clearInterval(t); abrirChat(); } },300); }
})();
