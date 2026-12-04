# Feature boundaries
- Missing-school reports validate email and 300-character text, use a honeypot and a 30-second sender cooldown, store sender metadata in protected feedback, and send only the fixed missing-school template; this avoids public catalog writes and arbitrary email relays.
- District labels use explicit city+district matches without ranking changes, avoiding invented local advantages.
- Sitemap paths derive from explicit route decisions, excluding private pages; lastmod is a maintained page-content date, never build time.
- Keep strict address validation separate from verified German locality/postcode centres; label centre distances approximate, so incomplete street hits never pass as exact addresses.
- Personal feeling labels interpolate the unchanged child name, never infer possessive forms; the name stays browser-only.