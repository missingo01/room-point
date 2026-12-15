"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import styles from "./listings.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const withBasePath = (path: string) => `${basePath}${path}`;

type ListingType = "PG" | "Private room" | "Apartment";
type Listing = {
  id: number;
  slug: string;
  title: string;
  type: ListingType;
  locality: string;
  rent: number;
  deposit: number;
  image: string;
  imageAlt: string;
  badges: string[];
  meals: boolean;
  furnishing: string;
  available: string;
  featured?: boolean;
};

const listings: Listing[] = [
  {
    id: 1,
    slug: "sunrise-girls-pg-shastri-nagar",
    title: "Sunrise Girls PG",
    type: "PG",
    locality: "Shastri Nagar",
    rent: 6500,
    deposit: 3000,
    image: "/images/room-pg.svg",
    imageAlt: "Illustration of a bright, furnished PG bedroom",
    badges: ["Girls only", "Wi-Fi"],
    meals: true,
    furnishing: "Fully furnished",
    available: "Available now",
    featured: true,
  },
  {
    id: 2,
    slug: "bright-private-room-pallavpuram",
    title: "Bright private room",
    type: "Private room",
    locality: "Pallavpuram",
    rent: 4800,
    deposit: 2500,
    image: "/images/room-private.svg",
    imageAlt: "Illustration of a neat private bedroom",
    badges: ["Attached balcony", "Wi-Fi"],
    meals: false,
    furnishing: "Semi-furnished",
    available: "Available from 1 Jan",
  },
  {
    id: 3,
    slug: "two-bedroom-flat-modipuram",
    title: "2 BHK near campus",
    type: "Apartment",
    locality: "Modipuram",
    rent: 10500,
    deposit: 10000,
    image: "/images/room-apartment.svg",
    imageAlt: "Illustration of a spacious apartment living room",
    badges: ["2 bedrooms", "Parking"],
    meals: false,
    furnishing: "Unfurnished",
    available: "Available now",
  },
  {
    id: 4,
    slug: "campus-corner-pg-daurli",
    title: "Campus Corner PG",
    type: "PG",
    locality: "Daurli",
    rent: 7200,
    deposit: 4000,
    image: "/images/room-pg.svg",
    imageAlt: "Illustration of a comfortable PG bedroom",
    badges: ["Study desk", "Meals"],
    meals: true,
    furnishing: "Fully furnished",
    available: "Available now",
  },
  {
    id: 5,
    slug: "quiet-room-shastri-nagar",
    title: "Quiet room for students",
    type: "Private room",
    locality: "Shastri Nagar",
    rent: 5500,
    deposit: 3000,
    image: "/images/room-private.svg",
    imageAlt: "Illustration of a simple private bedroom",
    badges: ["Study desk", "Wardrobe"],
    meals: false,
    furnishing: "Semi-furnished",
    available: "Available from 5 Jan",
  },
  {
    id: 6,
    slug: "family-flat-pallavpuram",
    title: "Spacious 2 BHK flat",
    type: "Apartment",
    locality: "Pallavpuram",
    rent: 12000,
    deposit: 12000,
    image: "/images/room-apartment.svg",
    imageAlt: "Illustration of a spacious apartment",
    badges: ["Balcony", "Two bathrooms"],
    meals: false,
    furnishing: "Semi-furnished",
    available: "Available now",
  },
];

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

