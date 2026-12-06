import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PROFILE_BREADCRUMBS, BREADCRUMB_LABEL } from "@/content/breadcrumbs";
import { Container } from "@/components/ui/Container";
import { FOUNDER_PROFILE as copy, TEAM, TEAM_STORY } from "@/content/team";
import type { BlogPost } from "@/lib/blog";
import neutral from "@/components/ui/Neutral.module.css";
import styles from "./FounderProfile.module.css";

interface Props { posts: BlogPost[]; }

export function FounderProfile({ posts }: Props) {
  const founder = TEAM.find(member => member.id === TEAM_STORY.founderId)!;
  return (
    <article className={styles.page} aria-labelledby="profile-name">
      <Container size="reading">
        <header className={styles.header}>
          <Breadcrumbs items={PROFILE_BREADCRUMBS} label={BREADCRUMB_LABEL} />
          <p className={styles.kicker}>{copy.role}</p>
          <h1 id="profile-name" className={styles.title}>{founder.name}</h1>
          {copy.paragraphs.map(paragraph => <p className={styles.body} key={paragraph}>{paragraph}</p>)}
          <p className={styles.kicker}>{copy.updatedLabel} <time dateTime={copy.updatedDate}>{new Date(copy.updatedDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time></p>
        </header>
        <section className={styles.section} aria-labelledby="profile-engineering">
          <h2 id="profile-engineering" className={styles.heading}>{copy.engineeringTitle}</h2>
          <ul>{copy.projects.map(project => <li className={styles.post} key={project.name}>
            <h3 className={styles.projectTitle}>{project.name}</h3>
            <p className={styles.body}>{project.body}</p>
            {"link" in project && <a href={project.link.href} className={neutral.textLink}>{project.link.label}<span aria-hidden="true"> ↗</span></a>}
          </li>)}</ul>
          <div className={styles.post}>
            <h3 className={styles.projectTitle}>{copy.learningTitle}</h3>
            <p className={styles.body}>{copy.learningBody}</p>
          </div>
          <div className={styles.post}>
            <h3 className={styles.projectTitle}>{copy.skillsTitle}</h3>
            <p className={styles.body}>{copy.skillsBody}</p>
          </div>
          <a href={copy.technicalContact.href} className={neutral.textLink}>{copy.technicalContact.label}<span aria-hidden="true"> ↗</span></a>
        </section>
        <section className={styles.section} aria-labelledby="profile-record">
          <h2 id="profile-record" className={styles.heading}>{copy.recordTitle}</h2>
          <p className={styles.body}>{copy.recordBody}</p>
          <Link href={copy.recordLink.href} className={neutral.textLink}>{copy.recordLink.label}<span aria-hidden="true"> →</span></Link>
        </section>
        <section className={styles.section} aria-labelledby="profile-work">
          <h2 id="profile-work" className={styles.heading}>{copy.workTitle}</h2>
          <p className={styles.body}>{copy.workBody}</p>
          <ul>{copy.work.map(work => <li className={styles.post} key={work.href}>
            <h3><Link href={work.href} className={neutral.textLink}>{work.name}<span aria-hidden="true"> →</span></Link></h3>
            <p className={styles.body}>{work.detail}</p>
          </li>)}</ul>
        </section>
        <section className={styles.section} aria-labelledby="profile-approach">
          <h2 id="profile-approach" className={styles.heading}>{copy.approachTitle}</h2>
          <p className={styles.body}>{copy.approachBody}</p>
        </section>
        {posts.length > 0 && <section className={styles.section} aria-labelledby="profile-writing">
          <h2 id="profile-writing" className={styles.heading}>{copy.writingTitle}</h2>
          <ul>{posts.map(post => <li className={styles.post} key={post.slug}>
            <time className={styles.kicker} dateTime={post.pubDate.toISOString()}>{post.pubDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time>
            <h3><Link href={`/blog/${post.slug}`} className={neutral.textLink}>{post.title}<span aria-hidden="true"> →</span></Link></h3>
            <p className={styles.body}>{post.description}</p>
          </li>)}</ul>
        </section>}
        <section className={styles.section} aria-labelledby="profile-contact">
          <h2 id="profile-contact" className={styles.heading}>{copy.contactTitle}</h2>
          <p className={styles.body}>{copy.contactBody}</p>
          <Link href={copy.contact.href} className={neutral.textLink}>{copy.contact.label}<span aria-hidden="true"> →</span></Link>
        </section>
        <section className={styles.section} aria-labelledby="profile-elsewhere">
          <h2 id="profile-elsewhere" className={styles.heading}>{copy.profilesTitle}</h2>
          <ul className={styles.links}>{copy.profiles.map(profile => <li key={profile.href}>
            <a href={profile.href} rel="me" className={neutral.textLink}>{profile.label}<span aria-hidden="true"> ↗</span></a>
          </li>)}</ul>
        </section>
      </Container>
    </article>
  );
}
