# Student dashboard prototype

Routes:
- /student — student overview and recent owner responses
- /student/enquiries — enquiry history and status filters
- /student/enquiries/[id] — original enquiry, owner response, and close action
- Public listing details include a private report modal.

The current GitHub Pages build uses synthetic records and browser-local storage. There is no authenticated student identity or server-side privacy boundary yet. Closing an enquiry is reflected in the demo owner inbox and disables its reply action. Saved properties are intentionally excluded from v1.
