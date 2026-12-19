# Deploying to tethungry.thefineline.io

Web build (keeps the Ko-fi support plate; do NOT set NEXT_PUBLIC_STATIC_EXPORT):

    npm install --legacy-peer-deps
    npm run build:web        # outputs ./out

Upload ./out to any static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages, or your own web server).

## GitHub Pages (automatic)
1. Push this project to a GitHub repo on branch `main`.
2. Settings > Pages > Source: GitHub Actions. Custom domain: tethungry.thefineline.io. Enforce HTTPS.
3. DNS at thefineline.io: CNAME  tethungry  ->  <your-github-username>.github.io
4. Every push to main redeploys.

## Other hosts
Build command `npm run build:web`, output directory `out`, then add the custom domain in the host's dashboard and create the CNAME DNS record it shows.
