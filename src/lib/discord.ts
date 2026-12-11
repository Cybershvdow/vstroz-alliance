import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

/*
  Discord integration.
  - Sign in / create an account with Discord (OAuth2). Only members of the alliance server can create an account:
    being in the Discord IS being in the community.
  - Membership sync via the bot: leaving the server removes you from the legion, hides your account, withdraws any open
    rank vote for you, and drops your ballots on votes still open; rejoining restores a community account with the rank you had.
    Command (Generals/Captains) is never auto-removed.
  Everything is driven by env vars; when they are missing the site falls back to username/password only.
*/

const API = "https://discord.com/api/v10";
export const STATE_COOKIE = "vzt_discord_state";

export function discordConfig() {
  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return {
    clientId: process.env.DISCORD_CLIENT_ID?.trim() || "",
    clientSecret: process.env.DISCORD_CLIENT_SECRET?.trim() || "",
    botToken: process.env.DISCORD_BOT_TOKEN?.trim() || "",
    guildId: process.env.DISCORD_GUILD_ID?.trim() || "",
    appUrl,
    redirectUri: `${appUrl}/api/discord/callback`,
  };
}

/** OAuth sign-in works once the app id, secret, and server id are set. */
export function discordConfigured() {
  const c = discordConfig();
  return !!(c.clientId && c.clientSecret && c.guildId);
}

/** Leave/rejoin sync additionally needs the bot token. */
export function discordSyncConfigured() {
  return discordConfigured() && !!discordConfig().botToken;
}

export function authorizeUrl(state: string) {
  const c = discordConfig();
  const p = new URLSearchParams({
    client_id: c.clientId,
    response_type: "code",
    redirect_uri: c.redirectUri,
    scope: "identify email guilds.members.read",
    state,
    prompt: "consent",
  });
  return `https://discord.com/oauth2/authorize?${p.toString()}`;
}

export type DiscordUser = { id: string; username: string; global_name: string | null; email?: string | null; verified?: boolean };

export async function exchangeCode(code: string): Promise<string | null> {
  const c = discordConfig();
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, grant_type: "authorization_code", code, redirect_uri: c.redirectUri }),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error(`[discord] token exchange failed: ${res.status} ${await res.text()}`);
    return null;
  }
  const j = (await res.json()) as { access_token?: string };
  return j.access_token ?? null;
}

export async function fetchDiscordUser(token: string): Promise<DiscordUser | null> {
  const res = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  return res.ok ? ((await res.json()) as DiscordUser) : null;
}

/** Is the signed-in Discord user in the alliance server? (scope guilds.members.read; 404 when not a member) */
export async function isGuildMember(token: string): Promise<boolean> {
  const c = discordConfig();
  const res = await fetch(`${API}/users/@me/guilds/${c.guildId}/member`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  return res.ok;
}

/** Create a community account for a Discord user who has no website account yet. */
export async function createDiscordAccount(du: DiscordUser) {
  let base = (du.username || "member").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16);
  if (base.length < 3) base = `${base}_${du.id.slice(-4)}`;
  let username = base;
  for (let i = 2; await db.user.findUnique({ where: { username }, select: { id: true } }); i++) username = `${base}${i}`;

  const placeholder = `${du.id}@discord.vstroz.local`;
  let email = du.email && du.verified ? du.email.toLowerCase() : placeholder;
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) email = placeholder;

  const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("base64url"), 12);
  const created = await db.user.create({
    data: {
      username,
      tier: "MEMBER", // see registerAction: a website account starts as a Member
      email,
      passwordHash,
      displayName: (du.global_name || du.username || "Member").slice(0, 32),
      discord: du.username,
      discordId: du.id,
      discordUsername: du.username,
      discordLinkedAt: new Date(),
      status: "PENDING",
      role: "MEMBER",
    },
  });
  // Loaded lazily: the feed module imports this one.
  void import("@/lib/feed").then((f) => f.announce(`${created.displayName} just joined the Vstroz Alliance.
${f.siteUrl(`/members/${encodeURIComponent(created.username)}`)}`)).catch(() => undefined);
  return created;
}

/** All member ids in the server, read with the bot (needs the Server Members Intent). */
export async function listGuildMemberIds(): Promise<Set<string> | null> {
  const c = discordConfig();
  if (!c.botToken || !c.guildId) return null;
  const ids = new Set<string>();
  let after = "0";
  for (let page = 0; page < 100; page++) {
    const res = await fetch(`${API}/guilds/${c.guildId}/members?limit=1000&after=${after}`, { headers: { Authorization: `Bot ${c.botToken}` }, cache: "no-store" });
    if (!res.ok) {
      console.error(`[discord] member list failed: ${res.status} ${await res.text()}`);
      return null;
    }
    const batch = (await res.json()) as { user: { id: string } }[];
    for (const m of batch) ids.add(m.user.id);
    if (batch.length < 1000) break;
    after = batch[batch.length - 1].user.id;
  }
  return ids;
}

