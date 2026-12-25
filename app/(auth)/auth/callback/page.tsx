import Link from "next/link";
import styles from "../../auth.module.css";

export default function AuthCallbackPage() {
  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="auth-callback-title">
        <h1 id="auth-callback-title">Account access opens at launch</h1>
        <Link href="/listings">Browse listings</Link>
      </section>
    </main>
  );
}
