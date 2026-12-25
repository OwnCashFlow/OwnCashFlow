# OwnCashFlow logo

The mark is a ring shaped like a "C" with a coin that almost closes it into an "O". There are two drawings of it, and the size decides which one to use.

## Which file to use

| Where | File |
|---|---|
| Mark at 32 px or smaller: app header, lists, buttons | `svg/mark-small-*.svg` |
| Mark above 32 px | `svg/mark-*.svg` |
| Mark with the name: README, large headings | `svg/logo-*.svg` |
| Browser tab | `web/icon.svg`, with `web/favicon.ico` as the fallback |
| iOS home screen | `web/apple-icon.png` (180 px) |
| Web app manifest, if one is added | `web/icon-192.png`, `web/icon-512.png`, `web/icon-maskable-512.png` (purpose `maskable`) |
| Places that don't accept SVG | `png/logo-*.png` (1600 px wide), `png/mark-*.png` (1024 px) |

`mark-small` is a separate drawing with a larger coin, on a 16 × 16 grid. It is sharpest at 16 and 32 px. Don't replace it with a scaled-down `mark`: the coin blurs away.

### Variants

| Suffix | Use |
|---|---|
| `-light` | On light backgrounds |
| `-dark` | On dark backgrounds |
| `-mono-black`, `-mono-white` | Only where a single colour is possible |

All of these have transparent backgrounds. `web/icon.svg` switches between the light and dark colours by itself, following `prefers-color-scheme`. `favicon.ico` and the PNG icons in `web/` have a dark background built in.

## Colours

| | Light background | Dark background |
|---|---|---|
| Ring and name | `#171717` | `#fafafa` |
| Coin | `#F0A202` | `#FFB71B` |

The coin colour belongs to the logo. It has too little contrast on white for text, icons or buttons, so don't make it a theme colour.

## Integration in this repo

Based on the code at version 0.3.0. Check that it still holds.

1. **Icons.** Copy `web/icon.svg`, `web/favicon.ico` and `web/apple-icon.png` to `frontend/src/app/`. Next.js adds the `<link>` tags by itself, so don't add `metadata.icons`.
2. **Don't use `frontend/public/`** without changing the build. `frontend/.dockerignore` excludes it and `frontend/Dockerfile` doesn't copy it, so files there work in development and are missing from the image.
3. **App header** (`frontend/src/app/(app)/app-header.tsx`). Put the small mark before the existing name and keep the name as text. An inline component needs no extra request, and the ring follows the text colour:

   ```tsx
   export function LogoMark({ className }: { className?: string }) {
     return (
       <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
         <path
           fill="currentColor"
           d="M12.75 4.008A7 7 0 1 0 12.75 11.992A4 4 0 0 1 10 10.646A4 4 0 1 1 10 5.354A4 4 0 0 1 12.75 4.008Z"
         />
         <circle cx="13" cy="8" r="3" className="fill-[#F0A202] dark:fill-[#FFB71B]" />
       </svg>
     );
   }
   ```

   A size of 24 px (`size-6`) with `gap-2` suits the current header.
4. **Sign-in and status pages.** Both have the name as an `<h1>`. Keep it as real text: a test finds the status heading by that name. The sign-in page gets the mark next to the name; the status page stays without it.

## Accessibility

- Next to the visible name, the mark is decorative: `aria-hidden="true"`, or `alt=""` on an `<img>`.
- On its own, it needs the name: `alt="OwnCashFlow"`.

## Don't

- Change the proportions, rotate the mark, or add shadows, gradients or outlines.
- Move or recolour the coin, or close the gap around it.
- Retype the name in `logo-*.svg`. It is already converted to outlines (Geist SemiBold), so no font is needed.
- Load any of these files from a CDN. The app must work without internet access.

## Done when

- The browser tab shows the icon in both light and dark system themes.
- The icons load from the built Docker image, not only from `next dev`.
- `/icon.svg`, `/favicon.ico` and `/apple-icon.png` load without signing in.
- `scripts/check frontend` passes.
