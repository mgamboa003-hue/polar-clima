/**
 * Climatec — servidor de reservas y visitas (Google Apps Script + Google Sheets)
 *
 * Qué hace:
 *  - Guarda cada reserva en la hoja "Reservas" y bloquea esa hora para otros clientes.
 *  - Avisa al negocio automáticamente: por correo (siempre) y por WhatsApp vía CallMeBot (si está configurado).
 *  - Registra visitas en la hoja "Visitas".
 *  - Entrega los datos al panel (panel.html) solo con la clave del panel.
 *
 * Configuración: Proyecto → Configuración del proyecto → Propiedades de la secuencia de comandos
 *   PANEL_KEY        clave para entrar al panel (obligatoria)
 *   NOTIFY_EMAIL     correo que recibe los avisos (si falta, usa el dueño de la planilla)
 *   CALLMEBOT_PHONE  celular del dueño con código de país, ej: +56912345678 (opcional)
 *   CALLMEBOT_KEY    apikey que entrega CallMeBot (opcional)
 *
 * Al cliente (si dejó su correo): correo de "solicitud recibida", y al cambiar el estado en el panel,
 * correo de "reserva confirmada" o "reserva cancelada".
 */

const TZ = 'America/Santiago';
const H_RES = ['Registrada', 'Código', 'Fecha', 'Hora', 'Servicios', 'Total estimado', 'Nombre', 'Teléfono', 'Dirección', 'Comuna', 'Comentarios', 'Estado', 'Correo'];
const SITE = 'https://climatecspa.cl/'; // dirección pública de la web (para el logo de los correos)
const MARCA = 'Climatec';
const H_VIS = ['Fecha y hora', 'Página', 'Origen', 'Móvil'];
const ESTADOS = ['Nueva', 'Confirmada', 'Realizada', 'Cancelada'];

function props_() { return PropertiesService.getScriptProperties(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
  else if (sh.getLastColumn() < headers.length) { // agrega columnas nuevas a hojas creadas con una versión anterior
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  }
  return sh;
}
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); }
function cell_(v) { const s = clean_(v, 500); return /^[=+\-@]/.test(s) ? "'" + s : s; } // evita fórmulas inyectadas en la planilla
function okKey_(k) { const real = props_().getProperty('PANEL_KEY'); return !!real && k === real; }

// ---------- GET: visitas, horas ocupadas, datos del panel, cambio de estado ----------
function doGet(e) {
  const p = e.parameter || {};
  try {
    if (p.action === 'visit') {
      sheet_('Visitas', H_VIS).appendRow([new Date(), cell_(clean_(p.page, 60)), cell_(clean_(p.ref, 80)), p.mob === '1' ? 'Sí' : 'No']);
      return json_({ ok: true });
    }
    if (p.action === 'ocupadas') return json_(ocupadas_());
    if (p.action === 'panel') {
      if (!okKey_(p.key)) return json_({ ok: false, error: 'clave' });
      return json_(panel_());
    }
    if (p.action === 'estado') {
      if (!okKey_(p.key)) return json_({ ok: false, error: 'clave' });
      if (ESTADOS.indexOf(p.estado) < 0) return json_({ ok: false, error: 'estado' });
      const sh = sheet_('Reservas', H_RES), data = sh.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) if (data[i][1] === p.codigo) {
        const antes = data[i][11];
        sh.getRange(i + 1, 12).setValue(p.estado);
        let correo = false;
        if (p.estado !== antes && (p.estado === 'Confirmada' || p.estado === 'Cancelada')) correo = correoCliente_(p.estado, filaObj_(data[i]));
        return json_({ ok: true, correo });
      }
      return json_({ ok: false, error: 'no encontrada' });
    }
    return json_({ ok: true, servicio: 'Climatec' });
  } catch (err) { return json_({ ok: false, error: String(err) }); }
}

