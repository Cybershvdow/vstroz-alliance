import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/format";
import { allianceRank, guildRankOf, specialtiesOf, playedGamesOf } from "@/lib/constants";
import { folderHref } from "@/lib/media";
import { avatarUrl, bannerUrl } from "@/lib/avatar";
import { SOCIAL_PLATFORMS, parseSocials, socialHandle } from "@/lib/social";
import { Avatar, Badge, ButtonLink } from "@/components/ui";
import { ArrowIcon, DiscordIcon } from "@/components/site/Icons";
import { MediaPlayer } from "@/components/site/MediaPlayer";
import { badgesFor } from "@/lib/badges";
import { toItems } from "@/components/site/MediaFolders";
import { GameStats } from "@/components/site/GameStats";
import { GameTag } from "@/components/site/GameTag";
import { refreshApexStats } from "@/lib/apex";
import { refreshSteamStats } from "@/lib/steam";
import { LEGION_GAMES } from "@/lib/constants";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ v?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await db.user.findUnique({ where: { username }, select: { displayName: true } });
  return { title: user ? user.displayName : "Member" };
}

/** Public member profile: who they are, what they play, their social links, and the videos they posted. Every account has one. */
export default async function MemberProfilePage({ params, searchParams }: Props) {
  const { username } = await params;
  const { v } = await searchParams;
  const [user, me] = await Promise.all([
    db.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        bannerAt: true,
        guildRank: true,
        specialties: true,
        role: true,
        tier: true,
        status: true,
        title: true,
        game: true,
        playedGames: true,
        ign: true,
        gameClass: true,
        playerType: true,
        playtime: true,
        interests: true,
        games: true,
        discord: true,
        discordUsername: true,
        discordLeftAt: true,
        steamId: true,
        steamStats: true,
        steamStatsAt: true,
        apexPlatform: true,
        apexName: true,
        apexStats: true,
        apexStatsAt: true,
        apexError: true,
        socials: true,
        avatarAt: true,
        createdAt: true,
      },
    }),
    getCurrentUser(),
  ]);
  if (!user || user.discordLeftAt) notFound();

  const parent = new URL(process.env.APP_URL || "http://localhost:3000").hostname;
  const posts = await db.mediaPost.findMany({
    where: { approved: true, official: false, postedById: user.id },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    include: { postedBy: { select: { displayName: true } } },
  });

  // A deep link to a video that lives in another folder goes there instead of silently playing something else.
  if (v && !posts.some((p) => p.id === v)) {
    const elsewhere = await db.mediaPost.findFirst({ where: { id: v, approved: true }, include: { postedBy: { select: { username: true } } } });
    if (elsewhere) redirect(folderHref(elsewhere, v));
  }

  // Live stats: refreshed on view when stale (Apex 15 min, Steam 30 min); failures fall back to the last snapshot.
  const [apex, steam, badges] = await Promise.all([refreshApexStats(user), refreshSteamStats(user), badgesFor(user)]);

  // The rank belongs to the alliance; the legion is a separate tag.
  const rank = allianceRank(user);
  const inLegion = LEGION_GAMES.length > 0 && user.status === "APPROVED";
  const mine = !!me && me.id === user.id;
  const discordHandle = user.discordUsername ?? user.discord;
  const socials = parseSocials(user.socials);
  const links = SOCIAL_PLATFORMS.filter((p) => socials[p.key]);
  const interests = (user.interests ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const tags = playedGamesOf(user);
  const facts: [string, string][] = [
    ["Games", tags.length ? tags.join(", ") : "—"],
    ["In-game name", user.ign ?? "—"],
    ...(tags.includes(site.legionGame) && user.gameClass ? ([[`${site.legionGame} class`, user.gameClass]] as [string, string][]) : []),
    ["Player type", user.playerType ?? "—"],
    ["Gaming for", user.playtime ?? "—"],
    ["Other games", user.games ?? "—"],
  ];

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-32 md:px-6 md:pt-40">
        <Link href="/roster" className="-my-3 inline-flex items-center gap-2 py-3 font-display text-[0.72rem] font-bold uppercase tracking-[0.2em] text-gold transition hover:text-gold-bright">
          ← Roster
        </Link>
        {bannerUrl(user) && (
          <div className="cut mt-6 overflow-hidden border border-line-strong">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bannerUrl(user)!} alt="" className="aspect-[3/1] w-full object-cover" />
          </div>
        )}
        <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={user.displayName} size="lg" tone={rank.tone} src={avatarUrl(user)} />
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{site.name}</p>
              <h1 className="display mt-3 break-words text-3xl sm:text-4xl md:text-6xl">{user.displayName}</h1>
              <p className="mt-2 break-words text-sm text-muted">
                @{user.username}
                {user.title ? ` · ${user.title}` : ""} · with the alliance since {formatDate(user.createdAt)}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone={rank.tone}>{rank.full}</Badge>
                {specialtiesOf(user).map((s) => (
                  <Badge key={s.key} tone="cyan">
                    {s.plain} ({s.label})
                  </Badge>
                ))}
                {inLegion && (
                  <Badge tone="success">
                    {site.legionName} · {guildRankOf(user)?.label}
                  </Badge>
                )}
                {tags.map((t) => (
                  <GameTag key={t} game={t} link />
                ))}
              </div>
              {badges.length > 0 && (
                <ul aria-label="Badges" className="mt-2 flex flex-wrap gap-1.5">
                  {badges.map((b) => (
                    <li key={b.key} title={b.how}>
                      <Badge tone={b.tone}>★ {b.label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {mine && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <ButtonLink href="/dashboard/profile" variant="secondary">
                Edit profile
              </ButtonLink>
              <ButtonLink href="/dashboard/media">
                Post content <ArrowIcon />
              </ButtonLink>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-6">
            <div className="panel cut p-6">
              <p className="eyebrow">Player</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {facts.map(([k, val]) => (
                  <div key={k}>
                    <dt className="label">{k}</dt>
                    <dd className="mt-1 break-words">{val}</dd>
                  </div>
                ))}
              </dl>
              {interests.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {interests.map((i) => (
                    <li key={i} className="border border-line-strong px-2 py-1 text-xs text-muted">
                      {i}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <GameStats apex={apex} apexError={user.apexError} steam={steam} steamProfileUrl={steam?.profileUrl} />

            <div className="panel cut p-6">
              <p className="eyebrow">Find them</p>
              {links.length === 0 && !discordHandle ? (
                <p className="mt-3 text-sm text-dim">{mine ? "Add your social links on your profile page." : "No links shared yet."}</p>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  {discordHandle && (
                    <span className="cut-sm inline-flex max-w-full items-center gap-2 border border-line-strong bg-white/[0.03] px-4 py-2 font-display text-[0.72rem] font-bold uppercase tracking-[0.18em]">
                      <DiscordIcon className="h-4 w-4 shrink-0" /> <span className="truncate">{discordHandle}</span>
                    </span>
                  )}
                  {links.map((p) => (
                    <a
                      key={p.key}
                      href={socials[p.key]}
                      target="_blank"
                      rel="noreferrer"
                      title={`Open ${user.displayName} on ${p.label}`}
                      className="cut-sm inline-flex max-w-full items-center gap-2 border border-gold/35 bg-white/[0.03] px-4 py-2.5 text-sm transition hover:border-gold/70 hover:bg-white/[0.06]"
                    >
                      <span className="shrink-0 font-display text-[0.7rem] font-bold uppercase tracking-[0.18em] text-gold">{p.label}</span>
                      <span className="truncate text-text">{socialHandle(socials[p.key]!)}</span>
                      <span aria-hidden className="shrink-0 text-muted">↗</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="mb-4 flex items-end justify-between gap-4">
              <p className="eyebrow">Content · {posts.length}</p>
              <Link href="/media" className="-my-2 inline-block py-2 font-display text-[0.7rem] font-bold uppercase tracking-[0.2em] text-gold transition hover:text-gold-bright">
                All folders →
              </Link>
            </div>
            {posts.length === 0 ? (
              <div className="panel border-dashed p-10 text-center">
                <p className="display text-2xl text-muted">Nothing posted yet</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-dim">
                  {mine ? "Share YouTube or Twitch links from your portal. They show up here once an officer approves them." : `${user.displayName} has not shared any videos yet.`}
                </p>
                {mine && (
                  <div className="mt-6 flex justify-center">
                    <ButtonLink href="/dashboard/media">Post content</ButtonLink>
                  </div>
                )}
              </div>
            ) : (
              <MediaPlayer items={toItems(posts)} parent={parent} initialId={v} />
            )}
          </div>
        </div>
      </section>
    </>
  );
}
