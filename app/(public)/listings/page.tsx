"use client";
/* eslint-disable react-hooks/set-state-in-effect -- Hydrate approved listing visibility from local demo storage. */

import Image from "../../../src/features/media/listing-image";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { fetchPublicListings } from "../../../src/lib/backend/listings";
import { backendMode } from "../../../src/lib/backend/config";
import styles from "./listings.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const withBasePath = (path: string) => path.startsWith("data:") || path.startsWith("http://") || path.startsWith("https://") ? path : basePath + path;

type Category = "PG" | "Room" | "Apartment";
type MealsFilter = "any" | "yes" | "no";
type SortMode = "recent" | "price-asc" | "price-desc";

type Listing = {
  id: number | string;
  ownerId?: string;
  slug: string;
  title: string;
  category: Category;
  locality: string;
  city?: string;
  rent: number;
  deposit: number;
  image: string;
  mediaId?: string;
  imageAlt: string;
  description: string;
  features: string[];
  meals: boolean;
  furnishing: string;
  availability: string;
  recentRank: number;
};

type OwnerListing = {
  id: string; title: string; type: string; locality: string; city: string;
  rent: string; deposit: string; photo: string; description: string;
  amenities: string; meals: string; furnishing: string; availability: string; status: string;
  revisionPending?: boolean; publishedSnapshot?: OwnerListing;
};

const listings: Listing[] = [
  {
    id: 1, slug: "sunrise-girls-pg-shastri-nagar", title: "Sunrise Girls PG",
    category: "PG", locality: "Shastri Nagar", rent: 6500, deposit: 3000,
    image: "/images/room-pg-photo.jpg", imageAlt: "Warm, furnished student accommodation bedroom",
    description: "A comfortable, thoughtfully furnished PG-style stay with a calm shared-living feel.",
    features: ["Girls only", "Wi-Fi", "Study desk"], meals: true, furnishing: "Fully furnished",
    availability: "Available now", recentRank: 6,
  },
  {
    id: 2, slug: "bright-private-room-pallavpuram", title: "Bright private room",
    category: "Room", locality: "Pallavpuram", rent: 4800, deposit: 2500,
    image: "/images/room-private-photo.jpg", imageAlt: "Bright private bedroom with neutral interior styling",
    description: "A simple private room with a bright interior and space to study or unwind.",
    features: ["Attached balcony", "Wi-Fi"], meals: false, furnishing: "Semi-furnished",
    availability: "Available from 1 Jan", recentRank: 5,
  },
  {
    id: 3, slug: "two-bedroom-flat-modipuram", title: "2 BHK near campus",
    category: "Apartment", locality: "Modipuram", rent: 10500, deposit: 10000,
    image: "/images/room-apartment-photo.jpg", imageAlt: "Spacious modern apartment living room",
    description: "A whole-apartment layout with two bedrooms, shared living space and room to settle in.",
    features: ["2 bedrooms", "Parking"], meals: false, furnishing: "Unfurnished",
    availability: "Available now", recentRank: 4,
  },
  {
    id: 4, slug: "campus-corner-pg-daurli", title: "Campus Corner PG",
    category: "PG", locality: "Daurli", rent: 7200, deposit: 4000,
    image: "/images/room-pg-photo.jpg", imageAlt: "Furnished bedroom in a student PG accommodation",
    description: "A student-focused PG concept with a furnished room and meal option.",
    features: ["Study desk", "Wardrobe"], meals: true, furnishing: "Fully furnished",
    availability: "Available now", recentRank: 3,
  },
  {
    id: 5, slug: "quiet-room-shastri-nagar", title: "Quiet room for students",
    category: "Room", locality: "Shastri Nagar", rent: 5500, deposit: 3000,
    image: "/images/room-private-photo.jpg", imageAlt: "Minimal private room with a soft neutral palette",
    description: "A practical private-room concept with storage and a dedicated study corner.",
    features: ["Study desk", "Wardrobe"], meals: false, furnishing: "Semi-furnished",
    availability: "Available from 5 Jan", recentRank: 2,
  },
  {
    id: 6, slug: "family-flat-pallavpuram", title: "Spacious 2 BHK flat",
    category: "Apartment", locality: "Pallavpuram", rent: 12000, deposit: 12000,
    image: "/images/room-apartment-photo.jpg", imageAlt: "Airy apartment living room with contemporary furniture",
    description: "A larger apartment concept with a balcony and two-bathroom layout.",
    features: ["Balcony", "Two bathrooms"], meals: false, furnishing: "Semi-furnished",
    availability: "Available now", recentRank: 1,
  },
  {
    id: 7, slug: "green-view-pg-modipuram", title: "Green View PG",
    category: "PG", locality: "Modipuram", rent: 5900, deposit: 2500,
    image: "/images/room-pg-photo.jpg", imageAlt: "Sunlit and neatly arranged PG bedroom",
    description: "A compact PG-style stay concept with furnished essentials and an optional meal plan.",
    features: ["Wi-Fi", "Laundry area"], meals: true, furnishing: "Fully furnished",
    availability: "Available from 3 Jan", recentRank: 7,
  },
  {
    id: 8, slug: "corner-suite-daurli", title: "Corner suite",
    category: "Room", locality: "Daurli", rent: 6800, deposit: 3500,
    image: "/images/room-private-photo.jpg", imageAlt: "Comfortable private bedroom with natural light",
    description: "A private-room concept with extra floor space and a quiet corner for study.",
    features: ["Large wardrobe", "Study desk"], meals: true, furnishing: "Fully furnished",
    availability: "Available now", recentRank: 8,
  },
];

