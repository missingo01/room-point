import Link from "next/link";
import { isRealBackend } from "@/lib/backend/config";
import styles from "./info.module.css";

export default function AboutPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">r. <span>roommx</span></Link>
        <nav aria-label="Main navigation">
          <Link href="/listings">Explore stays</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <Link className={styles.signIn} href="/sign-in">Sign in &#8599;</Link>
      </header>

      <section className={styles.hero}>
        <p className={styles.kicker}>ABOUT ROOM POINT · ROOMMX</p>
        <h1>A clearer way to<br /><em>find your next stay.</em></h1>
        <p>
          Room Point, presented as Roommx, is a rental-discovery platform concept
          for students who are relocating for study and need a simpler way to
          explore accommodation around their campus.
        </p>
        <Link className={styles.button} href="/listings">{isRealBackend ? "Explore published stays" : "Explore sample stays"} &#8599;</Link>
      </section>

      <section className={styles.body}>
        <article>
          <span>01 / WHO IT SERVES</span>
          <h2>For students finding a place near campus.</h2>
          <p>
            The platform is designed primarily for students moving to a new
            college or university area. It is intended to help them explore
            PG accommodation, private rooms and whole flats or apartments in
            one place.
          </p>
        </article>
        <article>
          <span>02 / WHAT IT DOES</span>
          <h2>Compare the details that matter.</h2>
          <p>
            Visitors can browse by locality, accommodation type and monthly
            rent, then review details such as deposit, occupancy, meals,
            furnishing, amenities, house rules and stated availability.
            The site supports discovery; it does not take bookings
            or payments.
          </p>
        </article>
        <article>
          <span>03 / TRANSPARENCY</span>
          <h2>Clear about what is and is not verified.</h2>
          <p>
            {isRealBackend ? "Public discovery reads only published listings from the real backend and may have no results. Account access and uploads remain closed. A publication review is not a guarantee of ownership, availability, price or safety. The admin preview is clearly labelled and uses only fictional records." : <>The current website is a demonstration prototype using fictional
            listings and illustrative sample photographs. Properties, owners,
            rent, availability and ownership have not been independently
            verified. A future publication review would not itself prove
            property ownership.</>}
          </p>
        </article>
      </section>

      <footer className={styles.footer}>
        <Link href="/">roommx</Link>
        <nav aria-label="Footer navigation">
          <Link href="/listings">Explore stays</Link>
          <Link href="/contact">Contact / support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Use and safety</Link>
        </nav>
        <span>&#169; Room Point · Roommx {isRealBackend ? "prelaunch" : "prototype"}</span>
      </footer>
    </main>
  );
}
