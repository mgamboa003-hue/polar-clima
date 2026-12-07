// ===== CONFIGURACIÓN DEL NEGOCIO (editar aquí; la usan todas las páginas) =====
window.CFG={
  marca:'Climatec',
  lema:'Climatización & Confort',
  whatsapp:'56900000000',            // número de ejemplo, sin "+" ni espacios
  phoneTxt:'+56 9 0000 0000',
  email:'contacto@climatec.cl',
  horario:'Lun a sáb, 9:00 – 18:00',
  slots:['09:00','11:00','14:00','16:30'],
  daysAhead:14,                       // días mostrados (domingos excluidos)
  comunas:['Quilicura','Huechuraba','Conchalí','Recoleta','Independencia','Renca','Santiago','Providencia','Ñuñoa','Las Condes','Vitacura','Lo Barnechea','Maipú','Pudahuel','Cerrillos','Estación Central','La Florida','Puente Alto','Peñalolén','La Reina'],
  // Mantención: comunas más lejanas (bencina y TAG). Ahí la mantención de split hasta 12.000 BTU cuesta mantLejos por equipo
  // y los equipos más grandes suben en la misma diferencia.
  comunasLejanas:['Puente Alto','Vitacura','Lo Barnechea','Las Condes','La Reina','Peñalolén','La Florida','Maipú','Cerrillos'],
  mantLejos:40000,
  // Cuando exista el servidor de reservas (panel + aviso automático a WhatsApp), su URL va aquí:
  api:'https://script.google.com/macros/s/AKfycbxN0-GXZfd1PCnHcq1fcketzNOMbLmep_5gyl2RNrcHU-9ZvENqOSWZUoopRuggwGeZ/exec'
};

// Registro de visitas (solo funciona cuando CFG.api tiene la URL del servidor)
(function(){
  if(!window.CFG.api)return;
  try{
    if(sessionStorage.getItem('pc_v_'+location.pathname))return;sessionStorage.setItem('pc_v_'+location.pathname,'1');
    const q=new URLSearchParams({action:'visit',page:location.pathname.split('/').pop()||'index.html',ref:document.referrer?new URL(document.referrer).hostname:'',mob:matchMedia('(max-width:760px)').matches?'1':'0'});
    fetch(window.CFG.api+'?'+q,{mode:'no-cors',keepalive:true}).catch(()=>{});
  }catch(e){}
})();
