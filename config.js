// ===== CONFIGURACIÓN DEL NEGOCIO (editar aquí; la usan todas las páginas) =====
window.CFG={
  marca:'Climatec',
  lema:'Climatización & Confort',
  whatsapp:'56957123501',
  phoneTxt:'+56 9 5712 3501',
  email:'',                           // correo de contacto visible en la web (vacío = no se muestra),
  horario:'Lunes a sábado, 08:00 – 18:00',
  slots:['08:00','10:00','12:00','14:00','16:00'],
  daysAhead:14,                       // días mostrados (domingos excluidos)
  get comunas(){return [...this.comunasCercanas,...this.comunasLejanas].sort((a,b)=>a.localeCompare(b,'es'))},
  razon:'Climatec SpA',rut:'77.900.686-7',
  instagram:'https://www.instagram.com/climatec.cl_/',
  garantia:'6 meses por instalación y 1 año de garantía de marca',
  // Mantención por equipo según zona (referencia: 20 km desde Maipú)
  comunasCercanas:['Maipú','Cerrillos','Padre Hurtado','Pudahuel','Estación Central','Lo Prado','Cerro Navia','Lo Espejo','Pedro Aguirre Cerda','San Bernardo'],
  comunasLejanas:['Providencia','Las Condes','Vitacura','Lo Barnechea','La Reina','Ñuñoa','Peñalolén','Macul','La Florida','Puente Alto','Huechuraba','Quilicura','Conchalí','Recoleta','Independencia','Renca','El Bosque','La Cisterna','San Miguel','San Ramón','La Pintana','La Granja','San Joaquín','Talagante','Isla de Maipo','Calera de Tango','Buin'],
  mantCerca:35000,
  mantLejos:40000,
  instalacion:150000,                 // split hasta 24.000 BTU; 36.000 BTU a cotizar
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
