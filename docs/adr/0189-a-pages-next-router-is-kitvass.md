# 0189. A page's Next.js router is kitvas's own

Date: 2026-12-28. Status: accepted.

## Context

A component of a Next.js project asks `next/navigation` or `next/router` where it is and moves the page with it. Next answers from React contexts that only the root of its own server provides, so in a draft `useRouter()` threw and the component did not draw. A font of `next/font` failed too: Next's compiler puts it in place of the call.

## Decision

- **The hooks that read the address are kitvas's** (`client/next/router.ts`): the address starts at `/`, is kept in memory, and `push`, `replace`, `back` and `forward` move it, so the components that read it change with it. Every other name of the two modules is the project's own Next's (`src/render/adapters/next-names.ts`).
- **A font gives no class.** The component then shows the font of the page around it. One of `next/font/google` gives its family's name in `style`, for a component that takes the font from there. kitvas copies no fonts.

## Turned down

- **Next's own contexts around the page.** They live in files inside `next/dist` whose names change between versions, the hooks of `next/router` throw all the same without a second set, and their value would still have to be a router written by kitvas. ADR 0184 runs Nuxt's own functions because those work once their modules are there; Next's have nothing to work with outside its server.
- **A provider the person or an agent writes in kit.json.** Each kit of a Next.js project would need the same one.

## Consequences

- A page has no route parameters and no segments: `useParams` gives an empty object.
- An address of another site moves nothing. `next/link` stays the plain link it was.
- A picture of `next/image` asks the project's server for its file, so a draft shows it no more than any other file of the project's `public` folder.