export type SyncResult = { ok: boolean; checked: number; removed: number; restored: number; at: Date; error?: string; discordMembers?: number };

const g = globalThis as unknown as { __vztLastDiscordSync?: SyncResult | null };
export function lastDiscordSync(): SyncResult | null {
  return g.__vztLastDiscordSync ?? null;
}

/** Reconcile linked accounts with the server member list. Safe to run as often as you like. */
export async function reconcileDiscord(): Promise<SyncResult> {
  const at = new Date();
  const ids = await listGuildMemberIds();
  if (!ids) {
    g.__vztLastDiscordSync = {
      ok: false,
      checked: 0,
      removed: 0,
      restored: 0,
      at,
      error: "Could not read the server member list. Check DISCORD_BOT_TOKEN, turn on the Server Members Intent, and make sure the bot is in the server.",
    };
    return g.__vztLastDiscordSync;
  }
  const linked = await db.user.findMany({
    where: { discordId: { not: null } },
    select: { id: true, discordId: true, role: true, status: true, discordLeftAt: true },
  });
  let removed = 0;
  let restored = 0;
  for (const u of linked) {
    const inGuild = ids.has(u.discordId ?? "");
    if (!inGuild && !u.discordLeftAt) {
      if (u.role !== "MEMBER") continue; // command is never auto-removed
      // The rank (tier) is kept for when they come back. Any open rank vote for them is withdrawn.
      await db.$transaction([
        db.user.update({
          where: { id: u.id },
          data: { discordLeftAt: at, status: "DENIED", appliedAt: null, reviewedAt: at, reviewNote: "Left the Discord server." },
        }),
        db.nomination.updateMany({ where: { userId: u.id, status: "OPEN" }, data: { status: "WITHDRAWN", decidedAt: at } }),
        // Hidden accounts do not vote: ballots they cast on votes that are still open no longer count.
        db.vote.deleteMany({ where: { voterId: u.id, nomination: { status: "OPEN" } } }),
      ]);
      removed++;
    } else if (inGuild && u.discordLeftAt) {
      await db.user.update({
        where: { id: u.id },
        data: { discordLeftAt: null, status: "PENDING", appliedAt: null, reviewedAt: null, reviewNote: null },
      });
      restored++;
    }
  }
  await grantPendingSpecialties().catch((e) => console.error("[discord] pending jobs failed", e));
  g.__vztLastDiscordSync = { ok: true, checked: linked.length, removed, restored, at, discordMembers: ids.size };
  if (removed || restored) console.log(`[discord] sync: ${removed} removed, ${restored} restored`);
  return g.__vztLastDiscordSync;
}

/** Give a promised job (site.pendingSpecialties) to the matching account, once. A marker file next to the database
    remembers who already got it, so an officer who later removes the job is not overruled. */
async function grantPendingSpecialties() {
  const { site } = await import("@/lib/site");
  const dbFile = (process.env.DATABASE_URL || "").replace(/^file:/, "");
  if (!site.pendingSpecialties.length || !dbFile) return;
  const marker = path.join(path.dirname(path.isAbsolute(dbFile) ? dbFile : path.resolve("prisma", dbFile)), ".granted-specialties.json");
  let done: string[] = [];
  try {
    done = JSON.parse(fs.readFileSync(marker, "utf8"));
  } catch {
    done = [];
  }
  const norm = (v?: string | null) => (v ?? "").trim().toLowerCase().replace(/^@/, "").replace(/#\d+$/, "");
  const users = await db.user.findMany({ where: { discordLeftAt: null }, select: { id: true, username: true, displayName: true, discord: true, discordUsername: true, specialties: true } });
  for (const p of site.pendingSpecialties) {
    const tag = `${norm(p.name)}:${p.key}`;
    if (done.includes(tag)) continue;
    const u = users.find((x) => [x.username, x.displayName, x.discord, x.discordUsername].some((v) => norm(v) === norm(p.name)));
    if (!u) continue;
    let keys: string[] = [];
    try {
      keys = JSON.parse(u.specialties ?? "[]");
    } catch {
      keys = [];
    }
    if (!keys.includes(p.key)) await db.user.update({ where: { id: u.id }, data: { specialties: JSON.stringify([...keys, p.key]) } });
    done.push(tag);
    fs.writeFileSync(marker, JSON.stringify(done));
    console.log(`[discord] gave ${u.displayName} the ${p.key} job they were promised`);
  }
}
