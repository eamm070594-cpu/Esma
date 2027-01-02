// Avisos del chat de ESMA. No guarda páginas ni datos: solo muestra el aviso y abre el chat.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",e=>{
  let d={}; try{ d=e.data.json(); }catch(_){}
  e.waitUntil(self.registration.showNotification(String(d.t||"ESMA · Chat"),{body:String(d.b||"Mensaje nuevo"),icon:"icono-192.png",badge:"icono-192.png",vibrate:[200,100,200],tag:d.num?"chat-"+d.num:"chat",lang:"es"}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async l=>{
    const c=l.find(x=>!/finanzas\.html/.test(x.url));
    if(c){ c.postMessage("abrir-chat"); return c.focus(); }
    return self.clients.openWindow("./#chat");
  }));
});
