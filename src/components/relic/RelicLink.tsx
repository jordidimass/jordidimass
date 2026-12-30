import localFont from "next/font/local";
import Link from "next/link";
import Relic from "./Relic";
import styles from "./relic.module.css";

const tag = localFont({
  src: "../../app/fonts/GeistMonoTag.woff2",
  weight: "300",
  display: "swap",
});

export default function RelicLink({ href, seed = 0, children }: {
  href: string;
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
