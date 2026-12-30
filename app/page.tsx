"use client";

import Image from "../src/features/media/listing-image";
import Link from "next/link";
import styles from "./home.module.css";
import { backendMode } from "../src/lib/backend/config";
import PublicHome from "../src/features/discovery/public-home";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const withBasePath = (path: string) => basePath + path;

const featured = [
  {
    slug: "sunrise-girls-pg-shastri-nagar",
    title: "Sunrise Girls PG",
    type: "PG",
    locality: "Shastri Nagar",
    rent: "₹6,500",
    image: "/images/room-pg.svg",
    alt: "Illustration of a furnished PG bedroom",
    note: "Meals included",
  },
  {
    slug: "bright-private-room-pallavpuram",
    title: "Bright private room",
    type: "Private room",
    locality: "Pallavpuram",
    rent: "₹4,800",
    image: "/images/room-private.svg",
    alt: "Illustration of a private bedroom",
    note: "Semi-furnished",
  },
  {
    slug: "two-bedroom-flat-modipuram",
    title: "2 BHK near campus",
    type: "Apartment",
    locality: "Modipuram",
    rent: "₹10,500",
    image: "/images/room-apartment.svg",
    alt: "Illustration of an apartment living room",
    note: "Whole apartment",
  },
];

const categories = [
  { type: "PG", title: "Paying guest", copy: "A convenient stay with essentials close to campus.", image: "/images/room-pg.svg", alt: "PG bedroom illustration" },
  { type: "Private room", title: "Private rooms", copy: "Your own room, with the flexibility you need.", image: "/images/room-private.svg", alt: "Private room illustration" },
  { type: "Apartment", title: "Flats & apartments", copy: "More space for shared or independent living.", image: "/images/room-apartment.svg", alt: "Apartment illustration" },
  { type: "Shop", title: "Shops & commercial spaces", copy: "Find a storefront, commercial unit or workspace for your business.", image: "/images/shop-front.svg", alt: "Illustrative commercial shop frontage" },
];

function SearchForm() {
  return (
    <form className={styles.searchForm} action={withBasePath("/listings")} method="get">
      <label className={styles.searchField}>
        <span>Where do you want to stay?</span>
        <input name="locality" list="meerut-localities" defaultValue="All localities" />
        <datalist id="meerut-localities">
          <option value="All localities" />
          <option value="Shastri Nagar" />
          <option value="Pallavpuram" />
          <option value="Modipuram" />
          <option value="Daurli" />
        </datalist>
      </label>
      <label className={styles.searchField}>
        <span>Monthly rent</span>
        <select name="maxRent" defaultValue="15000">
          <option value="5000">Up to ₹5,000</option>
          <option value="7500">Up to ₹7,500</option>
          <option value="10000">Up to ₹10,000</option>
          <option value="15000">Up to ₹15,000</option>
          <option value="25000">Up to ₹25,000</option>
        </select>
      </label>
      <label className={styles.searchField}>
        <span>Accommodation</span>
        <select name="type" defaultValue="All stays">
          <option value="All stays">Any type</option>
          <option value="PG">PG</option>
          <option value="Private room">Private room</option>
          <option value="Apartment">Whole flat / apartment</option>
        </select>
      </label>
      <button className={styles.searchButton} type="submit">Explore stays <span aria-hidden="true">↗</span></button>
    </form>
  );
}

export default function HomePage() {
  return backendMode === "mock" ? <DemoHomePage/> : <PublicHome/>;
}

