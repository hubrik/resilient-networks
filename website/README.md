# Website

The site for resilientnetworks.org: a home page, the privacy policy, and help. Plain HTML and CSS, with no scripts, cookies or tracking.

```bash
cd website
npm install
npm run build      # writes dist/
npx serve dist     # look at it
```

- `home.html` is the home page. `build.mjs` adds the header and footer.
- `/privacy` and `/help` are made from `docs/privacy-policy.md` and `docs/support.md`, so change those, not the site.
- Phone pictures come from the store graphics. They show made-up people and places.
- Vercel builds it from this folder. Changes merged to `main` go live.
