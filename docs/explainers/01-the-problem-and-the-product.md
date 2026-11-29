# The problem, and what SecLuva actually does

## The real-world problem

Say you have some money and you want to put it into several different things instead of just
one. Maybe some stocks, maybe a bond, maybe gold. A stock is a small ownership slice of a
company; its price moves up and down over time depending on how the company and the market are
doing. The question is: how much should go into each thing you pick?

This is hard for a reason that isn't obvious at first. Every investment bounces around
differently day to day. Some are calmer and grow slowly. Some swing a lot but can grow faster.
When you mix several of them together, the mix doesn't just average their ups and downs, because
they don't all move on the same days. If one dips while another rises, they partly cancel out.
That canceling-out effect is the entire reason to mix investments instead of putting everything
into one, and it's the thing this whole project is built around computing properly.

Two numbers describe any investment, or any mix of investments:

- **Return** — how much more money you'd expect to end up with, shown as a percent.
- **Risk** — how much that outcome has historically bounced around. Measured by looking at how
  much the price swung in the past.

High return with low risk is what everyone wants, but in practice you trade one for the other.

## The method: Modern Portfolio Theory

If you drew every possible mix of a set of investments as a dot on a chart (risk on one side,
return on the other), you'd get a big scattered cloud of dots. Some of those mixes are clearly
bad: there's always a better mix out there with the same risk but higher return, or the same
return with lower risk. If you trace along the upper-left edge of that cloud, the mixes that
can't be beaten, you get a curve. Nothing in the cloud ever beats that curve. For any risk level
you're willing to accept, the point on that curve is the best mix possible at that risk level.

This method has a name — Modern Portfolio Theory, from the economist Harry Markowitz — but the
name matters less than the picture: compute that curve, show it, let someone pick a point on it.
More terms around this (the curve's name, the "best" single point on it, etc.) are defined in
[02-finance-glossary.md](02-finance-glossary.md).

## What SecLuva lets a user actually do

1. Sign up or log in (or skip this — see "guest vs. signed-in" below).
2. Pick a handful of stocks or other assets from a provided list.
3. Pick how many years of price history to base the calculation on (1, 3, 5, or 10 years).
4. Enter a "risk-free rate" — the return you could get from something essentially guaranteed
   (defined in the glossary), used as a baseline.
5. Pick a risk appetite — Conservative, Balanced, or Aggressive.
6. SecLuva computes the curve described above, shows it as a chart, and highlights the specific
   mix that matches the risk appetite chosen.
7. If signed in, save that whole setup (assets + window + rate + risk appetite + the result) under
   a name, so you can come back to it later. A saved setup like this is called a **scenario** in
   this project — it's just the word for "this basket of choices, plus the answer it produced."

## Guest vs. signed-in

Anyone can compute a curve without an account — that's intentional, so the core idea of the app
is never blocked behind a login screen. Signing in only matters the moment you want to *save* a
scenario and come back to it later. A guest's computation is never stored anywhere; it exists
only for the one request that produced it.

## What's real right now, versus what's still a mockup

Being honest about this matters, because the screens can look finished while the thing behind
them isn't built yet:

- The web pages (Landing, Login, Register, Dashboard, "My Scenarios") all exist and look right.
- The Dashboard currently shows **fake example numbers** — a hand-picked curve, a hand-picked
  "recommended" mix, hand-picked stat numbers. It says so directly on the page.
- Login and registration forms submit to the right place, but there's no actual account system on
  the server yet, so right now they just fail.
- The actual math engine that would produce a real curve from real data doesn't exist yet. A full
  blueprint for how to build it does — see
  [04-optimizer-architecture-summary.md](04-optimizer-architecture-summary.md).
- A real historical price dataset for the Nepal Stock Exchange (NEPSE) already exists in this
  project's files — see [05-your-nepse-dataset.md](05-your-nepse-dataset.md) — but it hasn't been
  loaded into the app yet.

So: the product idea and the UI shell are both settled. The math engine and the real data pipeline
are the actual remaining work, and they're also the part your supervisor almost certainly cares
about most, since "hand-written optimization math" is the project's specific academic requirement
(no using an off-the-shelf finance library for that part).
