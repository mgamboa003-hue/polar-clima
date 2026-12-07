# Conectar reservas, panel y avisos (Google Sheets + Apps Script)

Tiempo: unos 15 minutos. Todo es gratis con una cuenta de Google (ideal: la del negocio).

## 1. Crear la planilla y el servidor
1. Entra a sheets.google.com y crea una planilla en blanco llamada **Climatec Reservas**.
2. En la planilla: menú **Extensiones → Apps Script**.
3. Borra lo que aparece y pega todo el contenido de `Code.gs`. Guarda (ícono del disquete).

## 2. Configurar claves
En Apps Script: ícono de engranaje **Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad**:

Escribe los nombres tal cual, en mayúsculas y **sin comillas**. Agrega solo las que vayas a usar:

- **PANEL_KEY** → la clave para entrar al panel (obligatoria; que sea larga)
- **NOTIFY_EMAIL** → correo que recibe cada reserva (opcional; si no la agregas, llegan al Gmail dueño del script)
- **CALLMEBOT_PHONE** → celular del dueño, por ejemplo +56912345678 (opcional, paso 4)
- **CALLMEBOT_KEY** → el apikey que entrega CallMeBot (opcional, paso 4)

Importante: el valor debe ser el dato real. No dejes textos de ejemplo como valor.

## 3. Publicar
1. Arriba en el editor elige la función **probarAviso** y presiona **Ejecutar**. Google pedirá permisos: acéptalos (es tu propio script). Debe llegarte un correo de prueba.
2. **Implementar → Nueva implementación → tipo: Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
3. Copia la **URL de la aplicación web** (termina en `/exec`).
4. Pégala en `config.js`, en `api:'...'`. Desde ese momento la web guarda reservas, bloquea horas, cuenta visitas y el panel muestra datos reales.

> Si cambias `Code.gs` más adelante: **Implementar → Administrar implementaciones → Editar → Versión: nueva**. La URL se mantiene.

## 4. WhatsApp automático (CallMeBot)
Desde el WhatsApp del dueño (el número que recibirá los avisos):
1. Revisa en callmebot.com el número actual del bot y guárdalo en contactos.
2. Envíale: `I allow callmebot to send me messages`
3. El bot responde con un **APIKEY**. Ponlo en `CALLMEBOT_KEY` y el número del dueño en `CALLMEBOT_PHONE`.
4. Ejecuta otra vez **probarAviso**: debe llegar el WhatsApp de prueba.

Notas: la API gratuita de CallMeBot es de uso personal y a veces el bot está lleno; si no hay cupo, los avisos siguen llegando por correo. Más adelante se puede cambiar por la API oficial de WhatsApp Business sin tocar la web.

## Panel
`panel.html` → entra con la `PANEL_KEY`. Muestra visitas (hoy, 7 y 30 días, origen, páginas, % celular) y reservas, donde puedes marcar cada una como Confirmada, Realizada o Cancelada. Una reserva cancelada libera su hora.
