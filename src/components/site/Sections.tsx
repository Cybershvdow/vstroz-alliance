import Link from "next/link";
import { db } from "@/lib/db";
import { site, pillars, milestones, playingNow } from "@/lib/site";
import { formatDateTime } from "@/lib/format";
import { MATCH_TYPE_LABEL, type MatchType } from "@/lib/constants";
import { Badge, ButtonLink, SectionHeading } from "@/components/ui";
import { Countdown } from "./Countdown";
import { ArrowIcon, DiscordIcon } from "./Icons";
import { HeroVideo } from "./HeroVideo";
import { LogoFull } from "@/components/brand/Logo";

/* ---------------- Hero ---------------- */

export async function Hero() {
  const [memberCount, nextMatch, wins] = await Promise.all([
    db.user.count({ where: { discordLeftAt: null } }),
    db.match.findFirst({
      where: { isPublic: true, status: { in: ["OPEN", "LOCKED"] }, startsAt: { gte: new Date() } },
      orderBy: { startsAt: "asc" },
      include: { _count: { select: { signups: { where: { status: { not: "DECLINED" } } } } } },
    }),
    db.match.count({ where: { status: "COMPLETED", result: { contains: "Victory" } } }),
  ]);

  const film = site.introVideo;

  return (
    <section className="relative overflow-hidden pt-18">
      {/* The first screen: the intro film plays behind the headline as soon as the page loads. */}
      <div className={`relative ${film ? "flex min-h-[72svh] flex-col justify-end lg:min-h-[calc(100svh-4.5rem)]" : ""}`}>
      {film ? (
        <>
          <HeroVideo src={film.src} mobileSrc={film.mobileSrc} poster={film.poster} />
          {/* Scrims keep the headline readable over the film and blend it into the page. */}
          <div className="absolute inset-0 bg-bg/55 lg:hidden" />
          <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(5,5,7,0.9)_0%,rgba(5,5,7,0.6)_40%,rgba(5,5,7,0.08)_72%,rgba(5,5,7,0.3)_100%)] lg:block" />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-bg/85 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />
        </>
      ) : (
        <>
          <div className="bg-rays absolute inset-0" />
          <div className="bg-glow-accent ember absolute inset-0" />
          <div className="bg-grid absolute inset-0 opacity-70" />
          <div className="hero-vignette absolute inset-0" />
        </>
      )}

      <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-4 pb-20 pt-16 md:px-6 md:pt-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:pb-28 lg:pt-28">
        <div>
          <p className="eyebrow rise rise-1 flex items-center gap-3">
            Est. {site.founded} · Multi-game alliance · Every player welcome
          </p>
          <h1 className="display rise rise-2 mt-7 text-5xl sm:text-6xl md:text-7xl lg:text-[5.6rem]">
            One banner.
            <br />
            <span className="display-gold">Every world.</span>
          </h1>
          <p className="rise rise-3 mt-7 max-w-xl text-base leading-relaxed text-muted md:text-lg">{site.tagline}</p>
          <div className="rise rise-4 mt-10 flex flex-wrap gap-5">
            <ButtonLink href="/register" size="lg">
              Join the alliance <ArrowIcon />
            </ButtonLink>
            <a href={site.discordInvite} target="_blank" rel="noreferrer" className="btn btn-secondary px-8 py-4 text-[0.78rem]">
              <DiscordIcon className="h-4 w-4" /> Discord
            </a>
          </div>
        </div>

        <div className="rise rise-3">
          {!film && <LogoFull className="mx-auto mb-8 h-64 w-64 drop-shadow-[0_0_70px_rgba(155,77,255,0.5)] md:h-80 md:w-80" />}
          <div className="panel panel-accent cut relative p-6 md:p-8">
            <div className="flex items-center justify-between">
              <p className="eyebrow">{nextMatch || site.showSchedule ? "Next match" : "Recruiting"}</p>
              {nextMatch && <Badge tone="accent">{MATCH_TYPE_LABEL[nextMatch.type as MatchType] ?? nextMatch.type}</Badge>}
            </div>
            {nextMatch ? (
              <>
                <h2 className="display mt-4 text-3xl md:text-4xl">{nextMatch.title}</h2>
                <p className="mt-2 text-sm text-muted">
                  {nextMatch.game} · {formatDateTime(nextMatch.startsAt)}
                </p>
                <div className="mt-6">
                  <Countdown iso={nextMatch.startsAt.toISOString()} />
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-sm">
                  <span className="text-muted">
                    <span className="text-text">{nextMatch._count.signups}</span>
                    {nextMatch.maxPlayers ? ` / ${nextMatch.maxPlayers}` : ""} signed up
                  </span>
                  <Link href="/schedule" className="font-display font-bold uppercase tracking-[0.14em] text-accent hover:text-accent-hover">
                    Full schedule →
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 className="display mt-4 text-3xl">{site.showSchedule ? "Schedule opens soon" : "We are recruiting"}</h2>
                <p className="mt-2 text-sm text-muted">
                  {site.showSchedule ? "Officers post sieges, scrims, and training here." : "Make an account, pick the games you play, and find your squad in the Discord."}
                </p>
                {!site.showSchedule && (
                  <div className="mt-5">
                    <ButtonLink href="/register">Join the alliance</ButtonLink>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      </div>

      <div className="relative border-y border-line bg-bg-2/80 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
          {[
            ["Alliance members", `${memberCount}`],
            ["Playing now", playingNow],
            ["Matches won", `${wins}`],
            ["Recruiting", "Open"],
          ].map(([label, value]) => (
            <div key={label} className="px-6 py-6">
              <p className="label">{label}</p>
              <p className="display display-gold mt-1 text-2xl md:text-3xl">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Marquee ---------------- */

export function Marquee() {
  const items = ["Vstroz Alliance", "Multi-game", "Now Recruiting", "All skill levels", "Every game welcome", "Zero drama", "One banner"];
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-b border-line bg-[linear-gradient(90deg,#0a0910,#0f0e16,#0a0910)] py-3.5">
      <div className="marquee-track flex w-max gap-12 whitespace-nowrap">
        {row.map((t, i) => (
          <span key={i} className="font-display text-[0.72rem] font-bold uppercase tracking-[0.34em] text-gold">
            {t} <span className="mx-5 text-[0.5rem] text-gold/50">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Pillars ---------------- */

export function Pillars() {
  return (
    <section className="mx-auto grid max-w-7xl gap-14 px-4 py-24 md:px-6 md:py-32 lg:grid-cols-[1fr_0.85fr] lg:gap-20">
      <div>
        <SectionHeading eyebrow="Who we are" title={<>Built to win. Built to last.</>} text="Four rules every member lives by, in every game we play." />
        {/* An editorial numbered list instead of four look-alike cards. */}
        <ol className="mt-14 border-t border-line">
          {pillars.map((p, i) => (
            <li key={p.title} className="reveal group grid grid-cols-[3.5rem_1fr] gap-x-4 border-b border-line py-8 md:grid-cols-[5rem_1fr]">
              <span className="serif text-4xl leading-none text-gold/60 transition group-hover:text-accent-hover md:text-5xl">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="display text-2xl md:text-[1.7rem]">{p.title}</h3>
                <p className="mt-2 max-w-lg leading-relaxed text-muted">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <figure className="reveal relative hidden lg:block">
        <div className="sticky top-28">
          <div className="absolute -inset-3 border border-line" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/lux/armor.webp" alt="Gauntleted hands buckling engraved black plate armor" width={1200} height={1607} loading="lazy" decoding="async" className="relative aspect-[3/4] w-full object-cover" />
        </div>
      </figure>
    </section>
  );
}

/* ---------------- Game grids ---------------- */

/** One game = one wide featured card; two or three = columns. */
export const gridCols = (n: number) => (n >= 3 ? "lg:grid-cols-3" : n === 2 ? "lg:grid-cols-2" : "mx-auto w-full max-w-3xl lg:grid-cols-1");

/* ---------------- Upcoming matches ---------------- */

export async function UpcomingMatches() {
  const matches = await db.match.findMany({
    where: { isPublic: true, startsAt: { gte: new Date() }, status: { in: ["OPEN", "LOCKED"] } },
    orderBy: { startsAt: "asc" },
    take: 4,
    include: { _count: { select: { signups: { where: { status: { not: "DECLINED" } } } } } },
  });

  return (
    <section className="mx-auto max-w-7xl px-4 py-24 md:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading eyebrow="Schedule" title="Upcoming operations" text="Sieges, scrims, and training nights. Vstroz Legion members sign up from the portal." />
        <ButtonLink href="/schedule" variant="secondary">
          Full schedule <ArrowIcon />
        </ButtonLink>
      </div>

      <ol className="mt-12 divide-y divide-line border-y border-line">
        {matches.length === 0 && <li className="py-10 text-center text-muted">No public matches scheduled yet.</li>}
        {matches.map((m) => {
          const d = m.startsAt;
          return (
            <li key={m.id} className="group grid gap-4 py-6 md:grid-cols-[120px_1fr_auto] md:items-center">
              <div className="flex items-baseline gap-2 md:flex-col md:gap-0">
                <span className="display text-4xl">{d.getUTCDate().toString().padStart(2, "0")}</span>
                <span className="label">{d.toLocaleString("en-US", { month: "short", timeZone: "UTC" })} · {d.toISOString().slice(11, 16)} UTC</span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{MATCH_TYPE_LABEL[m.type as MatchType] ?? m.type}</Badge>
                  <span className="text-xs text-dim">{m.game}</span>
                </div>
                <h3 className="display mt-2 text-2xl transition group-hover:text-accent md:text-3xl">{m.title}</h3>
                {m.description && <p className="mt-1 max-w-2xl text-sm text-muted">{m.description}</p>}
              </div>
              <div className="text-sm text-muted md:text-right">
                <span className="text-text">{m._count.signups}</span>
                {m.maxPlayers ? ` / ${m.maxPlayers}` : ""} signed up
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------------- Milestones ---------------- */

export function Milestones() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-24 md:px-6">
      <SectionHeading eyebrow="History" title="The road so far" />
      <ol className="relative mt-12 border-l border-line pl-8 md:pl-12">
        {milestones.map((m, i) => (
          <li key={m.title} className="relative pb-10 last:pb-0">
            <span className={`absolute -left-[calc(2rem+5px)] top-1.5 h-2.5 w-2.5 rotate-45 md:-left-[calc(3rem+5px)] ${i === milestones.length - 1 ? "bg-accent shadow-glow" : "bg-line-strong"}`} />
            <p className="label">{m.date}</p>
            <h3 className="display mt-1 text-2xl md:text-3xl">{m.title}</h3>
            <p className="mt-1 max-w-xl text-sm text-muted">{m.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------- Join CTA ---------------- */

export function JoinCTA() {
  return (
    <section className="relative isolate overflow-hidden">
      <picture>
        <source media="(max-width: 767px)" srcSet="/images/lux/banner-m.webp" />
        { }
        <img src="/images/lux/banner.webp" alt="" width={2400} height={1029} loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover object-[30%_center]" />
      </picture>
      <div className="photo-scrim photo-scrim-r absolute inset-0 -z-10" />
      <div className="mx-auto flex min-h-[78svh] max-w-7xl items-center px-4 py-28 md:px-6">
        <div className="reveal flex max-w-2xl flex-col items-start gap-10 lg:ml-auto lg:text-right lg:items-end">
          <div>
            <p className="eyebrow lg:justify-end">Recruitment open</p>
            <h2 className="display mt-6 text-5xl md:text-7xl">
              Earn the <span className="display-gold">banner.</span>
            </h2>
            <p className="serif mt-6 text-2xl text-gold-bright md:text-3xl">You do not buy in. You get voted in.</p>
            <p className="mt-5 max-w-xl text-muted lg:ml-auto">
              Create an account and you are a Member of the alliance: pick your games, post content, vote, build your profile. Veteran and Elite
              are voted in by the alliance, and a General has the last say.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/register" size="lg">
              Create account <ArrowIcon />
            </ButtonLink>
            <ButtonLink href="/recruit" size="lg" variant="secondary">
              Requirements
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
