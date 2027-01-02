ManaBrand "adding products" page
================================
index.html  - the page itself (one file, no other files or internet needed). Upload it to Cloudflare Pages (Direct Upload), or open it in a browser to preview.
worker.js   - the same page as a Cloudflare Worker that answers every URL with "503 temporarily unavailable" (best for Google while the site is down).

Use ONE of them (Pages is the simplest). Remove it / point the domain back to Vercel when the real site is ready.
This folder is not part of the website build; Vercel ignores it.
