/* Chat del equipo dentro de la app de ESMA.
   Lee hubChat (lo escribe solo el puente de la compu) y deja los mensajes nuevos en hubChatEntrada. */
(function(){
  "use strict";
  const COLORES={edgar:"#111827",ana_paula:"#db2777",grok_bot:"#7c3aed",claude:"#c2410c",gemini:"#1d4ed8",steve:"#047857",codex:"#be185d"};
  const GENTE={"4xBCCFal1iRdW9zTGoShgq8tlp53":"edgar","Ngs2VAvyH9MHFvQMM3EJAEfJmPa2":"ana_paula"};
  const MAX_TEXTO=4000, MAX_FOTO=650000;
  let bajas=[], mensajes=[], enviando=[], foto="", yo="", montado=false, ultimoLatido=0, reloj=null, pegado=true, perfiles={}, rec=null; const pdfs={};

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
    .cm.espera{opacity:.65;}
    #chatPie{border-top:1px solid var(--border);padding:8px 12px calc(10px + env(safe-area-inset-bottom));background:var(--bg);}
    #chatPara{display:flex;gap:8px;margin-bottom:8px;}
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
    p.innerHTML=`<div id="chatCaja"><div id="chatCab"><h1>Chat</h1><span id="chatEstado">Conectando…</span></div>
      <div id="chatLista" aria-live="polite"></div>
      <div id="chatPie"><div id="chatAviso" role="alert"></div>
        <div id="chatPrev"><img alt="Foto por enviar"><span>Foto lista</span><button type="button" class="btn small" id="chatQuita">Quitar</button></div>
        <div id="chatPara" aria-label="Para quién"><button type="button" data-a="@luck">Luck</button><button type="button" data-a="@layla">Layla</button></div>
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
    if(texto.length>MAX_TEXTO){ aviso("El mensaje es muy largo. Mándalo en dos partes."); return; }
    const doc={uid:u.uid,texto,creado:firebase.firestore.FieldValue.serverTimestamp()}; if(foto) doc.foto=foto;
    const b=$c("chatEnviar"); b.disabled=true; aviso(""); pegado=true;
    try{ await firestore.collection("hubChatEntrada").add(doc); t.value=""; t.style.height="auto"; quitarFoto(); }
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

  function burbuja(m,espera){
    const mio=espera||(!!yo&&m.autor===yo), d=el("div","cm"+(mio?" mio":"")+(espera?" espera":""));
    const n=el("b","",espera?"Tú":(m.nombre||m.autor||"")); n.style.color=COLORES[m.autor]||"var(--text)"; d.append(n);
    d.append(el("time","",espera?"":hora(fecha(m.at))));
    if(m.texto) d.append(el("p","",m.texto));
    (espera?[m.foto]:(m.fotos||[])).filter(fotoSegura).forEach(s=>{ const i=el("img"); i.alt="Foto"; i.onload=()=>{ const l=$c("chatLista"); if(pegado&&l) l.scrollTop=l.scrollHeight; }; i.src=s; d.append(i); });
    (m.pdfs||[]).map(botonPdf).filter(Boolean).forEach(b=>d.append(b));
    (m.archivos||[]).forEach(a=>d.append(el("small","","📎 "+a+" · está en la compu")));
    const quien=espera?yo:m.autor, f=perfiles[quien]; let c;
    if(fotoSegura(f)){ c=el("img","cp"); c.alt=""; c.src=f; }
    else { c=el("span","cp",(espera?"Tú":(m.nombre||"?")).charAt(0).toUpperCase()); c.style.background=COLORES[quien]||"#64748b"; }
    if(espera) d.append(el("small","",vivo()?"Enviando…":"Guardado. Llega cuando la compu esté prendida."));
    const fila=el("div","cf"+(mio?" mio":"")); fila.append(c,d); return fila;
  }
  const vivo=()=>Date.now()-ultimoLatido<180000;
  function pintar(){
    const l=$c("chatLista"); if(!l) return;
    const antes=l.scrollTop;
    l.replaceChildren(...mensajes.map(m=>burbuja(m,false)),...enviando.map(m=>burbuja(m,true)));
    if(!mensajes.length&&!enviando.length) l.append(el("p","","Todavía no hay mensajes."));
    l.scrollTop=pegado?l.scrollHeight:antes;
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
    bajas.push(firestore.collection("hubChat").orderBy("num","desc").limit(80).onSnapshot(s=>{ mensajes=s.docs.map(d=>d.data()).reverse(); pintar(); },sinPermiso));
    bajas.push(firestore.collection("hubChatEntrada").where("uid","==",u.uid).onSnapshot(s=>{ enviando=s.docs.map(d=>d.data({serverTimestamps:"estimate"})).sort((a,b)=>(fecha(a.creado)||0)-(fecha(b.creado)||0)); pintar(); },sinPermiso));
    bajas.push(firestore.collection("hubChatEstado").doc("puente").onSnapshot(d=>{ const f=fecha((d.data()||{}).at); ultimoLatido=f?f.getTime():0; pintar(); },()=>{}));
    bajas.push(firestore.collection("hubChatEstado").doc("fotos").onSnapshot(d=>{ perfiles=d.data()||{}; pintar(); },()=>{}));
    reloj=setInterval(pintar,60000);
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
  boton();
  if(/[#?&]chat\b/.test(location.hash+location.search)){ const t=setInterval(()=>{ const a=$c("app"); if(a&&a.style.display!=="none"&&firebase.apps.length&&firebase.auth().currentUser){ clearInterval(t); abrirChat(); } },300); }
})();
