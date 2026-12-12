# NovaCentinel Bot

Bot de Discord para **NovaCentinel - Scanner FiveM**. Incluye tickets, autorole,
moderación, seguridad automática y logs completos del servidor.

## Funciones

- 🎫 **Tickets con botones**: panel, canal privado por usuario, reclamar, cerrar y
  transcripción al canal de staff.
- 👋 **Autorole + bienvenida**: asigna 👤 Miembro y publica un embed al entrar.
- 🛡️ **Moderación**: `/ban`, `/kick`, `/timeout`, `/clear`, `/slowmode`.
- 🛰️ **Comandos del escáner**: `/version`, `/descargar`, `/estado`, `/comandos`,
  `/soporte`.
- 🚨 **Seguridad** (ver abajo): antihack de estafas, antispam y anti-dox.
- 📋 **Logs**: cada acción del servidor queda registrada en un canal configurable.
- ⚙️ **Utilidades**: `/ping`, `/ayuda`, `/panel`, `/logs`, `/seguridad`.

## Seguridad

### Antihack (siempre activo)
Analiza cada mensaje: texto, embeds, reenviados, adjuntos y capturas con OCR.

Detecta:
- Estafas de MrBeast, nitro gratis, Steam gifts, casinos, cripto, airdrops,
  "fuiste seleccionado", verificación falsa, QR de login, soporte falso, etc.
- Links de phishing (`dlscord`, `discord-gift`, `grabify`, `iplogger`, etc.) y
  acortadores usados con gancho de estafa.
- Archivos ejecutables (`.exe`, `.scr`, `.bat`, `.msi`, `.jar`, `.ps1`, `.apk`...).
- Capturas de estafa (OCR) y hashes de imágenes ya detectadas.
- Patrón de cuenta hackeada: mención + 2 capturas sin texto, o reenviado con
  captura y mención.

Acción: **borra el mensaje, aísla 1 hora** (spam: 2 horas), avisa por DM y
registra en el canal de logs.

### Anti-dox (siempre activo)
Detecta datos personales y actúa en el mismo instante:

- DNI con etiqueta (`DNI: 12.345.678`) o con formato punteado (`12.345.678`).
- CUIL/CUIT con o sin guiones (`20-12345678-9`).
- Teléfonos (`+54 9 11...`, `tel: ...`, WhatsApp).
- Direcciones (`vive en ...`, `domicilio ...`, `Av. Corrientes 1234`).
- Nombre completo etiquetado (`nombre completo: ...`).
- Nombre + apellido junto a un número de documento.
- Amenazas de dox (`te voy a doxear`, `tengo tu DNI`, etc.).
- Capturas que contengan estos datos (OCR).

Acción: **banea con motivo `Dox`, borra el mensaje y purga hasta 7 días de sus
mensajes**. Si la jerarquía impide el ban, aplica 28 días de aislamiento y lo
reporta. El staff está exento.

> ⚠️ El anti-dox es agresivo a propósito. Probá tus casos con
> `/seguridad probar <texto>` antes de confiar en él. No banea por decir solo
> "nombre" o "DNI": hace falta un dato concreto.

### Spam (siempre activo)
- 7 mensajes en 8 segundos.
- El mismo mensaje 4 veces en 30 segundos.
- El mismo mensaje en 3 canales (se trata como hackeo).
- 8 o más menciones en un solo mensaje.

Acción: borra, aísla 2 horas (o 1 hora si es el mismo link/imagen en varios
canales) y registra.

## Logs

Canal por defecto: `#staff-logs`. Se puede cambiar con `/logs canal #canal`
(queda guardado en `data/state.json`). Para que sobreviva a redeploys en Railway,
configurá también `LOG_CHANNEL_ID` en las variables de entorno.

Se registran, por categoría:

- **Bans, kicks y timeouts**: bans, unban, kick, timeout.
- **Canales**: creación, edición y borrado.
- **Roles**: creación, edición, borrado y cambios de roles de miembros.
- **Mensajes**: mensajes borrados (con contenido y adjuntos) y editados.
- **Servidor**: cambios del servidor, invitaciones, webhooks, bots agregados,
  entradas/salidas y apodos.
- **Voz**: entradas, salidas y cambios de canal.
- **Seguridad**: cada sanción del antihack/antispam/anti-dox con evidencia.

Comandos: `/logs canal`, `/logs activar`, `/logs desactivar`,
`/logs categoria`, `/logs estado`, `/logs test`, `/seguridad estado`,
`/seguridad probar`.

## Requisitos (importante)

En el Developer Portal → tu app → **Bot**:

1. **Server Members Intent** ✅
2. **Message Content Intent** ✅
3. **Presence Intent** opcional (no se usa)
4. Bot invitado con **Administrador** (o al menos Gestionar canales, roles,
   mensajes, expulsar/banear, aislar miembros, ver auditoría y gestionar
   servidor).

Sin **Message Content Intent** el bot no arranca: Discord lo rechaza.

## Probar en local

```powershell
cd nova-bot
npm install
Copy-Item .env.example .env
# editá .env y pegá DISCORD_TOKEN
npm start
```

## Deploy 24/7 en Railway (recomendado)

1. **Resetear el token** en el Developer Portal → Bot → Reset Token.
2. Activá los dos intents de arriba.
3. Subí la carpeta `nova-bot` a un repositorio privado de GitHub.
4. En <https://railway.app> → **New Project → Deploy from GitHub repo**.
5. Variables:
   - `DISCORD_TOKEN` = token nuevo
   - `GUILD_ID` = `1581173428768219277`
   - `OWNER_ID` = tu ID de usuario (para que solo vos cambies `/logs`)
   - `LOG_CHANNEL_ID` = `1581177953549557821` (o el canal que elijas)
   - `OCR_ENABLED` = `true`
   - `SECURITY_SCAN_ON_START` = `false` (ponelo en `true` solo si querés que
     revise mensajes viejos al arrancar)
6. Railway detecta Node y ejecuta `npm start` solo.

> Los archivos de `data/` se pierden en cada deploy. Por eso el canal de logs y
> los hashes importantes deben salir de variables de entorno.

## Configuración

- `src/config.js` → IDs de canales/roles, datos del escáner, flags de seguridad.
- `.env` → token, owner, log channel e interruptores.

## Estructura

```
nova-bot/
├── src/
│   ├── index.js               # cliente, intents, eventos, comandos
│   ├── commands.js            # moderación, info, escáner
│   ├── commands-security.js   # /seguridad
│   ├── tickets.js             # panel y ciclo del ticket
│   ├── welcome.js             # autorole + bienvenida
│   ├── logs.js                # logs del servidor + /logs
│   ├── config.js              # IDs y ajustes
│   ├── store.js               # persistencia en data/state.json
│   └── security/
│       ├── patterns.js        # regex de estafa, spam y dox
│       ├── antihack.js        # detección + sanción
│       ├── antidox.js         # ban + borrado inmediato
│       └── ocr.js             # lectura de capturas (tesseract)
├── .env.example
└── package.json
```

## Seguridad del bot

- Nunca subas `.env` al repo (está en `.gitignore`).
- Si el token se filtra, resetealo y actualizá la variable en el host.
- `data/` está ignorado por git.