const localities = ["Shastri Nagar", "Pallavpuram", "Modipuram", "Daurli"];
const pageSize = 4;
const ownerIdBySlug:Record<string,string>={"sunrise-girls-pg-shastri-nagar":"rmx-101","bright-private-room-pallavpuram":"rmx-102","two-bedroom-flat-modipuram":"rmx-103","campus-corner-pg-daurli":"rmx-104","quiet-room-shastri-nagar":"rmx-105","family-flat-pallavpuram":"rmx-106","green-view-pg-modipuram":"rmx-107","corner-suite-daurli":"rmx-108"};

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

function listingDetailHref(listing: Listing) {
  if (backendMode !== "mock") return withBasePath("/listings/view?id=" + encodeURIComponent(listing.slug));
  const ownerId = listing.ownerId || ownerIdBySlug[listing.slug];
  return ownerId
    ? withBasePath("/listings/view?id=" + encodeURIComponent(ownerId))
    : withBasePath("/listings/" + listing.slug);
}

function readCategory(params: URLSearchParams): Category | "All" {
  const value = params.get("category") ?? params.get("type") ?? "All";
  if (value === "PG") return "PG";
  if (value === "Room" || value === "Private room") return "Room";
  if (value === "Apartment") return "Apartment";
  return "All";
}

