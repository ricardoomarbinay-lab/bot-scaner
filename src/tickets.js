import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
} from "discord.js";
import { config, channelUrl } from "./config.js";

const GREEN = 0x2ecc71;
const BLUE = 0x3498db;
const RED = 0xe74c3c;
const GOLD = 0xf1c40f;

export function ticketPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(GOLD)
    .setTitle("🎟️ Soporte NovaCentinel")
    .setDescription(
      "¿Necesitás ayuda con el escáner?\n\n" +
        "**1.** Hacé clic en el botón de abajo.\n" +
        "**2.** Se crea un canal privado solo para vos y el staff.\n" +
        "**3.** Contá tu problema con versión, capturas y pasos para reproducirlo.\n\n" +
        "> Revisá primero las preguntas frecuentes y los canales de información."
    )
    .setFooter({ text: "Un ticket por consulta. No abras tickets duplicados." });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:open")
      .setLabel("Abrir ticket")
      .setEmoji("🎟️")
      .setStyle(ButtonStyle.Primary)
  );

  return { embeds: [embed], components: [row] };
}

export async function ensureTicketPanel(client) {
  const channel = await client.channels
    .fetch(config.channels.ticketPanel)
    .catch(() => null);

  if (!channel?.isTextBased()) {
    console.warn("⚠️  No encontré el canal del panel de tickets.");
    return;
  }

  const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const already = recent?.some(
    (m) =>
      m.author.id === client.user.id &&
      m.components.some((row) =>
        row.components.some((c) => c.customId === "ticket:open")
      )
  );

  if (already) {
    console.log("ℹ️  Panel de tickets ya publicado.");
    return;
  }

  await channel.send(ticketPanelPayload());
  console.log("✅ Panel de tickets publicado.");
}

function isStaff(member) {
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageChannels) ||
    member.roles.cache.some((r) => config.roles.staff.includes(r.id))
  );
}

function ownerIdOf(channel) {
  return channel.topic?.match(/owner:(\d+)/)?.[1] ?? null;
}

async function openTicket(interaction) {
  const { guild, user } = interaction;

  const existing = guild.channels.cache.find(
    (c) =>
      c.parentId === config.channels.ticketCategory &&
      c.topic?.includes(`owner:${user.id}`)
  );

  if (existing) {
    return interaction.reply({
      content: `🎟️ Ya tenés un ticket abierto: ${existing}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const safeName = user.username
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .slice(0, 24) || "usuario";

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    ...config.roles.staff.map((roleId) => ({
      id: roleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.AttachFiles,
      ],
    })),
  ];

  const channel = await guild.channels.create({
    name: `🎫・${safeName}`,
    type: ChannelType.GuildText,
    parent: config.channels.ticketCategory,
    topic: `Ticket de ${user.tag} | owner:${user.id}`,
    permissionOverwrites: overwrites,
  });

  const embed = new EmbedBuilder()
    .setColor(BLUE)
    .setTitle("🎟️ Ticket abierto")
    .setDescription(
      `Hola <@${user.id}>, el staff te va a responder lo antes posible.\n\n` +
        "Mientras esperás, mandá **toda** la información útil:\n" +
        "• Versión del escáner y de FiveM.\n" +
        "• Qué intentabas hacer y qué error apareció.\n" +
        "• Capturas o videos si es posible.\n\n" +
        "> Cerralo con el botón 🔒 cuando esté resuelto."
    )
    .setTimestamp();

  const controls = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:claim")
      .setLabel("Reclamar")
      .setEmoji("🛡️")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel("Cerrar ticket")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `<@${user.id}>`,
    embeds: [embed],
    components: [controls],
  });

  return interaction.reply({
    content: `✅ Ticket creado: ${channel}\nEscribí ahí y el staff te atiende.`,
    flags: MessageFlags.Ephemeral,
  });
}

async function askClose(interaction) {
  const channel = interaction.channel;
  const ownerId = ownerIdOf(channel);
  const allowed = isStaff(interaction.member) || interaction.user.id === ownerId;

  if (!allowed) {
    return interaction.reply({
      content: "Solo el creador del ticket o el staff pueden cerrarlo.",
      flags: MessageFlags.Ephemeral,
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:confirm-close")
      .setLabel("Sí, cerrar y archivar")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("ticket:cancel")
      .setLabel("Cancelar")
      .setStyle(ButtonStyle.Secondary)
  );

  return interaction.reply({
    content: "¿Seguro que querés cerrar este ticket? Se guarda una transcripción.",
    components: [row],
    flags: MessageFlags.Ephemeral,
  });
}

async function buildTranscript(channel) {
  const all = [];
  let lastId;

  while (all.length < 500) {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(lastId ? { before: lastId } : {}),
    });
    if (!batch.size) break;
    all.push(...batch.values());
    lastId = batch.last().id;
  }

  return all
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
    .map((m) => {
      const date = new Date(m.createdTimestamp).toISOString();
      const attachments = m.attachments.size
        ? ` [adjuntos: ${[...m.attachments.values()].map((a) => a.url).join(", ")}]`
        : "";
      const content = m.content || (m.embeds.length ? "[embed]" : "(sin texto)");
      return `[${date}] ${m.author.tag}: ${content}${attachments}`;
    })
    .join("\n");
}

async function confirmClose(interaction) {
  const channel = interaction.channel;
  const ownerId = ownerIdOf(channel);

  if (!isStaff(interaction.member) && interaction.user.id !== ownerId) {
    return interaction.reply({
      content: "Solo el creador del ticket o el staff pueden cerrarlo.",
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.update({
    content: "🔒 Cerrando ticket y guardando transcripción...",
    components: [],
  });

  const transcript = await buildTranscript(channel).catch(() => "");
  const log = await interaction.client.channels
    .fetch(config.channels.staffLog)
    .catch(() => null);

  if (log?.isTextBased()) {
    const embed = new EmbedBuilder()
      .setColor(RED)
      .setTitle("🔒 Ticket cerrado")
      .addFields(
        { name: "Canal", value: `#${channel.name}`, inline: true },
        { name: "Creador", value: ownerId ? `<@${ownerId}>` : "desconocido", inline: true },
        { name: "Cerrado por", value: `${interaction.user}`, inline: true }
      )
      .setTimestamp();

    const files = transcript
      ? [new AttachmentBuilder(Buffer.from(transcript, "utf8"), {
          name: `ticket-${channel.name.replace(/[^\w-]/g, "")}.txt`,
        })]
      : [];

    await log.send({ embeds: [embed], files }).catch(() => {});
  }

  await channel.delete(`Ticket cerrado por ${interaction.user.tag}`).catch(() => {});
}

async function claimTicket(interaction) {
  if (!isStaff(interaction.member)) {
    return interaction.reply({
      content: "Solo el staff puede reclamar tickets.",
      flags: MessageFlags.Ephemeral,
    });
  }

  return interaction.reply({
    content: `🛡️ Ticket reclamado por ${interaction.user}.`,
  });
}

export async function handleTicketButton(interaction) {
  switch (interaction.customId) {
    case "ticket:open":
      return openTicket(interaction);
    case "ticket:close":
      return askClose(interaction);
    case "ticket:confirm-close":
      return confirmClose(interaction);
    case "ticket:cancel":
      return interaction.update({
        content: "Cancelado. El ticket sigue abierto.",
        components: [],
      });
    case "ticket:claim":
      return claimTicket(interaction);
    default:
      return interaction.reply({
        content: "Acción desconocida.",
        flags: MessageFlags.Ephemeral,
      });
  }
}

export function ticketPanelLink() {
  return channelUrl(config.channels.ticketPanel);
}
