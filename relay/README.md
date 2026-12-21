# Mdluex IPTV relay

Carries the "add a playlist from your phone" message from the phone's page to the TV. It only ever holds encrypted
text (the key stays in the QR code) and forgets it after ten minutes. Runs on Cloudflare Workers, free plan.

Deploy (once, and again after any change):

    pnpm dlx wrangler login
    pnpm dlx wrangler deploy

Wrangler prints the address (https://mdluex-iptv-relay.<your-subdomain>.workers.dev). Tell the app about it:

    gh variable set RELAY_URL --repo mdluex/iptv-keys --body "https://mdluex-iptv-relay.<your-subdomain>.workers.dev/"
    gh workflow run keys --repo mdluex/iptv-keys

Try it locally: `pnpm dlx wrangler dev`.
