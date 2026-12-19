# LORE MANAGER — பள்ளிகளின் கதை

> We all leave school one day. The stories shouldn't.

A register of school lores and stories, preserved by the people who lived them.
No login: enter a name, or stay anonymous. Post a lore with a subject, the full
story, the date it happened (if known), and audio/photo attachments. Anyone can
comment on any lore — corrections and additions from witnesses upgrade the story.

## Run / deploy

Single self-contained `index.html`, no build step.

- **GitHub:** create a repo (e.g. `Lore-Manager`), upload `index.html` + this README.
- **Vercel:** Add New → Project → import that repo → Framework Preset: Other →
  Deploy. No build command, no output directory change.

## Honest v1 limit

Posts, comments and attachments currently save in each visitor's own browser
(localStorage), so visitors do not yet see each other's lores. The six starter
lores are examples, tagged "starter lore", posted anonymously.

To make it truly shared, connect a free hosted database (Supabase or Firebase).
All storage goes through one marked `LoreStore` object at the top of the script
in `index.html`; swapping in the backend means replacing only those method bodies.

## Design

Paper school register: warm cream stock, ink, gold, crest seal (open book, atom
as the O in LORE, Srirangam, பள்ளிகளின் கதை ribbon). Built with apple-design,
design-taste-frontend, hallmark, paper-portfolio and antialgorithm.
