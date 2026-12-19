// How a style file says Tailwind builds it: read by the render's project styles and the kit's
// compile, which finds the project's Tailwind entry.

/** A style file Tailwind builds: v3 `@tailwind base;`, v4 `@import "tailwindcss";`. */
export const TAILWIND_SHEET = /@tailwind\b|@import\s+(["'])tailwindcss\1/;
