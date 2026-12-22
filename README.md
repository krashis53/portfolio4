# Portfolio 4: Storefront, blue edition (e-commerce themed)

Static site: `index.html`, `style.css`, `script.js`. No build step, no dependencies.

A portfolio dressed as an online store, styled with big-box-retail cues: bright blue header with a pill search and round button, a Departments menu, round "Shop by department" icons, airy pastel tiles and pill buttons. Underneath it is the same content as portfolio3: a product page for "About", order history with a tracking timeline for "Experience", product pages for projects, departments for skills and a checkout for contact. Light and dark themes.

It borrows shopping-site *patterns* only. The name, palette, icons and copy are original; there are no retailer logos, taglines or images, and the blue and yellow are not any retailer's brand values.

## What works

- **Search** (header, or press `/`): live-filters every section, highlights matches and fades non-matching bullets. Trending searches, Esc to clear. Deep link: `index.html?q=kafka`.
- **Skill and stack chips**: click one to search for it.
- **Experience**: tracker links jump to each order; filter pills (All / Full-time / Internships).
- **About**: profile / stack / impact / awards tabs (arrow keys work).
- **Add to cart** and **Place order**: open an email draft to you. The Contact section also has a copy-email button for people without a mail app.
- **Departments** (desktop header): opens a menu that jumps to any role, project, skill group or award. Esc closes it.
- Section links highlight as you scroll; on phones the header hides while scrolling down and returns on scroll up.

## Preview locally

```bash
cd portfolio4
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy free on GitHub Pages (personal github.com account, not Walmart GHE)

1. Create a **public** repo on github.com named `<your-username>.github.io`.
2. From this folder (repo-local git identity is already set to your personal email; verify with `git config user.email`):
   ```bash
   git add . && git commit -m "Initial portfolio"
   git remote add origin https://github.com/<your-username>/<your-username>.github.io.git
   git push -u origin main
   ```
3. Repo → Settings → Pages → Source: "Deploy from a branch" → `main` / `(root)`.
4. Site goes live at `https://<your-username>.github.io` within a minute or two.

Pushing to github.com needs a personal access token (or SSH key) for your personal account, and may be blocked on Walmart VPN. Disconnect VPN or push from a personal network/device.

## Alternative: Netlify drag-and-drop

Go to https://app.netlify.com/drop and drop this folder. No git needed.

## Customising

- **Content**: edit `index.html`. Each searchable block is marked `data-unit` (optionally `data-kw="extra keywords"`); skill chips use `data-q="what to search"`.
- **Colours**: the tokens at the top of `style.css` (`:root` for light, `html[data-theme="dark"]` for dark). `--brand` is the header blue, `--cta` the button blue, `--honey` the yellow. Yellow is only used as a fill behind dark text.
- **Icons**: inline SVG sprite at the top of `index.html` (Feather-style line icons).
- **Font**: Figtree from Google Fonts, with system-font fallbacks.

## Notes

- Phone number is intentionally left off the public page.
- Everything in the content comes from the resume; no ratings, reviews or prices are shown.
- Footer states this is not a real shop.
