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
 */

const TZ = 'America/Santiago';
const H_RES = ['Registrada', 'Código', 'Fecha', 'Hora', 'Servicios', 'Total estimado', 'Nombre', 'Teléfono', 'Dirección', 'Comuna', 'Comentarios', 'Estado'];
const H_VIS = ['Fecha y hora', 'Página', 'Origen', 'Móvil'];
const ESTADOS = ['Nueva', 'Confirmada', 'Realizada', 'Cancelada'];

function props_() { return PropertiesService.getScriptProperties(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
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
      for (let i = 1; i < data.length; i++) if (data[i][1] === p.codigo) { sh.getRange(i + 1, 12).setValue(p.estado); return json_({ ok: true }); }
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
    sheet_('Reservas', H_RES).appendRow([new Date(), codigo, fecha, hora, cell_(servicios), total, cell_(r.name), cell_(r.phone), cell_(r.addr), cell_(r.comuna), cell_(r.notes), 'Nueva']);
    SpreadsheetApp.flush();
    lock.releaseLock();
    avisar_({ codigo, fecha, hora, servicios, total, nombre: clean_(r.name), telefono: clean_(r.phone), direccion: clean_(r.addr) + ', ' + clean_(r.comuna), notas: clean_(r.notes, 300), cuando: clean_(r.when, 40) });
    return json_({ ok: true, codigo });
  } catch (err) {
    try { lock.releaseLock(); } catch (x) {}
    return json_({ ok: false, error: String(err) });
  }
}

// ---------- Avisos al negocio ----------
function avisar_(d) {
  const txt = '🔔 *Nueva reserva ' + d.codigo + '*\n' +
    '📅 ' + d.cuando + '\n' +
    '🛠 ' + d.servicios.split(' | ').join('\n🛠 ') + '\n' +
    '💲 ' + d.total + '\n' +
    '👤 ' + d.nombre + ' · ' + d.telefono + '\n' +
    '📍 ' + d.direccion + (d.notas ? '\n📝 ' + d.notas : '') + '\n' +
    'Responder al cliente: https://wa.me/' + d.telefono.replace(/\D/g, '');
  const pr = props_();
  // WhatsApp (CallMeBot)
  const phone = pr.getProperty('CALLMEBOT_PHONE'), key = pr.getProperty('CALLMEBOT_KEY');
  if (phone && key) {
    try {
      UrlFetchApp.fetch('https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) + '&apikey=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(txt), { muteHttpExceptions: true });
    } catch (err) { console.warn('WhatsApp no enviado: ' + err); }
  }
  // Correo (siempre)
  try {
    const to = pr.getProperty('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
    MailApp.sendEmail({ to, subject: 'Nueva reserva ' + d.codigo + ' · ' + d.cuando, body: txt.replace(/\*/g, '') });
  } catch (err) { console.warn('Correo no enviado: ' + err); }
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
      nombre: r[6], telefono: r[7], direccion: r[8], comuna: r[9], notas: r[10], estado: r[11] || 'Nueva'
    })).reverse().slice(0, 300)
  };
}

// Ejecuta esta función una vez desde el editor para autorizar correo y conexiones externas, y probar el aviso.
function probarAviso() {
  avisar_({ codigo: 'PRUEBA', fecha: '', hora: '', servicios: 'Mantención: 1 × Split muro (prueba)', total: '$34.990', nombre: 'Prueba Climatec', telefono: '+56900000000', direccion: 'Quilicura', notas: 'Mensaje de prueba', cuando: 'hoy' });
}
