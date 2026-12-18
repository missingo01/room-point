import Link from "next/link";
import styles from "../admin.module.css";

export default function AdminSignInPage() {
  return <main className={styles.loginPage}><section className={styles.loginCard}>
    <Link href="/" className={styles.brand}><b>r.</b><span>Roommx <small>ADMIN ACCESS</small></span></Link>
    <p className={styles.eyebrow}>INVITATION ONLY</p><h1>Administrator access</h1>
    <p className={styles.sub}>Admin sign-in will be enabled after the authentication backend is configured and the owner-provided Google account is provisioned with the admin role.</p>
    <div className={styles.warning}><b>No public admin registration</b><span>There is no admin sign-up form. Admin identities can only be created by an authorized backend provisioning process. A normal user or seller account cannot grant itself admin access.</span></div>
    <p className={styles.sub}>This route is intentionally inactive in the current static prototype. No Google login is simulated and no admin session is created.</p>
    <Link className={styles.back} href="/account">← Back to account options</Link>
  </section></main>;
}
