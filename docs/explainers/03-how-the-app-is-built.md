# How the app is built: two programs talking to each other

This app is two separate programs, not one. One runs in your browser and just draws screens and
reacts to clicks — that's called the **client**. The other runs separately, does the actual
number-crunching, and talks to the database — that's called the **server**. When you click
something, the client sends a message to the server and waits for an answer. That's most of what
"client" and "server" mean whenever those words come up in this project.

Building this up piece by piece, starting with just the request and response:

```
Browser  --POST /api/frontier/compute-->  Server (API)
Browser  <---------- JSON result ----------  Server (API)
```

You pick some assets, a lookback window, a risk-free rate, and a risk tolerance on the Dashboard.
That becomes one request sent to the server. The server's job is to turn that into numbers the
math can use, and turn the math's answer back into something the chart can draw. "JSON" is just
the text format the two programs use to exchange structured data — a list of labeled values, not
a wall of plain text.

Now add the part that actually does the computing. The server itself doesn't do math, it hands
off to a separate module built specifically for this and waits for the answer:

```
Browser --> Server (API) --> optimizer module (pure math) --> back to API --> Browser
```

That optimizer module is deliberately kept apart from everything web-related. It never knows
there's a browser, a database, or a login system. It just takes numbers in (prices) and gives
numbers out (a curve, a recommended mix). Why that separation matters: it means the math can be
tested completely on its own, by feeding it known numbers and checking the answer, without
needing the whole app running. See
[04-optimizer-architecture-summary.md](04-optimizer-architecture-summary.md) for what's actually
inside that module.

Now add where the numbers come from, and what happens if you save:

```
Database (price history)  --(read)-->  Server (API) --> optimizer --> API --> Browser
                                              |
                                 (only if signed in AND you click "Save")
                                              v
                                Database (your saved scenarios)  [written]
```

A guest computing a frontier only ever *reads* from the database (the historical prices). Nothing
about that request gets saved anywhere — if you refresh the page, it's gone, on purpose. Saving a
scenario is a separate action, gated behind being logged in. When you save, the server recomputes
the answer itself rather than trusting whatever the browser already showed you — this is a
deliberate choice so a saved result is always something the server actually verified, not just
whatever the browser claims happened.

## What this means day to day

- If something looks wrong on a page, the bug is either in the client (what's drawn, what gets
  sent) or the server (how the request is handled, what's computed, what's stored). Knowing which
  side a problem is on is most of the work of describing a bug clearly.
- "The backend isn't built yet" (said a lot in this project right now) specifically means: the
  server side of this diagram — the API routes, the optimizer module, the account system — mostly
  doesn't exist yet. The client side (the screens) is further along, but it's currently talking to
  a server that can't actually answer most of its requests.
