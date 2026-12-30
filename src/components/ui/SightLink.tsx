import Link from "next/link";
import styles from "./sight.module.css";

/** The site's one call to action: out of focus at rest, locked on when you mean it. */
export default function SightLink({ href, children }: { href: string; children: React.ReactNode }) {
  const inside = (
    <>
      <span className={styles.sight} aria-hidden="true">
        <i />
      </span>
      <span className={styles.label}>{children}</span>
    </>
  );
  return href.startsWith("/") ? (
    <Link href={href} className={styles.link}>
      {inside}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={styles.link}>
      {inside}
    </a>
  );
}
