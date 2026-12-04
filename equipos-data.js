// ===== Catálogo de equipos (editar aquí) =====
// Precios y rangos de m² son de ejemplo. foto: imagen del equipo; logo: logo de la marca.
window.PC_EQ=(function(){
  const MARCAS=[
    {n:'Samsung',foto:'equipos/samsung.webp',logo:'equipos/logo-samsung.png',linea:'Inverter frío/calor',f:1.08},
    {n:'LG',foto:'equipos/lg.webp',logo:'equipos/logo-lg.png',linea:'Dual Inverter frío/calor',f:1.06},
    {n:'Midea',foto:'equipos/midea.webp',logo:'equipos/logo-midea.svg',linea:'Inverter frío/calor',f:.9}
  ];
  const CAPS=[{b:9000,m:'hasta 15 m²',p:349990},{b:12000,m:'15 a 22 m²',p:419990},{b:18000,m:'22 a 32 m²',p:589990},{b:24000,m:'32 a 45 m²',p:749990}];
  const EQUIPOS=MARCAS.flatMap(m=>CAPS.map(c=>({marca:m.n,linea:m.linea,foto:m.foto,btu:c.b,m2:c.m,precio:Math.round(c.p*m.f/1000)*1000-10})));
  const INS={9000:'149990',12000:'149990',18000:'179990',24000:'219990'}; // tipo de instalación en el formulario
  const miles=n=>n.toLocaleString('es-CL');
  const rec=m=>m<=15?9000:m<=22?12000:m<=32?18000:24000;
  return{MARCAS,CAPS,EQUIPOS,INS,miles,rec};
})();
