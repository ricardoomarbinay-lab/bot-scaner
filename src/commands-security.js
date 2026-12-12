import {
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { config } from "./config.js";
import { guildState } from "./store.js";
import { detectDox, motivoDeTexto } from "./security/patterns.js";
import { CATEGORIAS, logChannelId, logCfg } from "./logs.js";

const GOLD = 0xf1c40f;
const GREEN = 0x2ecc71;
const RED = 0xe74c3c;
const BLUE = 0x3498db;

function autorizado(interaction) {
  return config.ownerId
    ? interaction.user.id === config.ownerId
    : interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild);
}

const seguridad = {
  data: new SlashCommandBuilder()
    .setName("seguridad")
    .setDescription("Estado y pruebas del sistema de seguridad")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s.setName("estado").setDescription("Muestra el estado del antihack, antispam, anti-dox y logs")
    )
    .addSubcommand((s) =>
      s
        .setName("probar")
        .setDescription("Prueba los detectores con un texto (no sanciona a nadie)")
        .addStringOption((o) =>
          o
            .setName("texto")
            .setDescription("Texto a analizar")
            .setRequired(true)
            .setMaxLength(1000)
        )
    ),
  async execute(interaction) {
    if (!autorizado(interaction)) {
      return interaction.reply({
        content: "Solo el dueño del bot o un administrador pueden usar esto.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const eph = { flags: MessageFlags.Ephemeral };
    const sub = interaction.options.getSubcommand();

    if (sub === "probar") {
      const texto = interaction.options.getString("texto");
      const hayLink = /https?:\/\/|(?:^|\s)www\.|discord\.gg\//i.test(texto);
      const dox = detectDox(texto);
      const estafa = motivoDeTexto(texto, hayLink, false);

      const embed = new EmbedBuilder()
        .setColor(dox ? RED : estafa ? GOLD : GREEN)
        .setTitle("🧪 Resultado del análisis")
        .addFields(
          {
            name: "🚫 Anti-dox",
            value: dox
              ? `**DETECTADO** — ${dox.tipo}\n\`${dox.evidencia.replace(/`/g, "'")}\`\nAcción: ban inmediato.`
              : "No se detectaron datos personales.",
          },
          {
            name: "🛡️ Anti-estafa",
            value: estafa
              ? `**DETECTADO** — ${estafa}\nAcción: borrar + aislar 1 hora.`
              : "No se detectó estafa.",
          }
        )
        .setFooter({ text: "Prueba: no se aplicó ninguna sanción." });

      return interaction.reply({ embeds: [embed], ...eph });
    }

    const g = guildState(interaction.guildId);
    const stats = g.stats ?? {};
    const c = logCfg(interaction.guildId);
    const logId = logChannelId(interaction.guildId);

    const embed = new EmbedBuilder()
      .setColor(BLUE)
      .setTitle("🛡️ Seguridad de NovaCentinel")
      .setDescription(
        "**Módulos siempre activos:**\n" +
          `🛰️ Antihack (estafas/cuentas hackeadas): 🟢 ON · OCR: ${
            config.security.ocr ? "🟢 ON" : "🔴 OFF"
          }\n` +
          "🧹 Antispam (ráfagas/repetidos): 🟢 ON\n" +
          "🚫 Anti-dox (DNI/CUIL/CUIT/teléfono/dirección/nombre): 🟢 ON · Acción: **ban**\n\n" +
          "**Staff exento:** dueño, administradores, moderadores y roles de staff."
      )
      .addFields(
        {
          name: "📋 Logs",
          value: `${c.enabled ? "🟢 activos" : "🔴 pausados"}\nCanal: <#${logId}>\nCategorías: ${
            c.categories.map((x) => CATEGORIAS[x] ?? x).join(", ") || "ninguna"
          }`,
        },
        {
          name: "📊 Sanciones",
          value:
            `Estafas: **${stats.scam ?? 0}**\n` +
            `Spam: **${stats.spam ?? 0}**\n` +
            `Dox: **${stats.dox ?? 0}**\n` +
            `Imágenes de estafa memorizadas: **${(g.scamHashes ?? []).length}**`,
        }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ...eph });
  },
};

export const securityCommands = [seguridad];