// ---------- POST: nueva reserva ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const r = JSON.parse(e.postData.contents);
    if (r.action !== 'reserva') return json_({ ok: false, error: 'acción' });
    const fecha = clean_(r.date, 10), hora = clean_(r.slot, 5);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) return json_({ ok: false, error: 'fecha' });
    if (!clean_(r.name) || clean_(r.phone).replace(/\D/g, '').length < 8) return json_({ ok: false, error: 'datos' });
    lock.waitLock(10000);
    if (ocupadas_().indexOf(fecha + ' ' + hora) >= 0) return json_({ ok: false, error: 'ocupada' });
    const servicios = (r.lines || []).slice(0, 5).map(l => clean_(l[0], 40) + ': ' + clean_(l[1], 80) + ' (' + clean_(l[2], 30) + ')').join(' | ');
    const total = '$' + Number(r.total || 0).toLocaleString('es-CL') + (r.quote ? ' + cotización' : '');
    const codigo = clean_(r.code, 12);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean_(r.email, 120)) ? clean_(r.email, 120) : '';
    sheet_('Reservas', H_RES).appendRow([new Date(), codigo, fecha, hora, cell_(servicios), total, cell_(r.name), cell_(r.phone), cell_(r.addr), cell_(r.comuna), cell_(r.notes), 'Nueva', email]);
    SpreadsheetApp.flush();
    lock.releaseLock();
    avisar_({ codigo, fecha, hora, servicios, total, nombre: clean_(r.name), telefono: clean_(r.phone), direccion: clean_(r.addr) + ', ' + clean_(r.comuna), notas: clean_(r.notes, 300), cuando: clean_(r.when, 40) + (email ? '' : ' (sin correo)') });
    if (email) correoCliente_('Recibida', { codigo, fecha, hora, servicios, total, nombre: clean_(r.name), direccion: clean_(r.addr) + ', ' + clean_(r.comuna), correo: email });
    return json_({ ok: true, codigo });
  } catch (err) {
    try { lock.releaseLock(); } catch (x) {}
    return json_({ ok: false, error: String(err) });
  }
}

