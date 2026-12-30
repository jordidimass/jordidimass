import localFont from "next/font/local";
import Link from "next/link";
import Relic from "./Relic";
import styles from "./relic.module.css";

/** Geist Mono at its thin end. Declared here so only pages with a specimen load it. */
const tag = localFont({
  src: "../../app/fonts/GeistMonoTag.woff2",
  weight: "300",
  display: "swap",
});

/** The site's one call to action: a specimen and its name. */
export default function RelicLink({ href, seed = 0, children }: {
  href: string;
  /** Grows the frost somewhere else. */
  seed?: number;
  children: React.ReactNode;
}) {
  const inside = (
    <>
      <Relic seed={seed} />
      <span className={`${tag.className} ${styles.name}`}>{children}</span>
    </>
  );
  return href.startsWith("/") ? (
    <Link href={href} className={styles.link}>{inside}</Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={styles.link}>{inside}</a>
  );
}
