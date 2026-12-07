// ===== Catálogo de equipos y precios (editar aquí) =====
// precio = valor del equipo (precio final informado por el negocio). La instalación se cobra aparte según capacidad.
window.PC_EQ=(function(){
  const MARCAS=[
    {n:'Midea',foto:'equipos/midea.webp',logo:'equipos/logo-midea.svg'},
    {n:'Samsung',foto:'equipos/samsung.webp',logo:'equipos/logo-samsung.png'},
    {n:'Hisense',foto:'equipos/hisense.webp',logo:'equipos/logo-hisense.png'},
    {n:'Artik',foto:'equipos/artik.webp',logo:'equipos/logo-artik.png'}
  ];
  // tipo: 'split' | 'portatil'
  const EQUIPOS=[
    {marca:'Midea',modelo:'Ecomaster',btu:9000,precio:295108},
    {marca:'Midea',modelo:'Ecomaster',btu:12000,precio:333188},
    {marca:'Midea',modelo:'Ecomaster',btu:18000,precio:447428},
    {marca:'Midea',modelo:'Ecomaster',btu:24000,precio:558110},
    {marca:'Midea',modelo:'Airvolution',btu:9000,precio:284398},
    {marca:'Midea',modelo:'Airvolution',btu:12000,precio:310578},
    {marca:'Midea',modelo:'Airvolution',btu:18000,precio:437908},
    {marca:'Midea',modelo:'Portátil',btu:9000,precio:230000,tipo:'portatil'},
    {marca:'Hisense',modelo:'Hi Vida',btu:9000,precio:277258},
    {marca:'Hisense',modelo:'Hi Vida',btu:12000,precio:303438},
    {marca:'Hisense',modelo:'Hi Vida',btu:18000,precio:423628},
    {marca:'Hisense',modelo:'Hi Vida',btu:22000,precio:529538},
    {marca:'Artik',modelo:'Split',btu:9000,precio:273688},
    {marca:'Artik',modelo:'Split',btu:12000,precio:285588},
    {marca:'Artik',modelo:'Split',btu:18000,precio:404588},
    {marca:'Artik',modelo:'Split',btu:24000,precio:499788},
    {marca:'Artik',modelo:'Split',btu:36000,precio:872988},
    {marca:'Samsung',modelo:'Entry',btu:9000,precio:309388},
    {marca:'Samsung',modelo:'Entry',btu:12000,precio:311768},
    {marca:'Samsung',modelo:'Entry',btu:18000,precio:428388},
    {marca:'Samsung',modelo:'WindFree',btu:9000,precio:490280},
    {marca:'Samsung',modelo:'WindFree',btu:12000,precio:498610},
    {marca:'Samsung',modelo:'WindFree',btu:18000,precio:600950},
    {marca:'Samsung',modelo:'WindFree',btu:24000,precio:730184}
  ].map(e=>Object.assign({tipo:'split'},e,{foto:(MARCAS.find(m=>m.n===e.marca)||{}).foto||''}));

  // Instalación estándar según capacidad (valor del select en reservar.html). 0 = a cotizar.
  const INS={9000:'150000',12000:'150000',18000:'150000',22000:'150000',24000:'150000',36000:'0'};
  const M2={9000:'hasta 15 m²',12000:'15 a 22 m²',18000:'22 a 32 m²',22000:'30 a 40 m²',24000:'32 a 45 m²',36000:'45 a 70 m²'};
  const CAPS=[...new Set(EQUIPOS.map(e=>e.btu))].sort((a,b)=>a-b);
  const miles=n=>n.toLocaleString('es-CL');
  const rec=m=>m<=15?9000:m<=22?12000:m<=32?18000:m<=45?24000:36000;
  return{MARCAS,EQUIPOS,INS,M2,CAPS,miles,rec};
})();