function ListingsContent() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [locality, setLocality] = useState(searchParams.get("locality") ?? "All localities");
  const [type, setType] = useState(searchParams.get("type") ?? "All stays");
  const [maxRent, setMaxRent] = useState(searchParams.get("maxRent") ?? "15000");
  const [mealsOnly, setMealsOnly] = useState(searchParams.get("meals") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const firstSync = useRef(true);

  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (locality !== "All localities") params.set("locality", locality);
    if (type !== "All stays") params.set("type", type);
    if (maxRent !== "15000") params.set("maxRent", maxRent);
    if (mealsOnly) params.set("meals", "true");
    if (sort !== "recommended") params.set("sort", sort);
    const query = params.toString();
    window.history.replaceState(null, "", withBasePath(query ? "/listings?" + query : "/listings"));
  }, [search, locality, type, maxRent, mealsOnly, sort]);

  const visibleListings = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const result = listings.filter((listing) => {
      const matchesSearch =
        !normalizedSearch ||
        listing.title.toLowerCase().includes(normalizedSearch) ||
        listing.locality.toLowerCase().includes(normalizedSearch) ||
        listing.type.toLowerCase().includes(normalizedSearch);
      const matchesLocality =
        locality === "All localities" || listing.locality === locality;
      const matchesType = type === "All stays" || listing.type === type;
      const matchesRent = listing.rent <= Number(maxRent || 0);
      const matchesMeals = !mealsOnly || listing.meals;
      return matchesSearch && matchesLocality && matchesType && matchesRent && matchesMeals;
    });

    if (sort === "rent-low") result.sort((a, b) => a.rent - b.rent);
    if (sort === "rent-high") result.sort((a, b) => b.rent - a.rent);
    if (sort === "newest") result.sort((a, b) => b.id - a.id);
    return result;
  }, [search, locality, type, maxRent, mealsOnly, sort]);

  function clearFilters() {
    setSearch("");
    setLocality("All localities");
    setType("All stays");
    setMaxRent("15000");
    setMealsOnly(false);
    setSort("recommended");
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href={withBasePath("/listings")} aria-label="Room Point home">
          <span className={styles.brandMark}>r.</span>
          <span>room<span className={styles.brandAccent}>point</span></span>
        </a>
        <nav className={styles.nav} aria-label="Main navigation">
          <a className={styles.navActive} href={withBasePath("/listings")}>Find a stay</a>
          <a href={withBasePath("/owner/listings")}>List your property</a>
        </nav>
        <a className={styles.signIn} href={withBasePath("/sign-in")}>Sign in <span aria-hidden="true">↗</span></a>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.eyebrow}><span /> ROOM POINT · MEERUT</p>
          <h1>Find a place that<br /><em>feels like yours.</em></h1>
          <p className={styles.heroCopy}>
            Student-friendly PGs, rooms and flats around IIMT University.
            Find your next stay without the guesswork.
          </p>
          <div className={styles.searchBar}>
            <span className={styles.searchIcon} aria-hidden="true">⌕</span>
            <label className={styles.srOnly} htmlFor="listing-search">Search by property or locality</label>
            <input
              id="listing-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search locality, PG or room..."
            />
            <button type="button" onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" })}>
              Search stays <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className={styles.heroMeta}>
            <span><b>01</b> Campus-first discovery</span>
            <span><b>02</b> Clear monthly rent</span>
            <span><b>03</b> Reviewed listings</span>
          </div>
        </div>
        <div className={styles.heroOrb} aria-hidden="true">
          <div className={styles.orbCard}>
            <div className={styles.orbWindow}><span /><span /><span /></div>
            <div className={styles.orbRoom}>
              <div className={styles.orbSun} />
              <div className={styles.orbBed}><i /><b /></div>
              <div className={styles.orbPlant}>✳</div>
            </div>
            <div className={styles.orbCaption}><span>YOUR NEXT CHAPTER</span><b>Starts here.</b></div>
          </div>
          <div className={styles.orbNote}><span>⌂</span> Made for student living</div>
        </div>
      </section>

      <section className={styles.resultsSection} id="results">
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.sectionKicker}>EXPLORE MEERUT</p>
            <h2>Stays worth coming home to<span>.</span></h2>
            <p className={styles.sectionSub}>Thoughtfully listed places around your campus.</p>
          </div>
          <div className={styles.resultCount}><strong>{visibleListings.length.toString().padStart(2, "0")}</strong><span>places to explore</span></div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.typeTabs} role="group" aria-label="Filter by stay type">
            {["All stays", "PG", "Private room", "Apartment"].map((item) => (
              <button
                key={item}
                type="button"
                className={type === item ? styles.tabActive : ""}
                aria-pressed={type === item}
                onClick={() => setType(item)}
              >{item}</button>
            ))}
          </div>
          <button className={styles.filterToggle} type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>
            <span aria-hidden="true">☷</span> Filters
          </button>
          <label className={styles.sortLabel}>
            <span>Sort by</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort listings">
              <option value="recommended">Recommended</option>
              <option value="newest">Recently added</option>
              <option value="rent-low">Rent: low to high</option>
              <option value="rent-high">Rent: high to low</option>
            </select>
          </label>
        </div>

        {filtersOpen && (
          <div className={styles.filterPanel}>
            <label>Locality
              <select value={locality} onChange={(event) => setLocality(event.target.value)}>
                <option>All localities</option>
                <option>Shastri Nagar</option>
                <option>Pallavpuram</option>
                <option>Modipuram</option>
                <option>Daurli</option>
              </select>
            </label>
            <label>Maximum monthly rent
              <select value={maxRent} onChange={(event) => setMaxRent(event.target.value)}>
                <option value="5000">Up to ₹5,000</option>
                <option value="7500">Up to ₹7,500</option>
                <option value="10000">Up to ₹10,000</option>
                <option value="15000">Up to ₹15,000</option>
                <option value="25000">Up to ₹25,000</option>
              </select>
            </label>
            <label className={styles.mealCheck}>
              <input type="checkbox" checked={mealsOnly} onChange={(event) => setMealsOnly(event.target.checked)} />
              Meals included
            </label>
            <button type="button" className={styles.clearButton} onClick={clearFilters}>Clear all</button>
          </div>
        )}

        {visibleListings.length > 0 ? (
          <div className={styles.listingGrid}>
            {visibleListings.map((listing) => (
              <article className={styles.listingCard} key={listing.id}>
                <a className={styles.imageLink} href={withBasePath("/listings/" + listing.slug)} aria-label={"View " + listing.title}>
                  <Image src={withBasePath(listing.image)} alt={listing.imageAlt} width={720} height={440} />
                  {listing.featured && <span className={styles.featured}>GOOD MATCH</span>}
                  <span className={styles.imageArrow} aria-hidden="true">↗</span>
                </a>
                <div className={styles.cardBody}>
                  <div className={styles.cardTopline}>
                    <span className={styles.listingType}>{listing.type}</span>
                    <span className={styles.availability}>{listing.available}</span>
                  </div>
                  <h3><a href={withBasePath("/listings/" + listing.slug)}>{listing.title}</a></h3>
                  <p className={styles.locality}><span aria-hidden="true">⌖</span> {listing.locality}, Meerut</p>
                  <div className={styles.cardTags}>
                    {listing.badges.map((badge) => <span key={badge}>{badge}</span>)}
                    {listing.meals && <span>Meals included</span>}
                  </div>
                  <div className={styles.cardFooter}>
                    <div><strong>{money(listing.rent)}</strong><span> / month</span></div>
                    <span className={styles.deposit}>Deposit {money(listing.deposit)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>⌕</span>
            <h3>No stays match those filters.</h3>
            <p>Try a different locality or widen your monthly rent range.</p>
            <button type="button" onClick={clearFilters}>Clear all filters</button>
          </div>
        )}
        <p className={styles.demoNote}>Prototype preview · All property details and listings shown are fictional demo data.</p>
      </section>

      <footer className={styles.footer}>
        <a className={styles.brand} href={withBasePath("/listings")}><span className={styles.brandMark}>r.</span><span>room<span className={styles.brandAccent}>point</span></span></a>
        <span>Find your place. Make it yours.</span>
        <span>© Room Point · Prototype</span>
      </footer>
    </main>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<main className={styles.page}><p className={styles.demoNote}>Loading stays…</p></main>}>
      <ListingsContent />
    </Suspense>
  );
}
