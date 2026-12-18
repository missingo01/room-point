import Link from "next/link";
import styles from "./admin.module.css";

export default function AdminPage() {
  return <main className={styles.loginPage}><section className={styles.loginCard}>
    <Link href="/" className={styles.brand}><b>r.</b><span>Roommx <small>ADMIN CONSOLE</small></span></Link>
    <p className={styles.eyebrow}>RESTRICTED AREA</p><h1>Admin console is not enabled</h1>
    <p className={styles.sub}>The previous browser-only demo console has been disabled. Admin settings and seller decisions must be protected by backend authentication and server-side role checks before this dashboard can be opened.</p>
    <div className={styles.warning}><b>Access control requirement</b><span>Only Google identities explicitly provisioned as administrators in the backend will be allowed. The browser cannot register an administrator or assign an admin role.</span></div>
    <Link className={styles.back} href="/account">← Back to account options</Link>
  </section></main>;
}
