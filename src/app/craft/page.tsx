import type { Metadata } from "next";
import { CHAPTERS, landing, type Project } from "@/config/craft";
import CraftIndex from "./CraftIndex";
import styles from "./craft.module.css";

const DESCRIPTION = "Stores, products and sites Jordi Dimas has built, or had a hand in.";

export const metadata: Metadata = {
  title: "Craft",
  description: DESCRIPTION,
  openGraph: { title: "Craft | Jordi Dimas", description: DESCRIPTION, url: "https://www.jordidimass.com/craft" },
  alternates: { canonical: "https://www.jordidimass.com/craft" },
};

function Row({ project }: { project: Project }) {
  return (
    <li>
      <details id={project.slug} name="craft" className={styles.row} data-landing={landing(project)}>
        <summary className={styles.head}>
          <h3 className={`jd-display ${styles.name}`}>{project.name}</h3>
          <span className={styles.kind}>{project.kind}</span>
          <span className={styles.mark} aria-hidden="true" />
        </summary>
        <div className={styles.body}>
          <div className={styles.words}>
            <p className={styles.what}>{project.what}</p>
            <dl className={styles.facts}>
              <dt>my part</dt>
              <dd>{project.part}</dd>
              <dt>made with</dt>
              <dd>{project.made.join(", ")}</dd>
            </dl>
            <p className={styles.doors}>
              {project.href && (
                <a href={project.href} target="_blank" rel="noopener noreferrer">
                  visit<span className="sr-only"> {project.name}</span>
                </a>
              )}
              {project.source && (
                <a href={project.source} target="_blank" rel="noopener noreferrer">
                  source<span className="sr-only"> of {project.name}</span>
                </a>
              )}
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and only fetched once open */}
          <img
            src={landing(project)}
            alt={`${project.name}, landing page`}
            width={960}
            height={540}
            loading="lazy"
            decoding="async"
            className={styles.landing}
          />
        </div>
      </details>
    </li>
  );
}

export default function CraftPage() {
  return (
    <div className="jd-page min-h-dvh">
      <h1 className="jd-display jd-page-title jd-focus">craft</h1>
      <CraftIndex>
        {CHAPTERS.map((chapter) => (
          <section key={chapter.name} className={styles.chapter}>
            <h2 className={styles.label}>{chapter.name}</h2>
            <ul className="jd-dim-list">
              {chapter.projects.map((project) => (
                <Row key={project.slug} project={project} />
              ))}
            </ul>
          </section>
        ))}
      </CraftIndex>
    </div>
  );
}
