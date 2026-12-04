# Skyline Air: an agent-ready website, before and after

Two versions of the same airline site:

| Folder | What it is | Lighthouse (desktop) | Lighthouse (mobile) |
|---|---|---|---|
| `starter/` | Built by an AI coding agent with no guidance and no expert review. No WebMCP. | Performance 73, Accessibility 73, Best practices 96, SEO 82, Agentic browsing 50 | Same, except Performance is about 60 |
| `finished/` | The same site upgraded with [Modern Web Guidance](https://www.npmjs.com/package/modern-web-guidance), plus five WebMCP tools for AI agents | 100 in all five categories | 100 in all five categories |

Each site has a badge in its header (Starter / Finished), so you always know which one you're looking at.

| Starter (:3000) | Finished (:3001) |
|---|---|
| ![Starter site](docs/screenshots/01-starter.png) | ![Finished site](docs/screenshots/02-finished.png) |

Both are plain HTML, CSS and JavaScript. There's no build step and nothing to install except a static file server.

---

## What you need

- **Google Chrome**, the desktop version
- **Node.js 18 or newer** (only for `npx`). Check with `node -v`.
- **Git**

---

## 1. Clone and run both sites

```bash
git clone https://github.com/sonnysangha/skyline-air-agent-ready.git
cd skyline-air-agent-ready
```

Start the starter on port 3000 (terminal 1):

```bash
npx serve starter -l 3000
```

Start the finished site on port 3001 (terminal 2):

```bash
npx serve finished -l 3001
```

Then open both in Chrome:

- Starter: http://localhost:3000
- Finished: http://localhost:3001

They look almost identical. The difference is in how they load, how accessible they are, and what an AI agent can do with them. Stop either server with `Ctrl+C`.

---

## 2. Compare them with Lighthouse

Lighthouse is a free tool built into Chrome. It tests a page and scores it out of 100 for Performance, Accessibility, Best practices, SEO, and Agentic browsing (how well an AI agent can understand and use the page).

### In Chrome DevTools (easiest)

1. Open http://localhost:3000 in a normal window. An Incognito window is better, because extensions can skew the scores.
2. Open DevTools: `Cmd+Option+I` on Mac, `Ctrl+Shift+I` on Windows or Linux.
3. Click the **Lighthouse** tab. If you can't see it, click `»` to find it.
4. Set **Mode** to *Navigation* and tick every category. **Device** can be *Desktop* or *Mobile*. Either one shows the gap. Mobile is stricter, so the starter's Performance score drops further (about 60 on mobile vs 73 on desktop). Use the same device for both sites.
5. Click **Analyze page load** and wait about 30 seconds.
6. Do the same on http://localhost:3001 and compare.

### From the terminal

Make sure both servers are running, then:

```bash
npx lighthouse http://localhost:3000 --view
npx lighthouse http://localhost:3001 --view
```

That runs the mobile test, Lighthouse's default. For desktop, add `--preset=desktop`:

```bash
npx lighthouse http://localhost:3000 --preset=desktop --view
npx lighthouse http://localhost:3001 --preset=desktop --view
```

Each report opens in your browser. Scores move a few points from run to run, so run each one 2 or 3 times.

Starter (desktop):

![Lighthouse scores for the starter: 73, 73, 96, 82, Agentic browsing 1/2](docs/screenshots/03-lighthouse-starter.png)

Finished (desktop):

![Lighthouse scores for the finished site: 100 in every category](docs/screenshots/04-lighthouse-finished.png)

---

## 3. Turn on WebMCP in Chrome

WebMCP lets a web page give AI agents **tools** they can call directly, such as `search_flights`, instead of making the agent click around the page and take screenshots. It's currently behind a flag for local testing.

1. Go to `chrome://flags/#enable-webmcp-testing`
2. Set **WebMCP for testing** to **Enabled**.
3. Click **Relaunch**.

![The WebMCP for testing flag in chrome://flags. Change Default to Enabled.](docs/screenshots/05-webmcp-flag.png)

**Don't skip this.** Without the flag, DevTools still shows a WebMCP panel, but it stays empty.

To check that it worked, open http://localhost:3001, open DevTools → **Console**, and look for:

```
WebMCP tools registered: find_booking, list_flights, search_flights, select_flight, set_filters
```

If you see "WebMCP not available" instead, the flag isn't on yet.

---

## 4. See and run the tools in DevTools

1. Open http://localhost:3001.
2. Open DevTools → **Application** tab → **WebMCP** (in the left sidebar).
3. You'll see five tools:

| Tool | Type | What it does |
|---|---|---|
| `search_flights` | JavaScript (imperative) | Search by origin, destination and dates |
| `set_filters` | JavaScript | Nonstop only, earliest departure hour, cabin, max price |
| `list_flights` | JavaScript | Return the flights currently shown |
| `select_flight` | JavaScript | Open a flight and show its Economy / Business / First fares |
| `find_booking` | HTML form (declarative) | Look up a booking by reference and last name |

4. Click `search_flights`, enter origin `DXB`, destination `LON` and a date such as `2026-12-18`, then click **Run tool**. The page updates, and the result appears in the panel.

Here's the page after an agent called `search_flights` and then `set_filters` (nonstop only). The results and the filter panel update on their own:

![Search results after the search_flights and set_filters tools ran](docs/screenshots/06-tools-search-results.png)

And after `select_flight` for SK123, the fares open:

![Economy, Business and First fares shown after select_flight](docs/screenshots/07-tools-select-flight.png)

If the list is empty, reload the page with DevTools open.

The starter site (http://localhost:3000) has **no** tools, which is the point of the comparison.

---

## 5. Let an AI agent use the tools: Model Context Tool Inspector

The **Model Context Tool Inspector** is a Chrome extension made by the Chrome team. It lists the WebMCP tools on the current page and lets a Gemini model call them, which is a quick way to test your site with a real agent.

1. Install it from the Chrome Web Store: [WebMCP - Model Context Tool Inspector](https://chromewebstore.google.com/detail/model-context-tool-inspec/gbpdfapgefenggkahomfgkhfehlcenpd). Make sure it's the listing published by Google, because several similarly named extensions exist.
2. Pin it: click the puzzle-piece icon in the toolbar, then the pin next to the Inspector.
3. Get a free **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey), then paste it into the Inspector's settings.
4. Open http://localhost:3001 and click the Inspector icon. It opens in the side panel and lists the five tools.
5. Ask it:
   > Find me the cheapest nonstop flight to London and show me its fares.

   It calls `search_flights` → `set_filters` → `list_flights` → `select_flight`. The site updates as it goes, and every call also shows up in DevTools → Application → WebMCP.
6. Try the declarative form:
   > Find booking SKY123 for Smith.

   The agent fills in the **Find booking** form, and you click Submit. Any last name works with `SKY123`.

The Inspector doesn't have production-level security boundaries, so only use it on your own or trusted sites.

---

## 6. Rebuild the upgrade yourself with Modern Web Guidance (optional)

Install the skill in the `starter` folder:

```bash
cd starter
npx modern-web-guidance@latest install
```

Then ask your coding agent:

> Use the Modern Web Guidance skill to audit this site and upgrade it to modern web best practices for performance and accessibility

**Allow the WebMCP guides.** WebMCP is still an origin-trial feature, so Modern Web Guidance keeps its WebMCP guides locked until you opt in. Run this yourself in a normal terminal. It refuses to run from inside a coding agent, on purpose, so that you choose when to use experimental features:

```bash
npx modern-web-guidance@latest set-allow-origin-trials
```

It asks you to confirm, then saves `"allowOriginTrials": true` in a `.mwgrc` file at your project root. Your coding agent can now load the WebMCP guides. Commit `.mwgrc` to share the opt-in with your team.

---

## 7. Ship WebMCP to real users: origin trial

The flag only works on your own machine. To turn WebMCP on for real visitors:

1. Register your site for the WebMCP origin trial at https://developer.chrome.com/origintrials
2. Add the token to your page's `<head>`. `finished/index.html` already has a commented-out placeholder:

```html
<meta http-equiv="origin-trial" content="YOUR_ORIGIN_TRIAL_TOKEN">
```

Browsers without WebMCP ignore the tools, so the site works normally everywhere.

---

## Bonus: Google's flight search demo (57 actions vs 5)

The "agent without WebMCP vs with WebMCP" race in the video uses Google's own demo, not Skyline Air. To run it:

```bash
git clone --depth 1 https://github.com/GoogleChromeLabs/webmcp-tools.git
cd webmcp-tools/demos/react-flightsearch
npm install
npx vite --port 5173
```

Open http://localhost:5173 (with the WebMCP flag on) and ask the Inspector:

> Round trip Dubai to London, 18 to 28 December, 3 passengers, nonstop outbound leaving after 9am. Which is cheapest?

With WebMCP it takes 5 tool calls. An agent that has to click and type through the same task took 57 actions.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| DevTools WebMCP panel is empty | Turn on the flag (step 3), relaunch Chrome, and reload the page with DevTools open |
| `Port 3000 is in use` | Use another port, e.g. `npx serve starter -l 3010` |
| Lighthouse scores jump around | Use an Incognito window, close other tabs, and run it 2 or 3 times |
| `set-allow-origin-trials` says it must be run by a human | Run it in your own terminal app, not inside your coding agent |
| Inspector can't call tools | Check that your Gemini API key is set and that you're on http://localhost:3001, not :3000 |