// ---------- Avisos al negocio ----------
function avisar_(d) {
  const panel = SITE + 'panel.html#' + encodeURIComponent(d.codigo);
  const wa = 'https://wa.me/' + d.telefono.replace(/\D/g, '');
  const txt = '🔔 *Nueva reserva ' + d.codigo + '*\n' +
    '📅 ' + d.cuando + '\n' +
    '🛠 ' + d.servicios.split(' | ').join('\n🛠 ') + '\n' +
    '💲 ' + d.total + '\n' +
    '👤 ' + d.nombre + ' · ' + d.telefono + '\n' +
    '📍 ' + d.direccion + (d.notas ? '\n📝 ' + d.notas : '') + '\n' +
    '✅ Confirmar o cancelar: ' + panel + '\n' +
    '💬 Responder al cliente: ' + wa;
  const pr = props_();
  // WhatsApp (CallMeBot)
  const phone = pr.getProperty('CALLMEBOT_PHONE'), key = pr.getProperty('CALLMEBOT_KEY');
  if (phone && key) {
    try {
      UrlFetchApp.fetch('https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) + '&apikey=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(txt), { muteHttpExceptions: true });
    } catch (err) { console.warn('WhatsApp no enviado: ' + err); }
  }
  // Correo (siempre), con botones
  const filas = [['Fecha', d.cuando], ['Servicio', String(d.servicios).split(' | ').map(esc_).join('<br>')], ['Total estimado', esc_(d.total)], ['Cliente', esc_(d.nombre) + '<br>' + esc_(d.telefono)], ['Dirección', esc_(d.direccion)]]
    .concat(d.notas ? [['Comentarios', esc_(d.notas)]] : [])
    .map(f => '<tr><td style="padding:8px 0;color:#6b5e56;font-size:13px;width:120px;vertical-align:top">' + f[0] + '</td><td style="padding:8px 0;font-size:14px">' + (f[0] === 'Fecha' ? esc_(f[1]) : f[1]) + '</td></tr>').join('');
  const btn = (href, label, bg, fg) => '<a href="' + href + '" style="display:inline-block;margin:6px 8px 0 0;padding:12px 20px;border-radius:20px;background:' + bg + ';color:' + fg + ';font-size:14px;font-weight:600;text-decoration:none">' + label + '</a>';
  const html = '<div style="background:#fcf6ec;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#2e2521">' +
    '<div style="max-width:520px;margin:0 auto;background:#fffaf3;border:1px solid #e2d9cd;border-radius:10px;padding:24px">' +
    '<p style="font-size:13px;color:#6b5e56;margin:0">Nueva reserva · ' + esc_(d.codigo) + '</p>' +
    '<h1 style="font-size:22px;font-weight:600;margin:6px 0 14px">' + esc_(d.cuando) + '</h1>' +
    '<table style="width:100%;border-top:1px solid #e2d9cd;border-collapse:collapse">' + filas + '</table>' +
    '<div style="margin-top:18px">' + btn(panel, 'Confirmar o cancelar en el panel', '#2e2521', '#fcf6ec') + btn(wa, 'Responder por WhatsApp', '#25d366', '#08331a') + '</div>' +
    '</div></div>';
  try {
    const to = pr.getProperty('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
    MailApp.sendEmail({ to, subject: 'Nueva reserva ' + d.codigo + ' · ' + d.cuando, body: txt.replace(/\*/g, ''), htmlBody: html, name: MARCA });
  } catch (err) { console.warn('Correo no enviado: ' + err); }
}

// ---------- Correos al cliente ----------
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function fechaLarga_(f) { const p = String(f).split('-').map(Number); if (p.length < 3) return String(f); const d = new Date(p[0], p[1] - 1, p[2]); return DIAS[d.getDay()] + ' ' + p[2] + ' de ' + MESES[p[1] - 1]; }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function filaObj_(r) { return { codigo: r[1], fecha: fmtFecha_(r[2]), hora: fmtHora_(r[3]), servicios: r[4], total: r[5], nombre: r[6], telefono: r[7], direccion: r[8] + (r[9] ? ', ' + r[9] : ''), correo: r[12] || '' }; }

function correoCliente_(tipo, d) {
  if (!d.correo) return false;
  const nombre = String(d.nombre || '').split(' ')[0];
  const cuando = fechaLarga_(d.fecha) + ' a las ' + d.hora + ' hrs';
  const T = {
    Recibida: { asunto: 'Recibimos tu solicitud ' + d.codigo, titulo: 'Recibimos tu solicitud', texto: 'Hola ' + nombre + ', gracias por reservar con ' + MARCA + '. En breve uno de nuestros técnicos revisará tu solicitud y te enviaremos la confirmación.' },
    Confirmada: { asunto: 'Tu visita está confirmada · ' + cuando, titulo: 'Tu visita está confirmada', texto: 'Hola ' + nombre + ', confirmamos tu visita para el ' + cuando + '. Nuestro técnico llegará en ese bloque horario a la dirección indicada.' },
    Cancelada: { asunto: 'Tu reserva ' + d.codigo + ' fue cancelada', titulo: 'Reserva cancelada', texto: 'Hola ' + nombre + ', tu reserva para el ' + cuando + ' fue cancelada. Si quieres reagendar, responde este correo o reserva una nueva hora en nuestra web.' }
  }[tipo];
  const filas = [['Código', d.codigo], ['Fecha', cuando], ['Servicio', String(d.servicios || '').split(' | ').join('<br>')], ['Dirección', esc_(d.direccion)], ['Total estimado', esc_(d.total)]]
    .map(f => '<tr><td style="padding:8px 0;color:#6b5e56;font-size:13px;width:120px;vertical-align:top">' + f[0] + '</td><td style="padding:8px 0;font-size:14px">' + (f[0] === 'Servicio' ? f[1] : esc_(f[1])) + '</td></tr>').join('');
  const html = '<div style="background:#fcf6ec;padding:28px 12px;font-family:Arial,Helvetica,sans-serif;color:#2e2521">' +
    '<div style="max-width:520px;margin:0 auto;background:#fffaf3;border:1px solid #e2d9cd;border-radius:10px;padding:28px">' +
    '<img src="' + SITE + 'marca/isotipo.png" width="44" height="44" alt="' + MARCA + '" style="border-radius:50%">' +
    '<h1 style="font-size:24px;font-weight:600;margin:16px 0 8px">' + T.titulo + '</h1>' +
    '<p style="font-size:15px;line-height:1.5;margin:0 0 18px">' + esc_(T.texto) + '</p>' +
    '<table style="width:100%;border-top:1px solid #e2d9cd;border-collapse:collapse">' + filas + '</table>' +
    '<p style="font-size:13px;color:#6b5e56;margin:20px 0 0">Si tienes dudas, responde este correo.</p></div>' +
    '<p style="text-align:center;font-size:12px;color:#6b5e56;margin-top:14px">' + MARCA + ' · Climatización &amp; Confort</p></div>';
  const plano = T.texto + '\n\nCódigo: ' + d.codigo + '\nFecha: ' + cuando + '\nServicio: ' + String(d.servicios || '').split(' | ').join(', ') + '\nDirección: ' + d.direccion + '\nTotal estimado: ' + d.total;
  try {
    const opts = { to: d.correo, subject: T.asunto, body: plano, htmlBody: html, name: MARCA };
    const reply = props_().getProperty('NOTIFY_EMAIL'); if (reply) opts.replyTo = reply;
    MailApp.sendEmail(opts);
    return true;
  } catch (err) { console.warn('Correo al cliente no enviado: ' + err); return false; }
}

// ---------- Datos ----------
function ocupadas_() {
  const data = sheet_('Reservas', H_RES).getDataRange().getValues(), hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), out = [];
  for (let i = 1; i < data.length; i++) {
    const f = fmtFecha_(data[i][2]), h = fmtHora_(data[i][3]);
    if (f >= hoy && data[i][11] !== 'Cancelada') out.push(f + ' ' + h);
  }
  return out;
}
function fmtFecha_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v); }
function fmtHora_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'HH:mm') : String(v); }

