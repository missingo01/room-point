"use client";
import { isRealBackend } from "../../../src/lib/backend/config";
import { ApiAccount } from "../../../src/features/workspace/account";
import Link from "next/link";
import styles from "./account.module.css";

const roles = [
  { number: "01", title: "Users", description: "Find a room or home, send rental enquiries and follow owner replies.", primary: "Sign in as a user", primaryHref: "/sign-in", secondary: "Create user account", secondaryHref: "/register/student" },
  { number: "02", title: "Sellers", description: "List residential rooms, PGs, apartments or commercial shops for rent.", primary: "Sign in as a seller", primaryHref: "/sign-in?role=seller", secondary: "Register as a seller", secondaryHref: "/register/owner" },
  { number: "03", title: "Admin", description: "Restricted platform controls for administrators provisioned by the Room Point backend.", primary: "Admin access", primaryHref: "/admin/sign-in", secondary: "No public admin registration", secondaryHref: "" },
];

function DemoAccountChoicePage() {
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand}><span>r.</span> Roommx</Link><Link href="/listings" className={styles.back}>Explore listings â†—</Link></header>
    <section className={styles.intro}><p>ROOM POINT ACCOUNT ACCESS</p><h1>How would you like to continue?</h1><span>Choose the account type that matches how you use Roommx.</span></section>
    <section className={styles.grid} aria-label="Choose account type">
      {roles.map((role) => <article className={styles.card} key={role.title}>
        <span className={styles.number}>{role.number}</span><h2>{role.title}</h2><p>{role.description}</p>
        <Link className={styles.primary} href={role.primaryHref}>{role.primary} <span aria-hidden="true">â†’</span></Link>
        {role.secondaryHref ? <Link className={styles.secondary} href={role.secondaryHref}>{role.secondary} â†—</Link> : <span className={styles.restricted}>{role.secondary}</span>}
      </article>)}
    </section>
    <p className={styles.notice}><b>Admin security:</b> Admin identities will be created and assigned the admin role from the backend only. There will be no admin sign-up form, admin self-registration, or user/seller option to upgrade themselves to admin. This admin access route remains disabled until backend authentication and authorization are deployed.</p>
    <footer className={styles.footer}><span>Â© Roommx Â· Prototype</span><Link href="/">Back to home</Link></footer>
  </main>;
}

export default function AccountChoicePage(){return isRealBackend?<ApiAccount/>:<DemoAccountChoicePage/>;}
