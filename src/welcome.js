import { EmbedBuilder } from "discord.js";
import { config } from "./config.js";

const GREEN = 0x2ecc71;

export async function onMemberAdd(member) {
  if (member.user.bot) return;

  const guild = member.guild;

  const role = guild.roles.cache.get(config.roles.member);
  if (role) {
    await member.roles
      .add(role, "Autorole al entrar al servidor")
      .catch((e) => console.error("No se pudo asignar el rol Miembro:", e.message));
  }

  const channel =
    guild.channels.cache.get(config.channels.welcome) ??
    (await guild.channels.fetch(config.channels.welcome).catch(() => null));

  if (!channel?.isTextBased()) return;

  const created = `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`;

  const embed = new EmbedBuilder()
    .setColor(GREEN)
    .setTitle("👋 ¡Bienvenido/a a NovaCentinel!")
    .setDescription(
      `Hola <@${member.id}>, ya sos parte de la comunidad del escáner para FiveM.\n\n` +
        "📜 Leé las **reglas** y respetá los canales.\n" +
        "🙋 Presentate para que te conozcan.\n" +
        "🎟️ Si necesitás ayuda, abrí un **ticket**.\n" +
        "📥 Descargá el escáner desde **descargas**."
    )
    .addFields(
      { name: "Cuenta creada", value: created, inline: true },
      { name: "Miembros", value: `${guild.memberCount}`, inline: true }
    )
    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
    .setTimestamp();

  await channel
    .send({
      content: `<@${member.id}>`,
      embeds: [embed],
    })
    .catch((e) => console.error("No se pudo enviar el mensaje de bienvenida:", e.message));
}
