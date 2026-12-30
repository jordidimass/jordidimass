import type { Metadata } from "next";
import SightLink from "@/components/ui/SightLink";
import { PROJECTS } from "@/config/craft";
import CraftLight from "./CraftLight";
import styles from "./craft.module.css";

const DESCRIPTION = "Things Jordi Dimas has built, or had a hand in.";

export const metadata: Metadata = {
  title: "Craft",
  description: DESCRIPTION,
  openGraph: { title: "Craft | Jordi Dimas", description: DESCRIPTION, url: "https://www.jordidimass.com/craft" },
  alternates: { canonical: "https://www.jordidimass.com/craft" },
};

export default function CraftPage() {
  return (
    <div className={styles.craft}>
      <CraftLight />

      <header className={styles.plate} data-shape="star">
        <h1 className={`jd-display jd-focus ${styles.title}`}>craft</h1>
        <p className={styles.what}>things i&apos;ve built, or had a hand in.</p>
        <ul className={`jd-dim-list ${styles.index}`}>
          {PROJECTS.map((project) => (
            <li key={project.slug}>
              <a href={`#${project.slug}`}>{project.name}</a>
            </li>
          ))}
        </ul>
      </header>

      {PROJECTS.map((project) => (
        <article key={project.slug} id={project.slug} className={styles.plate} data-shape={project.shape}>
          <h2 className={`jd-display ${styles.name}`}>{project.name}</h2>
          <p className={styles.what}>{project.what}</p>
          <dl className={styles.facts}>
            <dt>my part</dt>
            <dd>{project.part}</dd>
            <dt>made with</dt>
            <dd>{project.made.join(", ")}</dd>
          </dl>
          <div className={styles.doors}>
            <SightLink href={project.href}>{project.source ? `visit ${project.name}` : "read the source"}</SightLink>
            {project.source && (
              <a href={project.source} target="_blank" rel="noopener noreferrer" className={styles.source}>
                source<span className="sr-only"> of {project.name}</span>
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
