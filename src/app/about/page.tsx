import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Light from "@/components/light/Light";
import Legacy from "@/components/legacy/Legacy";
import RelicLink from "@/components/relic/RelicLink";
import { profileData } from "@/config/profile";
import styles from "./about.module.css";

const DESCRIPTION = "Who Jordi Dimas is, what he works with, and where to find him.";

export const metadata: Metadata = {
  title: "About",
  description: DESCRIPTION,
  openGraph: { title: "About | Jordi Dimas", description: DESCRIPTION, url: "https://www.jordidimass.com/about" },
  alternates: { canonical: "https://www.jordidimass.com/about" },
};

const TOOLKIT = ["typescript", "rust", "react", "next.js", "node.js", "aws", "gcp", "shadcn/ui", "git"];

export default function AboutPage() {
  return (
    <>
      <div data-spectral>
        <section className={styles.opening}>
          <Light shape="mark" />
          <div className={styles.copy} data-copy>
            <h1 className={`jd-display jd-focus ${styles.name}`}>jordi dimas</h1>
            <p className={styles.lead}>
              software developer with a deep fascination for physics, systems theory, and the
              intricate world of computer science.
            </p>
            <RelicLink href={profileData.meeting} seed={0.37}>book a meeting</RelicLink>
          </div>
        </section>

        <section className={styles.row}>
          <h2>philosophy</h2>
          <p className={styles.statement}>
            i believe in the power of continuous learning and the beauty of elegant solutions. every
            line of code is an opportunity to create something meaningful, and every project is a
            chance to push the boundaries of what&apos;s possible.
          </p>
        </section>

        <section className={styles.row}>
          <h2>toolkit</h2>
          <ul className={styles.toolkit}>
            {TOOLKIT.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </section>

        <section className={styles.row} id="find-me">
          <h2>find me</h2>
          <div className={styles.places}>
            <ul className="jd-dim-list">
              {profileData.socials.map((place) => (
                <li key={place.href}>
                  <a href={place.href} target="_blank" rel="noopener noreferrer" className="jd-display">
                    {place.title.toLowerCase()}
                  </a>
                </li>
              ))}
            </ul>
            <ul className={`jd-dim-list ${styles.elsewhere}`}>
              {profileData.links.map((place) => (
                <li key={place.href}>
                  <a href={place.href} target="_blank" rel="noopener noreferrer" className="jd-roll-link">
                    <span className="jd-roll">
                      <span data-label={place.title.toLowerCase()}>{place.title.toLowerCase()}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/matrix" className={styles.portrait} aria-label="enter the matrix">
            <Image src={profileData.avatar} alt="" width={96} height={96} unoptimized />
          </Link>
        </section>
      </div>
      <Legacy page="about" />
    </>
  );
}
