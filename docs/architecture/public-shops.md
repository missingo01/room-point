# Public shop integration — Stage 6.4

Status: implementation and local/live staging acceptance complete; publishing and fourteen-job GitHub CI await an explicit owner decision. Real login/uploads stay disabled, default Pages stays mock and production is unchanged.

Shops are a separate `kind=shop, category=shop` domain. `/shops/` binds that domain for every server browse/catalog request. Shared directory components provide city/locality names or IDs, min/max rent, recent/rent sorting, keyset pagination, independent location suggestions, URL state, refresh and Back/Forward. The residential category selector still contains only PG, private room and whole apartment. Shops have no meals filter. Unsupported business-category/hours filters are rejected rather than applied to one loaded page; those approved fields are displayed as facts.

Canonical shop details use the new exported `/shops/view/?id=<encoded slug>` shell, supporting listings created after a Pages build. It requires a shop DTO and fails closed on residential substitution. Legacy `/listings/view/?id=<shop slug>` links remain compatible; the returned kind chooses commercial facts and the back link. There is no pretty-route rewrite or request-time Next runtime. Unknown/missing/duplicate references are visible invalid states. Mock shop details clearly identify fictional/demo mode and make no API request.

The browser projects only approved public fields, requires nonblank shop_category (at most 120 characters) and business_hours (at most 500), and discards residential-only occupancy/bedroom/meal facts for shops and shop-only facts for residences. Cards/details render commercial facts as escaped text. They expose no owner contacts, exact address, staff evidence, pending payload, report history, object path or signed URL. Private signed media and the 30-second visible snapshot/no-store/session invalidation policy are shared unchanged.

The existing database/API governs publication, moderation, reports and media for both domains. No new shop-only authorization shortcut is introduced. Public discovery remains anonymous; enquiry/report writes remain account-gated and real owner/private workflow integration remains a later phase. No real-account creation, upload gate, migrations, Edge deployment, provider setting or dependency is added by this stage.

Trade-off: reuse directory transport, controls and lifecycle with an explicit fixed domain rather than copy a second state/cache implementation. Add a dedicated static shop detail entry point to keep canonical commercial navigation separate while retaining old generic links. Current approved backend filter capabilities define the v1 controls; no unsupported local filtering is presented as a complete API search.

Verified evidence and the publication boundary are recorded in the [handoff](../../instructions/ROOM_POINT_PHASE_6_STAGE_6_4_SHOP_INTEGRATION.md).
