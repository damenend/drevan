# Use React to render typed HTML on the server

**Status.** Accepted after the Phase 1 proof of concept. The pages now use typed server rendering.

Express already owns requests, sessions, origin checks, and status codes. EJS receives values through implicit locals and include arguments, so a field that a route forgets to pass can fail when a player opens the page. TypeScript can check that contract before startup when routes pass explicit JSX props.

Render each page on request with React DOM's `renderToStaticMarkup`. A route chooses the status, title, and typed page component. The renderer wraps the page in the shared document and sends HTML. Components receive the values they need. Database queries, session changes, and gameplay transactions stay in handlers and services. Native links and forms keep working, and the existing browser scripts still handle focus, map navigation, and carts.

Keeping EJS would avoid React dependencies and maintain one renderer today. Adding validation around template locals would narrow some failure cases, but EJS would still compile independently of TypeScript. A full-stack React framework would add routing and deployment conventions that overlap with systems already in place. Static rendering adds React and React DOM to the server while reusing the current TypeScript build and assets. React escapes text by default. Routes and views still need to control link and asset targets.

The migration temporarily maintained both document shells. Each page now compiles into `dist/views` with the rest of the server. Hydration, browser React, partial navigation, gameplay and economy changes, and deployment automation are outside this decision.

Expect invalid props to fail type checking and existing URLs, statuses, forms, styles, and accessibility hooks to keep working. If review rejects the approach, use the pre-refactor revision and its matching lockfile and built assets. The proof of concept introduces no schema or session format migration. See the [migration checklist and baseline](../rendering-migration.md).
