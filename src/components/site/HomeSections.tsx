import Link from "next/link";
import { gridCols } from "@/components/site/Sections";
import { db } from "@/lib/db";
import { site, games, identity } from "@/lib/site";
import { lastDiscordSync } from "@/lib/discord";
import { ENABLED_GAMES, allianceRank, playedGamesOf } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { avatarUrl } from "@/lib/avatar";
import { thumbnailFor, folderHref } from "@/lib/media";
import { Avatar, Badge, ButtonLink, SectionHeading } from "@/components/ui";
import { ArrowIcon, DiscordIcon } from "./Icons";
import { GameIcon, GameTag } from "./GameTag";

/* ---------------- Teams grid (Team Liquid "divisions" pattern) ---------------- */

const statusBadge = { active: "success", voting: "gold", upcoming: "neutral" } as const;
const statusLabel = { active: "Active", voting: "Member vote", upcoming: "Upcoming" } as const;

/** How many game cards the home page shows before the expandable row. */
const SHOWN = 3;

export async function TeamsGrid() {
  const counts = await Promise.all(
    ENABLED_GAMES.map(async (g) => ({
      name: g.name,
      legion: !!g.legion,
      // Everyone in the alliance who ticked this game on their profile.
      players: await db.user.count({ where: { discordLeftAt: null, OR: [{ playedGames: { contains: `"${g.name}"` } }, { playedGames: null, game: g.name }] } }),
      inLegion: g.legion ? await db.user.count({ where: { status: "APPROVED", discordLeftAt: null } }) : 0,
    })),
  );

  // One game card. The home page shows the first few and tucks the rest behind an expandable row.
  const card = (g: (typeof games)[number]) => {
        const c = counts.find((x) => x.name === g.name);
        const active = g.status === "active";
        return (
          <article key={g.slug} className={`panel cut group relative flex flex-col p-6 transition hover:-translate-y-1 ${active ? "border-gold/40" : ""}`}>
            {active && <div className="bg-glow-accent absolute inset-0 opacity-60" />}
            <div className="relative flex flex-1 flex-col">
              <div className="flex items-center justify-between">
                <Badge tone={statusBadge[g.status]}>{statusLabel[g.status]}</Badge>
                <span className="label">{g.badge}</span>
              </div>
              <GameIcon game={g.name} className="mt-6 h-10 w-10" />
              <h3 className="display mt-3 text-3xl xl:text-4xl">{g.name}</h3>
              <p className="mt-1 text-sm text-muted">{g.genre}</p>
              <p className="mt-4 text-sm leading-relaxed text-muted">{g.desc}</p>
              {active && c && (
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
                  <div>
                    <dt className="label">Players</dt>
                    <dd className="display display-gold mt-1 text-2xl">{c.players}</dd>
                  </div>
                  <div>
                    <dt className="label">{c.legion ? "In the legion" : "Access"}</dt>
                    {c.legion ? <dd className="display mt-1 text-2xl">{c.inLegion}</dd> : <dd className="mt-2 text-sm text-success">Open to all</dd>}
                  </div>
                </dl>
              )}
              <ul className="mt-5 flex flex-wrap gap-2">
                {g.focus.map((f) => (
                  <li key={f} className="border border-line-strong px-2 py-1 text-xs text-muted">
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                <Link
                  href={`/games/${g.slug}`}
                  className="inline-flex items-center gap-2 border-b border-gold/30 py-2.5 font-display text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-gold-bright transition after:absolute after:inset-0 after:content-[''] group-hover:border-accent-hover"
                >
                  Open {g.short ?? g.name} →
                </Link>
              </div>
            </div>
          </article>
        );
  };
  const first = games.slice(0, SHOWN);
  const rest = games.slice(SHOWN);

  return (
    <section className="relative border-y border-line bg-bg-2 py-24">
      <div className="bg-stripes absolute inset-0 opacity-40" />
      <div className="relative mx-auto max-w-7xl px-4 md:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading eyebrow="Games" title="Ride under the banner." text="Tick the games you play on your profile and they show as your tags. Every game has its own page with its videos, players, and events." />
          <ButtonLink href="/games" variant="secondary">
            All games <ArrowIcon />
          </ButtonLink>
        </div>
        <div className={`mt-12 grid gap-4 ${gridCols(first.length)}`}>{first.map(card)}</div>
        {rest.length > 0 && (
          <details className="group/more mt-4">
            <summary className="btn btn-secondary mx-auto flex w-fit cursor-pointer list-none px-7 py-3.5 text-[0.72rem] [&::-webkit-details-marker]:hidden">
              <span className="group-open/more:hidden">Show {rest.length} more {rest.length === 1 ? "game" : "games"}</span>
              <span className="hidden group-open/more:inline">Show fewer games</span>
              <span aria-hidden className="transition group-open/more:rotate-180">▾</span>
            </summary>
            <div className={`mt-4 grid gap-4 ${gridCols(rest.length)}`}>{rest.map(card)}</div>
          </details>
        )}
      </div>
    </section>
  );
}

/* ---------------- Community tiles (join + socials) ---------------- */

const SOCIAL_LABEL: Record<string, string> = { youtube: "YouTube", twitch: "Twitch", tiktok: "TikTok", x: "X", instagram: "Instagram" };

export async function CommunityTiles() {
  const memberCount = await db.user.count({ where: { discordLeftAt: null } });
  // Everyone in the Discord server, read by the membership sync every 5 minutes (shown once the first sync has run).
  const discordCount = lastDiscordSync()?.discordMembers;
  const socials = Object.entries(site.social).filter(([, url]) => url);
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="panel cut relative overflow-hidden p-8 md:p-10">
          <div className="bg-glow-accent ember absolute inset-0 opacity-70" />
          <div className="relative">
            <p className="eyebrow">Community</p>
            <h2 className="display mt-3 text-3xl md:text-4xl">The crew lives on Discord.</h2>
            <p className="mt-3 max-w-lg text-sm text-muted md:text-base">{identity.audience} Events are called there, votes are announced there, and every new member gets their intro there.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href={site.discordInvite} target="_blank" rel="noreferrer" className="btn btn-primary px-7 py-3.5 text-[0.74rem]">
                <DiscordIcon className="h-4 w-4" /> Join the Discord
              </a>
              <span className="text-sm text-muted">
                <span className="display display-gold text-2xl">{memberCount}</span> alliance members
              </span>
              {!!discordCount && (
                <span className="text-sm text-muted">
                  <span className="display display-gold text-2xl">{discordCount}</span> in the Discord
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="panel cut flex flex-col justify-between p-8">
          <div>
            <p className="eyebrow">Follow the banner</p>
            <h2 className="display mt-3 text-2xl">Highlights, streams, guides.</h2>
            <p className="mt-2 text-sm text-muted">Member content and official uploads land on the Media page.</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {socials.length === 0 && <span className="text-xs text-dim">Channels announced at launch.</span>}
            {socials.map(([k, url]) => (
              <a key={k} href={url} target="_blank" rel="noreferrer" className="btn btn-secondary min-h-11 px-4 py-2 text-[0.66rem]">
                {SOCIAL_LABEL[k] ?? k}
              </a>
            ))}
            <ButtonLink href="/media" variant="secondary" size="sm">
              Media <ArrowIcon />
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Latest content (OpTic / Sentinels video feed) ---------------- */

export async function LatestContent() {
  const posts = await db.mediaPost.findMany({ where: { approved: true, OR: [{ official: true }, { postedBy: { discordLeftAt: null } }] }, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take: 3, include: { postedBy: { select: { displayName: true, username: true } } } });
  if (posts.length === 0) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-24 md:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading eyebrow="Latest content" title="From the front line." />
        <ButtonLink href="/media" variant="secondary">
          All media <ArrowIcon />
        </ButtonLink>
      </div>
      <ul className="mt-12 grid gap-4 md:grid-cols-3">
        {posts.map((p) => {
          const thumb = thumbnailFor(p);
          return (
            <li key={p.id} className="panel cut group overflow-hidden transition hover:-translate-y-1">
              <Link href={folderHref(p, p.id)} className="block">
                <span className="relative block aspect-video w-full bg-black">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="h-full w-full object-cover transition group-hover:scale-[1.03]" loading="lazy" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-display text-sm uppercase tracking-widest text-[#c9a8ff]">Twitch</span>
                  )}
                  {(p.official || p.featured) && (
                    <Badge tone="gold" className="absolute left-3 top-3">
                      {p.official ? "Official" : "Featured"}
                    </Badge>
                  )}
                </span>
                <span className="block p-5">
                  <span className="text-xs text-muted">
                    {p.official ? site.name : p.postedBy.displayName} · {formatDate(p.createdAt)}
                    {p.game ? ` · ${p.game}` : ""}
                  </span>
                  <span className="display mt-2 block text-xl">{p.title}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Command (Vitality-style cards) ---------------- */

export async function Command() {
  // Captain and General are alliance ranks: legion status does not matter here, only hidden accounts are left out.
  const leaders = await db.user.findMany({
    where: { discordLeftAt: null, role: { in: ["LEADER", "TRIBUNE", "OFFICER"] } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, displayName: true, role: true, title: true, tier: true, gameClass: true, game: true, playedGames: true, avatarAt: true },
  });
  // Generals before Captains; the sort is stable, so within a rank the earliest account comes first (same order as the roster).
  leaders.sort((a, b) => allianceRank(a).order - allianceRank(b).order);

  return (
    <section className="relative isolate overflow-hidden border-y border-line bg-bg-2 pb-24">
      {/* The war hall: a wide photograph the heading sits on, fading into the cards. */}
      <div className="relative h-[46svh] min-h-80 md:h-[62svh]">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/lux/hall-m.webp" />
          { }
          <img src="/images/lux/hall.webp" alt="" width={2400} height={1029} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,9,16,0.35)_0%,rgba(10,9,16,0.1)_40%,var(--color-bg-2)_100%)]" />
      </div>
      <div className="relative -mt-40 mx-auto max-w-7xl px-4 md:-mt-48 md:px-6">
        <div className="reveal flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading eyebrow="Command" title="The Round Table." text="Every General and Captain has a seat. Orders, votes, and disputes are settled here, on the record." />
          <ButtonLink href="/roster" variant="secondary">
            Full roster <ArrowIcon />
          </ButtonLink>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {leaders.map((l) => {
            const rank = allianceRank(l);
            const tags = playedGamesOf(l);
            return (
              <div key={l.id} className={`panel cut group relative overflow-hidden p-6 transition hover:-translate-y-1 ${l.role === "LEADER" ? "border-gold/50 shadow-[0_0_60px_-30px_rgba(155,77,255,0.6)]" : ""}`}>
                <div className="bg-glow-accent absolute inset-0 opacity-0 transition group-hover:opacity-60" />
                <div className="relative">
                  <div className="flex items-start justify-between">
                    <Avatar name={l.displayName} size="lg" tone={rank.tone} src={avatarUrl(l)} />
                    <Badge tone={rank.tone}>{rank.full}</Badge>
                  </div>
                  <h3 className="display mt-5 text-3xl">{l.displayName}</h3>
                  <p className="mt-1 text-sm text-text">{l.title ?? rank.full}</p>
                  {(tags.length > 0 || l.gameClass) && (
                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
                      {tags.map((t) => (
                        <GameTag key={t} game={t} />
                      ))}
                      {l.gameClass && <Badge tone="neutral">{l.gameClass}</Badge>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
