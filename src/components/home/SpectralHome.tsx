import Light from "@/components/light/Light";
import RelicLink from "@/components/relic/RelicLink";
import styles from "./home.module.css";

export default function SpectralHome() {
  return (
    <section className={styles.home} data-spectral>
      <Light shape="star" />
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
        <RelicLink href="/craft">see what i make</RelicLink>
      </div>
    </section>
  );
}
