# kitvas compared with v0, Lovable, Figma Make and plain Claude

For what kitvas is and how to install it, see the [README](../README.md).

v0, Lovable and Figma Make can build with your design system too, and in each of them you can change something by hand. The table says what their own pages said on 21 December 2026. "Not stated" means that the pages linked below it do not say.

|  | kitvas | v0 | Lovable | Figma Make |
| --- | --- | --- | --- | --- |
| Your design system comes from | An npm package (React, Angular or Vue), a folder of code in any technology, a Figma file, a website or screenshots | An npm package, an archive or a source folder, with Figma frames and screenshots for reference | A React library from a public Git repository or from files you upload; an npm package on the Enterprise plan. Vue, Angular and Svelte are "not supported today" | An npm package of components, or styles and tokens from a Figma library |
| What is checked | Every finished screen, without you asking (a quick sketch is not checked): the kit's rules, types, accessibility, layout at several widths, and every control is tried | v0 should not use a component, prop or token it cannot verify from your sources, and its agent tests the preview in a browser | Every generation is scanned for violations of the design system; browser testing is used "selectively" | Not stated |
| Changing it by hand | A visual editor writes the change into the draft's TSX and SCSS, with no model | Design Mode shows the change live, then v0 generates a new version with it | You correct text on the page; for the rest you point at an element and describe the change | A properties panel like the one in Figma Design |
| What you get | A React prototype you can show by a link while your studio runs, then a hand-off into your project in its own technology, or into Figma | A Next.js app you deploy with one click | An app with a backend, published at its own address | An interactive app, published at its own address |
| Where it runs | On your machine, in Claude Code; the model is not local | Vercel's cloud | Lovable's cloud | Figma |
| Price | Free, on the Claude plan you have | Free with 7 messages a day; Plus is $30 per user a month | Free with 5 credits a day, at most 30 a month; design systems need a paid plan | Free with up to 500 AI credits a month; a Full seat on Professional is listed at $16 a month |

Sources:

- v0: [design systems](https://v0.app/docs/design-systems-2), [Design Mode](https://v0.app/docs/design-mode), [changelog](https://v0.app/changelog), [pricing](https://v0.app/docs/pricing).
- Lovable: [design systems](https://docs.lovable.dev/features/design-systems), [browser testing](https://docs.lovable.dev/features/browser-testing), [preview](https://docs.lovable.dev/features/projects/preview), [FAQ](https://docs.lovable.dev/introduction/faq).
- Figma Make: [Make kits](https://www.figma.com/blog/introducing-make-kits-and-make-attachments/), [Explore Figma Make](https://help.figma.com/hc/en-us/articles/31304412302231-Explore-Figma-Make), [pricing](https://www.figma.com/pricing/).

Plain Claude Code can write a screen from your components too, if you ask it to. kitvas gives it a kit with every prop and value written down, runs the same checks on every finished screen, and keeps the versions in a studio where you compare and edit them.

## When another tool fits better

- You want a link that works when your computer is off. A kitvas link works only while your studio runs.
- You want a working app with a backend, a database or a login. kitvas makes the page and leaves the rest to your project.
- You do not use Claude Code.
