import Link from "next/link";
import styles from "./prelaunch-notice.module.css";

export default function PrelaunchNotice({kind}:{kind:"privacy"|"terms"}) {
  return <main className={styles.page}>
    <nav aria-label="Policy navigation"><Link href="/">Roommx</Link><Link href="/listings/">Published stays</Link><Link href="/privacy/">Privacy</Link><Link href="/terms/">Use and safety</Link><Link href="/contact/">Project support</Link></nav>
    <p className={styles.label}>Room Point / Roommx · Prelaunch notice · Updated 1 January 2027</p>
    <h1>{kind==="privacy"?"Privacy in this release":"Use and safety in this release"}</h1>
    <p className={styles.notice}>Public account access and uploads are closed. The admin preview contains fictional records and grants no production access.</p>
    {kind==="privacy"?<>
      <section><h2>What the public site does</h2><p>The site reads currently published listing information from the production API. Search terms such as city, locality and rent appear in the page URL and are sent to that API. Do not put personal or sensitive information into search fields.</p></section>
      <section><h2>Accounts and previews</h2><p>This release does not accept real registrations, passwords, enquiries, reports or photo uploads through the public interface. The administration preview uses fictional records in memory and resets on reload. Explicit demo mode may keep synthetic workflows in the current browser; that state is not a production identity or database record.</p></section>
      <section><h2>Hosting and technical information</h2><p>GitHub Pages serves the static interface and Supabase provides the external API and database. Requests to those services can involve network and device information such as IP address, requested URL and browser details. The application avoids putting credentials, signed media URLs or private message text into its operational logs.</p><p>Read the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub privacy statement</a> and <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer">Supabase privacy policy</a>. Provider notices describe their services; they do not replace the project operator&apos;s responsibilities.</p></section>
      <section><h2>Before account access opens</h2><p>The operator must publish the applicable account-data notice, retention and deletion arrangements, private contact route and any required choices before onboarding real users. Email delivery and real staff provisioning are not active in this release. This notice does not claim that browsing creates a verified account or that provider logs have been erased.</p></section>
    </>:<>
      <section><h2>Current scope</h2><p>This is a free prelaunch rental-discovery interface. Public discovery uses the real backend and may return no published listings. It does not take bookings, accept rent or deposits, arrange visits or process payments. Real account and upload features remain closed.</p></section>
      <section><h2>Listings and review</h2><p>A publication review checks listing content against platform rules. It is not a guarantee of ownership, availability, price, safety or suitability. Confirm current information independently before making a housing or commercial-rental decision.</p></section>
      <section><h2>Administration preview</h2><p>Anyone may explore the clearly labelled synthetic preview. Its simulations do not approve owners, publish listings, grant staff roles or change the live site. Do not treat its sample names, counts or decisions as real platform activity.</p></section>
      <section><h2>Responsible use</h2><p>Do not attempt to access another person&apos;s information, evade authorization, upload harmful material or submit misleading information. Do not post personal documents, exact addresses, credentials or private complaints in public project issues.</p></section>
      <section><h2>Availability and changes</h2><p>Prelaunch features can be unavailable or change while testing continues. A backend error is shown explicitly; production does not switch to fictional listings. Account-related terms and operator support arrangements must be reviewed before real onboarding.</p></section>
    </>}
    <section><h2>Project contact</h2><p>The project is maintained through <a href="https://github.com/missingo01/room-point" target="_blank" rel="noopener noreferrer">missingo01/room-point</a>. The <Link href="/contact/">published project support route</Link> is for non-sensitive technical feedback. A private customer-support address is not yet published; do not place private information in the public issue tracker.</p></section>
  </main>;
}