function panel_() {
  const vis = sheet_('Visitas', H_VIS).getDataRange().getValues().slice(1);
  const res = sheet_('Reservas', H_RES).getDataRange().getValues().slice(1);
  const desde = new Date(Date.now() - 30 * 864e5);
  const porDia = {}, porPagina = {}, porOrigen = {};
  let movil = 0, total30 = 0;
  vis.forEach(v => {
    const t = v[0] instanceof Date ? v[0] : new Date(v[0]);
    if (t < desde) return;
    total30++;
    const d = Utilities.formatDate(t, TZ, 'yyyy-MM-dd');
    porDia[d] = (porDia[d] || 0) + 1;
    porPagina[v[1] || 'index.html'] = (porPagina[v[1] || 'index.html'] || 0) + 1;
    const o = v[2] || 'Directo';
    porOrigen[o] = (porOrigen[o] || 0) + 1;
    if (v[3] === 'Sí') movil++;
  });
  return {
    ok: true,
    visitas: { porDia, porPagina, porOrigen, movil, total30 },
    reservas: res.map(r => ({
      registrada: r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM-dd HH:mm') : String(r[0]),
      codigo: r[1], fecha: fmtFecha_(r[2]), hora: fmtHora_(r[3]), servicios: r[4], total: r[5],
      nombre: r[6], telefono: r[7], direccion: r[8], comuna: r[9], notas: r[10], estado: r[11] || 'Nueva', correo: r[12] || ''
    })).reverse().slice(0, 300)
  };
}

// Ejecuta esta función una vez desde el editor para autorizar correo y conexiones externas, y probar el aviso.
function probarCorreoCliente() { // cambia el correo por el tuyo para ver cómo le llega al cliente
  correoCliente_('Confirmada', { codigo: 'PRUEBA', fecha: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), hora: '11:00', servicios: 'Mantención: 1 × Split muro hasta 12.000 BTU ($34.990)', total: '$34.990', nombre: 'Cliente Prueba', direccion: 'Quilicura', correo: Session.getEffectiveUser().getEmail() });
}

function probarAviso() {
  avisar_({ codigo: 'PRUEBA', fecha: '', hora: '', servicios: 'Mantención: 1 × Split muro (prueba)', total: '$34.990', nombre: 'Prueba Climatec', telefono: '+56900000000', direccion: 'Quilicura', notas: 'Mensaje de prueba', cuando: 'hoy' });
}
