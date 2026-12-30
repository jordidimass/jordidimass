import Light from "@/components/light/Light";
import SightLink from "@/components/ui/SightLink";
import styles from "./home.module.css";

export default function SpectralHome() {
  return (
    <section className={styles.home} data-spectral>
      <Light shape="star" clears="copy" />
      <div className={styles.copy} data-copy>
        <h1 className={`jd-display ${styles.headline}`}>
          <span>my place </span>
          <span>on the </span>
          <span>internet</span>
        </h1>
        <p className={styles.intro}>
          hi, i&apos;m jordi, tech and science lover, living in the hyperreality making web products
          for the real life.
        </p>
        <SightLink href="/craft">see what i make</SightLink>
      </div>
    </section>
  );
}
