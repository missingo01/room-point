import Link from "next/link";
import { isRealBackend } from "@/lib/backend/config";
import styles from "../about/info.module.css";

const supportUrl = "https://github.com/missingo01/room-point/issues/new";

export default function ContactPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">r. <span>roommx</span></Link>
        <nav aria-label="Main navigation">
          <Link href="/listings">Explore stays</Link>
          <Link href="/about">About</Link>
        </nav>
        <Link className={styles.signIn} href="/sign-in">Sign in &#8599;</Link>
      </header>

      <section className={styles.hero}>
        <p className={styles.kicker}>CONTACT THE ROOM POINT TEAM</p>
        <h1>Need help or want<br /><em>to share feedback?</em></h1>
        <p>
          Room Point / Roommx is currently {isRealBackend ? "in prelaunch" : "a prototype"}. The project maintainers
          can be contacted through the official public GitHub issue tracker.
          Choose a clear title and describe the website issue or feedback.
        </p>
        <a className={styles.button} href={supportUrl} target="_blank" rel="noopener noreferrer">
          Contact the project team &#8599;
        </a>
        <p className={styles.note}>
          The issue tracker is public. Do not include passwords, one-time codes,
          identity documents, payment details, personal phone numbers, exact
          residential addresses or other private information.
        </p>
      </section>

      <section className={styles.body}>
        <article>
          <span>01 / WEBSITE SUPPORT</span>
          <h2>Report a bug or share feedback.</h2>
          <p>
            Use the issue tracker for website errors, accessibility problems,
            broken links, suggestions or questions about the website. Include
            the page address and steps to reproduce a technical problem, but
            leave out private or identifying information.
          </p>
          <p><a href={supportUrl} target="_blank" rel="noopener noreferrer">Open a support request &#8599;</a></p>
        </article>
        <article>
          <span>02 / PROPERTY ENQUIRIES</span>
          <h2>{isRealBackend ? "Account and enquiry access is closed." : "Sample listings are not available to rent."}</h2>
          <p>
            {isRealBackend ? "Public discovery reads published records from the real backend and may have no listings. The site does not arrange visits, accept applications, process payments or accept new enquiries in this release. The admin preview uses fictional records and cannot change published listings." : <>All property cards and details are fictional demonstration content.
            They do not represent real homes or verified owners. The prototype
            cannot confirm availability, arrange visits, accept applications
            or process payments.</>}
          </p>
        </article>
        <article>
          <span>03 / CONTACT CHANNEL</span>
          <h2>Public project support.</h2>
          <p>
            The GitHub issue tracker is the currently published contact route
            for the project team. A dedicated customer-support email address
            or telephone number is not currently published.
          </p>
          <p><a href="https://github.com/missingo01/room-point" target="_blank" rel="noopener noreferrer">View the Room Point project repository &#8599;</a></p>
        </article>
      </section>

      <footer className={styles.footer}>
        <Link href="/">roommx</Link>
        <nav aria-label="Footer navigation">
          <Link href="/listings">Explore stays</Link>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Use and safety</Link>
        </nav>
        <span>&#169; Room Point · Roommx {isRealBackend ? "prelaunch" : "prototype"}</span>
      </footer>
    </main>
  );
}