function DemoHomePage() {
  return (
    <main className={styles.home} data-demo-mode="true">
      <p className={styles.demoDisclaimer} role="note">Demo mode · All property listings shown here are fictional.</p>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Roommx home">
          <span className={styles.brandMark} data-site-logo aria-hidden="true"><i /><i /><i /></span>
          <span data-site-name>Roommx</span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href={withBasePath("/listings")}>Rooms for rent</a>
          <a href={withBasePath("/shops")}>Shops for rent</a>
          <a href="#how-it-works">How it works</a>
          <a href="#why-roommx">Why Roommx</a>
        </nav>
        <div className={styles.headerActions}>
          <a className={styles.ownerLink} href={withBasePath("/account")}>List your property</a>
          <a className={styles.signIn} href={withBasePath("/account")}>Account</a>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1>Find a place to live<br />near campus.</h1>
          <p className={styles.intro}>Roommx helps students compare PGs, private rooms and apartments around IIMT University, then send an enquiry to the owner.</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href={withBasePath("/listings")}>Explore rooms <span aria-hidden="true">↗</span></a>
            <a className={styles.textButton} href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div className={styles.heroVisual} aria-label="Illustration of a welcoming rental room">
          <div className={styles.visualLabel}>A PLACE TO CALL YOUR OWN</div>
          <div className={styles.visualImage}><Image src={withBasePath("/images/room-apartment.svg")} alt="Illustrated warm and furnished living space" width={720} height={440} priority /></div>
          <div className={styles.floatingCard}><span className={styles.floatingIcon}>⌂</span><span><strong>Find your kind of stay</strong><small>PGs · Rooms · Apartments</small></span></div>
          <span className={styles.visualDot} />
        </div>
        <div className={styles.heroBottom}>ROOMMX <span>·</span> MADE FOR STUDENT LIVING</div>
      </section>

      <section className={styles.searchSection} aria-labelledby="search-title">
        <div className={styles.searchIntro}><p className={styles.eyebrow}>START YOUR SEARCH</p><h2 id="search-title">Find a stay that fits.</h2></div>
        <SearchForm />
      </section>

      <section className={styles.featuredSection} aria-labelledby="featured-title">
        <div className={styles.sectionHead}>
          <div><p className={styles.eyebrow}>A FEW PLACES TO EXPLORE</p><h2 id="featured-title">Featured stays<span>.</span></h2><p>Explore a sample of the kinds of stays you can discover on Roommx.</p></div>
          <a className={styles.arrowLink} href={withBasePath("/listings")}>Explore all stays <span aria-hidden="true">↗</span></a>
        </div>
        <div className={styles.featuredGrid}>
          {featured.map((item) => (
            <article className={styles.propertyCard} key={item.slug}>
              <a className={styles.propertyImage} href={withBasePath("/listings/" + item.slug)} aria-label={"View " + item.title}>
                <Image src={withBasePath(item.image)} alt={item.alt} width={720} height={440} />
                <span className={styles.imageTag}>DEMO LISTING</span><span className={styles.imageArrow}>↗</span>
              </a>
              <div className={styles.propertyBody}>
                <div className={styles.propertyMeta}><span>{item.type}</span><span>{item.locality}, Meerut</span></div>
                <h3><a href={withBasePath("/listings/" + item.slug)}>{item.title}</a></h3>
                <div className={styles.propertyBottom}><strong>{item.rent}<small> / month</small></strong><span>{item.note}</span></div>
                <a className={styles.viewLink} href={withBasePath("/listings/" + item.slug)}>View property <span aria-hidden="true">→</span></a>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.demoDisclaimer}>Prototype preview: these are fictional sample listings, not verified or available rental properties.</p>
      </section>

      <section className={styles.categorySection} aria-labelledby="category-title">
        <div className={styles.sectionHead}>
          <div><p className={styles.eyebrow}>CHOOSE YOUR KIND OF STAY</p><h2 id="category-title">Space for every plan<span>.</span></h2><p>Find residential accommodation or a separate commercial space for your business.</p></div>
        </div>
        <div className={styles.categoryGrid}>
          {categories.map((item, index) => (
            <a className={styles.categoryCard} href={withBasePath(item.type === "Shop" ? "/shops" : "/listings?type=" + encodeURIComponent(item.type))} key={item.type}>
              <div className={styles.categoryImage}><Image src={withBasePath(item.image)} alt={item.alt} width={720} height={440} /></div>
              <div className={styles.categoryText}><span>0{index + 1} / ACCOMMODATION</span><h3>{item.title}</h3><p>{item.copy}</p><b>Explore {item.type === "Apartment" ? "apartments" : item.type === "Shop" ? "commercial spaces" : item.type.toLowerCase()} <i aria-hidden="true">↗</i></b></div>
            </a>
          ))}
        </div>
      </section>

      <section className={styles.howSection} id="how-it-works" aria-labelledby="how-title">
        <div className={styles.howIntro}><p className={styles.eyebrow}>SIMPLE BY DESIGN</p><h2 id="how-title">A clearer path<br />to your next stay.</h2><p>Roommx brings discovery and enquiries into one straightforward journey.</p><a className={styles.arrowLink} href={withBasePath("/listings")}>Start exploring <span aria-hidden="true">↗</span></a></div>
        <div className={styles.steps}>
          <article><span>01</span><div><h3>Discover</h3><p>Browse PGs, private rooms and apartments. Narrow your search by locality, rent and stay type.</p></div></article>
          <article><span>02</span><div><h3>Find your fit</h3><p>Open a listing to review its details and decide whether it suits your needs.</p></div></article>
          <article><span>03</span><div><h3>Enquire</h3><p>Sign in to send an enquiry to the property owner and keep track of their response.</p></div></article>
        </div>
      </section>

      <section className={styles.whySection} id="why-roommx" aria-labelledby="why-title">
        <div className={styles.whyHeading}><p className={styles.eyebrow}>WHY ROOMMX</p><h2>Less searching.<br /><span>More certainty.</span></h2></div>
        <div className={styles.whyGrid}>
          <article><span>01</span><h3>Made for campus life</h3><p>Begin with student-relevant localities around the IIMT University area.</p></article>
          <article><span>02</span><h3>Choices that make sense</h3><p>Compare PGs, private rooms and whole apartments in one place.</p></article>
          <article><span>03</span><h3>Clear monthly costs</h3><p>See the listed rent and deposit information while exploring a stay.</p></article>
          <article><span>04</span><h3>Moderated before publishing</h3><p>Listings are intended to pass a review before appearing publicly. Review does not mean ownership is independently verified.</p></article>
        </div>
      </section>

      <section className={styles.ownerSection} id="owner">
        <div><p className={styles.eyebrow}>HAVE A SPACE TO SHARE?</p><h2>Put your property<br /><span>in the right place.</span></h2><p>List a PG, private room, apartment or commercial shop in its own rental category.</p></div>
        <a className={styles.ownerButton} href={withBasePath("/account")}>List your property <span aria-hidden="true">↗</span></a>
        <span className={styles.ownerDecoration} aria-hidden="true">r.</span>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerTop}>
          <Link className={styles.brand} href="/" aria-label="Roommx home"><span className={styles.brandMark}><i /><i /><i /></span><span>room<span>mx</span></span></Link>
          <p data-site-tagline>Find your place. Make it yours.</p>
          <a className={styles.footerExplore} href={withBasePath("/listings")}>Explore stays ↗</a>
        </div>
        <div className={styles.footerBottom}><span>© Roommx · Prototype</span><nav aria-label="Footer navigation"><a href={withBasePath("/listings")}>Rooms for rent</a><a href={withBasePath("/shops")}>Shops for rent</a><a href={withBasePath("/about")}>About Roommx</a><a href={withBasePath("/contact")}>Contact / support</a><a href={withBasePath("/owner/listings")}>List property</a><a href={withBasePath("/account")}>Account</a></nav><span>Meerut, Uttar Pradesh</span></div>
        <p className={styles.footerNote}>Demonstration prototype only. Sample listings are fictional. No rental availability, ownership or property details have been verified.</p>
      </footer>
    </main>
  );
}
