# Start here

This folder is a set of plain-English explainers for SecLuva, written for someone with no finance
background and no prior context on this specific project. No code in any of these. Read them in
order the first time; after that, jump to whichever one you need.

1. **[01-the-problem-and-the-product.md](01-the-problem-and-the-product.md)** — what real-world
   problem this app solves, what it actually lets a user do, and honestly, what's real today
   versus what's still a mockup.
2. **[02-finance-glossary.md](02-finance-glossary.md)** — every finance term this project uses,
   defined in plain words, with the SecLuva-specific meaning where it matters. Come back to this
   one whenever a term trips you up.
3. **[03-how-the-app-is-built.md](03-how-the-app-is-built.md)** — the two-program structure
   (browser vs. server), and what happens, step by step, when you click something.
4. **[04-optimizer-architecture-summary.md](04-optimizer-architecture-summary.md)** — a plain
   walkthrough of the blueprint for the actual math engine (not built yet), which is specified in
   full technical detail in [`../optimizer-architecture.md`](../optimizer-architecture.md). This
   file is the "explain it to me first" version of that document.
5. **[05-your-nepse-dataset.md](05-your-nepse-dataset.md)** — what's actually inside your NEPSE
   data folder, and the concrete decisions you need to make before it can be loaded into the app.

If you're being asked to explain or defend this project (to a supervisor, in a demo, etc.), reading
01 and 02 is the minimum. 03 and 04 are for when you're actually working on or discussing the build.
05 is for when you're ready to deal with the data.