function ListingsContent() {
  const searchParams = useSearchParams();
  const initialLocality = searchParams.get("locality") ?? "";
  const [locality, setLocality] = useState(initialLocality === "All localities" ? "" : initialLocality);
  const [category, setCategory] = useState<Category | "All">(readCategory(new URLSearchParams(searchParams.toString())));
  const [minRent, setMinRent] = useState(searchParams.get("minRent") ?? "");
  const [maxRent, setMaxRent] = useState(searchParams.get("maxRent") ?? "");
  const [meals, setMeals] = useState<MealsFilter>(
    searchParams.get("meals") === "true" ? "yes" : searchParams.get("meals") === "false" ? "no" : "any",
  );
  const [sort, setSort] = useState<SortMode>(
    searchParams.get("sort") === "price-asc" || searchParams.get("sort") === "rent-low"
      ? "price-asc"
      : searchParams.get("sort") === "price-desc" || searchParams.get("sort") === "rent-high"
        ? "price-desc"
        : "recent",
  );
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page") ?? "1") || 1));
  const [publishedIds,setPublishedIds]=useState<string[]>(["rmx-101","rmx-102","rmx-103","rmx-107"]);
  const [ownerListings,setOwnerListings]=useState<OwnerListing[]>([]);
  const [apiListings,setApiListings]=useState<Listing[]>([]);
  const [apiState,setApiState]=useState<"mock"|"loading"|"ready"|"unavailable">(backendMode === "mock" ? "mock" : "loading");
  const firstSync = useRef(true);
  useEffect(()=>{try{const data=JSON.parse(localStorage.getItem("roommx-owner-prototype-v1")||"{}");if(Array.isArray(data.listings)){setOwnerListings(data.listings);setPublishedIds(data.listings.filter((x:{status:string})=>x.status==="Published").map((x:{id:string})=>x.id));}}catch{}},[]);
  useEffect(()=>{
    if(backendMode === "mock") return;
    fetchPublicListings().then((rows)=>{
      setApiListings(rows.filter((row)=>row.kind === "residential").map((row,index)=>({
        id:row.id, ownerId:row.id, slug:row.slug, title:row.title,
        category:row.category === "pg" ? "PG" : row.category === "private_room" ? "Room" : "Apartment",
        locality:row.locality, city:row.city, rent:Number(row.rent)||0, deposit:Number(row.deposit)||0,
        image:"", mediaId:row.approved_photo_ids?.[0], imageAlt:row.title + " property photograph", description:row.description,
        features:Array.isArray(row.amenities) ? row.amenities.slice(0,2) : [], meals:Boolean(row.meals && row.meals.toLowerCase().includes("included")),
        furnishing:row.furnishing || "Not specified", availability:row.availability === "available_now" ? "Available now" : row.availability,
        recentRank:-index-1,
      })));
      setApiState("ready");
    }).catch(()=>setApiState("unavailable"));
  },[]);
  const dynamicListings=useMemo<Listing[]>(()=>ownerListings
    .filter(item=>item.status==="Published"&&item.type!=="Shop"&&!["rmx-101","rmx-102","rmx-103","rmx-107"].includes(item.id))
    .flatMap((item,index)=>{
      const source=item.revisionPending&&item.publishedSnapshot?item.publishedSnapshot:item;
      const category:Category|undefined=source.type==="PG"?"PG":source.type==="Private room"?"Room":source.type==="Whole apartment"||source.type==="Apartment"?"Apartment":undefined;
      if(!category)return [];
      const mealsText=(source.meals||"").toLowerCase();
      return [{id:item.id,ownerId:item.id,slug:item.id,title:source.title,category,locality:source.locality,city:source.city,rent:Number(source.rent)||0,deposit:Number(source.deposit)||0,image:source.photo||"/images/room-pg-photo.jpg",imageAlt:source.title+" property photograph",description:source.description||"Owner-submitted demonstration listing.",features:(source.amenities||"").split(",").map(value=>value.trim()).filter(Boolean).slice(0,2),meals:!mealsText.includes("not included")&&(mealsText.includes("included")||mealsText.includes("available")),furnishing:source.furnishing||"Not specified",availability:source.availability||"Availability not specified",recentRank:-index-1}];
    }),[ownerListings]);

  const filteredListings = useMemo(() => {
    const normalizedLocality = locality.trim().toLowerCase();
    const min = minRent.trim() === "" ? 0 : Number(minRent);
    const max = maxRent.trim() === "" ? Number.POSITIVE_INFINITY : Number(maxRent);
    const seedListings = backendMode !== "mock" ? apiListings : listings.flatMap((listing) => {
      const ownerId = ownerIdBySlug[listing.slug];
      const saved = ownerListings.find((item) => item.id === ownerId);
      if (!saved) return [{ ...listing, ownerId }];
      const source = saved.revisionPending && saved.publishedSnapshot ? saved.publishedSnapshot : saved;
      const category: Category | undefined = source.type === "PG" ? "PG" : source.type === "Private room" ? "Room" : source.type === "Whole apartment" || source.type === "Apartment" ? "Apartment" : undefined;
      if (!category) return [];
      const mealsText = (source.meals || "").toLowerCase();
      return [{
        ...listing,
        ownerId,
        title: source.title,
        category,
        locality: source.locality,
        city: source.city,
        rent: Number(source.rent) || listing.rent,
        deposit: Number(source.deposit) || listing.deposit,
        image: source.photo || listing.image,
        imageAlt: source.title + " property photograph",
        description: source.description || listing.description,
        features: (source.amenities || "").split(",").map((value) => value.trim()).filter(Boolean).slice(0, 2),
        meals: !mealsText.includes("not included") && (mealsText.includes("included") || mealsText.includes("available")),
        furnishing: source.furnishing || listing.furnishing,
        availability: source.availability || listing.availability,
      }];
    });
    const result = [...seedListings,...(backendMode === "mock" ? dynamicListings : [])].filter((listing) => {
      const normalized = listing.locality.toLowerCase();
      const matchesLocality = !normalizedLocality || normalized.includes(normalizedLocality);
      const matchesCategory = category === "All" || listing.category === category;
      const matchesMin = Number.isFinite(min) ? listing.rent >= min : true;
      const matchesMax = Number.isFinite(max) ? listing.rent <= max : true;
      const matchesMeals = meals === "any" || (meals === "yes" ? listing.meals : !listing.meals);
      const ownerId = listing.ownerId || ownerIdBySlug[listing.slug];
      const isPublished = backendMode !== "mock" || Boolean(ownerId && publishedIds.includes(ownerId));
      return isPublished && matchesLocality && matchesCategory && matchesMin && matchesMax && matchesMeals;
    });
    if (sort === "price-asc") result.sort((a, b) => a.rent - b.rent || String(a.id).localeCompare(String(b.id)));
    else if (sort === "price-desc") result.sort((a, b) => b.rent - a.rent || String(a.id).localeCompare(String(b.id)));
    else result.sort((a, b) => b.recentRank - a.recentRank);
    return result;
  }, [locality, category, minRent, maxRent, meals, sort, publishedIds, ownerListings, dynamicListings, apiListings]);

  const totalPages = Math.max(1, Math.ceil(filteredListings.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageListings = filteredListings.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const invalidRange = minRent !== "" && maxRent !== "" && Number(minRent) > Number(maxRent);

  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (locality.trim()) params.set("locality", locality.trim());
    if (category !== "All") params.set("category", category);
    if (minRent.trim()) params.set("minRent", minRent.trim());
    if (maxRent.trim()) params.set("maxRent", maxRent.trim());
    if (meals !== "any") params.set("meals", meals === "yes" ? "true" : "false");
    if (sort !== "recent") params.set("sort", sort);
    if (currentPage > 1) params.set("page", String(currentPage));
    const query = params.toString();
    window.history.replaceState(null, "", withBasePath(query ? "/listings?" + query : "/listings"));
  }, [locality, category, minRent, maxRent, meals, sort, currentPage]);

  function resetPage() {
    setPage(1);
  }

  function clearFilters() {
    setLocality("");
    setCategory("All");
    setMinRent("");
    setMaxRent("");
    setMeals("any");
    setSort("recent");
    setPage(1);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href={withBasePath("/")} aria-label="Roommx home">
          <span className={styles.brandMark}>r.</span>
          <span>room<span className={styles.brandAccent}>mx</span></span>
        </a>
        <nav className={styles.nav} aria-label="Main navigation">
          <a className={styles.navActive} href={withBasePath("/listings")}>Explore stays</a>
          <a href={withBasePath("/")}>How it works</a>
          <a href={withBasePath("/about")}>About</a>
        </nav>
        <a className={styles.signIn} href={withBasePath("/sign-in")}>Sign in <span aria-hidden="true">↗</span></a>
      </header>
      {apiState === "loading" && <p className={styles.demoNote}>Loading published listings from the backend…</p>}
      {apiState === "unavailable" && <p className={styles.demoNote} role="alert">Listings are temporarily unavailable. Mock data is disabled while the real backend is selected.</p>}

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.eyebrow}><span /> ROOMMX <i /> MEERUT</p>
          <h1>Find a place<br /><em>that feels right.</em></h1>
          <p className={styles.heroCopy}>
            Explore student-friendly PGs, private rooms and apartments around IIMT University.
            Filter by locality, monthly budget and the little things that matter.
          </p>
          <div className={styles.heroMeta}>
            <span><b>01</b> Campus-first discovery</span>
            <span><b>02</b> Clear monthly rent</span>
            <span><b>03</b> Simple filters</span>
          </div>
        </div>
        <div className={styles.heroOrb} aria-hidden="true">
          <div className={styles.orbCard}>
            <Image src={withBasePath("/images/room-apartment-photo.jpg")} alt="" width={640} height={420} priority />
            <div className={styles.orbCaption}><span>YOUR NEXT CHAPTER</span><b>Starts here.</b></div>
          </div>
          <div className={styles.orbNote}>⌂ Made for student living</div>
        </div>
      </section>

      <section className={styles.resultsSection} id="results">
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.sectionKicker}>EXPLORE MEERUT</p>
            <h2>Stays worth coming home to<span>.</span></h2>
            <p className={styles.sectionSub}>Find a stay that works for your routine and your budget.</p>
          </div>
          <div className={styles.resultCount}><strong>{filteredListings.length.toString().padStart(2, "0")}</strong><span>demo stays</span></div>
        </div>

        <div className={styles.filterPanel} aria-label="Search and filter listings">
          <label className={styles.localityField}>
            <span>Search locality</span>
            <input
              list="roommx-localities"
              value={locality}
              onChange={(event) => { setLocality(event.target.value); resetPage(); }}
              placeholder="e.g. Shastri Nagar"
              aria-label="Search locality"
            />
            <datalist id="roommx-localities">
              {localities.map((item) => <option value={item} key={item} />)}
            </datalist>
          </label>
          <label>
            <span>Accommodation</span>
            <select value={category} onChange={(event) => { setCategory(event.target.value as Category | "All"); resetPage(); }}>
              <option value="All">All categories</option>
              <option value="PG">PG</option>
              <option value="Room">Private room</option>
              <option value="Apartment">Apartment</option>
            </select>
          </label>
          <div className={styles.rentFields}>
            <label>
              <span>Min. rent <small>₹ / month</small></span>
              <input type="number" min="0" step="500" inputMode="numeric" value={minRent} onChange={(event) => { setMinRent(event.target.value); resetPage(); }} placeholder="No min" />
            </label>
            <label>
              <span>Max. rent <small>₹ / month</small></span>
              <input type="number" min="0" step="500" inputMode="numeric" value={maxRent} onChange={(event) => { setMaxRent(event.target.value); resetPage(); }} placeholder="No max" />
            </label>
          </div>
          <label>
            <span>Meals</span>
            <select value={meals} onChange={(event) => { setMeals(event.target.value as MealsFilter); resetPage(); }}>
              <option value="any">Any</option>
              <option value="yes">Meals available</option>
              <option value="no">No meals</option>
            </select>
          </label>
          <button type="button" className={styles.clearButton} onClick={clearFilters}>Clear filters <span aria-hidden="true">↺</span></button>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.activeSummary}>
            <span className={styles.liveDot} /> Showing <strong>{pageListings.length}</strong> of <strong>{filteredListings.length}</strong> stays
          </div>
          <label className={styles.sortLabel}>
            <span>Sort</span>
            <select value={sort} onChange={(event) => { setSort(event.target.value as SortMode); resetPage(); }} aria-label="Sort listings">
              <option value="recent">Recently added</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </label>
        </div>

        {invalidRange ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>↕</span>
            <h3>Check your rent range.</h3>
            <p>The minimum rent cannot be higher than the maximum rent.</p>
            <button type="button" onClick={clearFilters}>Clear filters</button>
          </div>
        ) : pageListings.length > 0 ? (
          <div className={styles.listingGrid}>
            {pageListings.map((listing) => (
              <article className={styles.listingCard} key={listing.id}>
                <div className={styles.imageLink}>
                  <Image src={withBasePath(listing.image)} mediaId={listing.mediaId} variant="thumbnail" alt={listing.imageAlt} width={720} height={480} />
                  <span className={styles.categoryPill}>{listing.category === "Room" ? "PRIVATE ROOM" : listing.category.toUpperCase()}</span>
                  <span className={styles.imageArrow} aria-hidden="true">↗</span>
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardTopline}>
                    <span className={styles.locality}><span aria-hidden="true">⌖</span> {listing.locality}, {listing.city || "Meerut"}</span>
                    <span className={styles.availability}><i /> {listing.availability}</span>
                  </div>
                  <h3>{listing.title}</h3>
                  <p className={styles.description}>{listing.description}</p>
                  <div className={styles.cardTags}>
                    {listing.features.slice(0, 2).map((feature) => <span key={feature}>{feature}</span>)}
                    <span>{listing.meals ? "Meals available" : "Meals not included"}</span>
                  </div>
                  <div className={styles.cardFooter}>
                    <div><strong>{money(listing.rent)}</strong><span> / month</span></div>
                    <span className={styles.deposit}>Deposit {money(listing.deposit)}</span>
                  </div>
                  <a className={styles.viewButton} href={listingDetailHref(listing)}>
                    View details <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>⌕</span>
            <h3>No stays match those filters.</h3>
            <p>Try another locality or widen your monthly rent range.</p>
            <button type="button" onClick={clearFilters}>Clear all filters</button>
          </div>
        )}

        {filteredListings.length > 0 && totalPages > 1 && (
          <nav className={styles.pagination} aria-label="Listings pages">
            <button type="button" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>← <span>Previous</span></button>
            <div>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
                <button type="button" key={number} className={currentPage === number ? styles.pageActive : ""} aria-current={currentPage === number ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>
              ))}
            </div>
            <button type="button" disabled={currentPage === totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}><span>Next</span> →</button>
          </nav>
        )}
        <p className={styles.demoNote}>Prototype preview · All property details, photographs and availability labels are demonstration content, not verified rental listings.</p>
      </section>

      <footer className={styles.footer}>
        <a className={styles.brand} href={withBasePath("/")}><span className={styles.brandMark}>r.</span><span>room<span className={styles.brandAccent}>mx</span></span></a>
        <span>Find your place. Make it yours.</span>
        <nav className={styles.footerLinks} aria-label="Footer navigation"><a href={withBasePath("/about")}>About</a><a href={withBasePath("/contact")}>Contact / support</a></nav>
        <span>© Roommx · Prototype</span>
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
