import { site } from "@/lib/site";
import { ButtonLink } from "@/components/ui";
import { ArrowIcon, DiscordIcon } from "./Icons";

/** Short welcome right under the hero: who we are and the two ways in, set beside the raven. */
export function Welcome() {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 md:px-6 md:py-32 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
      <figure className="reveal relative mx-auto w-full max-w-md lg:max-w-none">
        <div className="absolute -inset-3 border border-line" aria-hidden />
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/lux/raven-m.webp" />
          { }
          <img src="/images/lux/raven.webp" alt="A black raven perched on the crossguard of a silver sword" width={1200} height={1500} loading="lazy" decoding="async" className="relative aspect-[4/5] w-full object-cover" />
        </picture>
        <figcaption className="label absolute -bottom-8 left-0">The raven of the crest</figcaption>
      </figure>

      <div className="reveal">
        <p className="eyebrow">Welcome</p>
        <h2 className="display mt-6 text-4xl md:text-6xl">Glad you found us.</h2>
        <p className="serif mt-6 text-2xl leading-snug text-gold-bright md:text-3xl">A group of friends who never stopped playing together.</p>
        <p className="mt-6 max-w-xl leading-relaxed text-muted">
          {site.name} grew into a community across a bunch of games. If you&apos;re in our Discord, you&apos;re already part of it. Make an account here to become a
          Member, pick the games you play, and come find a squad.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-5">
          <ButtonLink href="/register" size="lg">
            Join the alliance <ArrowIcon />
          </ButtonLink>
          <ButtonLink href={site.discordInvite} variant="secondary" size="lg">
            <DiscordIcon className="h-4 w-4" /> Discord
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
