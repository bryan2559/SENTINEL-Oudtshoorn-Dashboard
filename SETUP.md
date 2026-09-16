# Setting up the SENTINEL Oudtshoorn dashboard — step by step

This is a separate site from the all-sites dashboard. If you already set that one up, you
can reuse the same REDCap token and skip Part 1 — but read the note on DAG-restricted
tokens in `README.md` §0 first.

Everything below can be done in a web browser. No command line needed.

Budget about **45 minutes of your own time**, plus however long UCT REDCap takes to
approve your API token (often a day or two — start with Part 1 today).

There are five parts:

1. Get your REDCap API token
2. Put the code on GitHub
3. Deploy it on Netlify
4. Connect it to REDCap
5. Lock it down and check the numbers

---

## Part 1 — Get your REDCap API token

**1.1** Log into UCT REDCap and open the SENTINEL-01 project.

**1.2** In the left sidebar, find **Applications → API**.

**1.3** Click **Request API token**. When asked what access you need, choose
**API Export** only. This dashboard only reads data — it never writes to REDCap, so
export-only access is all it needs and is much safer.

**1.4** Wait for your REDCap administrator to approve it. This is usually the slowest
step. If you already have an export token for this project, skip ahead.

**1.5** Once approved, go back to **Applications → API**. Your token is shown as a long
string of letters and numbers. Copy it somewhere safe for now — you'll paste it into
Netlify in Part 4.

> Treat this token like a password. Anyone with it can download the study data.
> Don't email it, don't put it in a shared document, don't paste it into a chat.

**1.6** While you're there, click **API Playground** and note the **API URL** shown at
the top of the page. It's probably `https://redcap.uct.ac.za/api/`, but use whatever
your project actually shows. You'll need this in Part 4.

**1.7** Still in the API Playground, run a quick test: choose **Export Records**, format
**JSON**, and click Execute. If you see study data come back, your token works.

**1.8** Send your REDCap administrator one question:

> *Is API access to this project restricted by IP address?*

If the answer is yes, pause here and tell me — the Netlify approach needs a small change.
If the answer is no, carry on.

---

## Part 2 — Put the code on GitHub

GitHub is where the code lives; Netlify reads it from there and publishes it.

**2.1** Unzip `sentinel-oudtshoorn-dashboard.zip` somewhere you can find it. You should see a
folder containing `netlify.toml`, `README.md`, a `public` folder and a `netlify` folder.

**2.2** Go to [github.com](https://github.com) and sign in (create a free account if you
don't have one).

**2.3** Click the **+** in the top right → **New repository**.

**2.4** Fill in:
- **Repository name:** `sentinel-oudtshoorn-dashboard`
- **Visibility:** **Private** ← important
- Leave everything else alone, click **Create repository**

**2.5** On the next screen, click the link **uploading an existing file**.

**2.6** Open your unzipped folder, select **everything inside it** (the files *and* the
`public` and `netlify` folders), and drag it all onto the GitHub upload area.

> Drag the *contents*, not the folder itself. If you end up with a repository containing
> a single folder called `sentinel-oudtshoorn-dashboard`, delete the repository and try
> again — Netlify won't find the files otherwise.

**2.7** Scroll down and click **Commit changes**.

**2.8** Check the file list looks right: you should see `netlify.toml`, `package.json`,
`README.md`, `public/` and `netlify/` at the top level. (A file called `.gitignore` may
be missing — that's harmless.)

---

## Part 3 — Deploy it on Netlify

**3.1** Go to [netlify.com](https://netlify.com) and sign up. Choose **Sign up with
GitHub** — it makes the next step much easier.

**3.2** Click **Add new site → Import an existing project**.

**3.3** Choose **GitHub**, authorise Netlify when prompted, and pick your
`sentinel-oudtshoorn-dashboard` repository. This must be a **new** Netlify site — do not
connect it to the existing all-sites one.

**3.4** On the build settings screen, **change nothing**. The `netlify.toml` file already
tells Netlify what to do. Build command should be empty and publish directory should say
`public`.

**3.5** Click **Deploy**. Wait about a minute.

**3.6** Netlify gives your site a random address like
`incandescent-baklava-8f3d21.netlify.app`. Open it.

**3.7** You'll see a panel saying **"Connect this dashboard to REDCap"**. This is
expected — you haven't given it the token yet. Click **View with sample data** to check
the layout works and show the team what it will look like.

---

## Part 4 — Connect it to REDCap

**4.1** In Netlify, go to **Site configuration → Environment variables**.

**4.2** Click **Add a variable → Add a single variable** and add this one:

- **Key:** `REDCAP_API_URL`
- **Value:** `https://redcap.uct.ac.za/api/` (or whatever your API Playground showed)

**4.3** Add a second variable:

- **Key:** `REDCAP_API_TOKEN`
- **Value:** paste your token from step 1.5

If Netlify offers a **"Contains secret values"** checkbox, tick it for the token.

**4.4** Optionally add:

- `CACHE_SECONDS` = `300` — how long data is reused before refetching, in seconds
- `DASHBOARD_KEY` = a password you invent — see Part 5. Use a **different** key from the
  all-sites dashboard, so the Oudtshoorn key cannot open the other one.
- `DASHBOARD_SITE` = `Oudtshoorn` — not required (it is the default), but makes the
  setting visible in Netlify

**4.5** Environment variables only take effect on a fresh deploy. Go to **Deploys →
Trigger deploy → Clear cache and deploy site**.

**4.6** Wait a minute, then reload your dashboard. You should now see real study numbers.

If you set `DASHBOARD_KEY`, open the site as
`https://your-site.netlify.app/?key=whatever-you-chose`.

---

## Part 5 — Lock it down and check the numbers

### 5.1 Give it a sensible address

**Site configuration → Site details → Change site name**. Something like
`redcap-sentinel-01-oudtshoorn` gives you `redcap-sentinel-01-oudtshoorn.netlify.app`,
matching the existing `redcap-sentinel-01-dashboard`.

### 5.2 Stop the public from seeing it

**This matters.** Netlify sites are public by default, and this one shows participant
record IDs. Pick one:

| Option | How | Notes |
| --- | --- | --- |
| **Password protection** | Site configuration → Access & security → Visitor access | Simplest. One shared password. Needs a paid Netlify plan. |
| **Netlify Identity** | Site configuration → Identity | Individual logins, better for an audit trail. |
| **`DASHBOARD_KEY`** | Part 4.4 above | Protects the data, not the page. Use as a backstop, not the whole answer. |

Check with your ethics office which of these satisfies your approval and POPIA
obligations before circulating the link.

### 5.3 Sanity-check the figures

Before anyone relies on it:

- Compare **screened** and **enrolled** against the **Oudtshoorn row** on the all-sites
  dashboard. They should be identical.
- Check the page footer: if it reports records with no site, those are participants the
  dashboard cannot place — look them up on the all-sites dashboard.
- Pick two or three participants and check their visit ribbon against their actual
  records — attended visits should be teal, missed ones violet.
- Open a participant who screen-failed and confirm the reason shown matches REDCap.

### 5.4 Confirm two definitions with me

There's no explicit screen-failure field in the project, and the S1/S2/EWE monitoring
events have placeholder dates in REDCap, so I had to infer both. Section 6 of `README.md`
sets out exactly what I assumed. Have a read, and tell me if either is wrong — they're a
one-line change.

---

## If something goes wrong

| What you see | What it means | Fix |
| --- | --- | --- |
| "Connect this dashboard to REDCap" after adding variables | The deploy happened before the variables were saved | Deploys → Trigger deploy → Clear cache and deploy site |
| "REDCap returned a non-JSON response" | The API URL is wrong | Recheck it in API Playground. It must end in `/api/` |
| "You do not have permissions to use the API" | Token is missing export rights | Ask your REDCap admin for API **Export** access |
| The page hangs, then times out | Possibly IP restriction on the REDCap API | Ask your admin (step 1.8) and tell me the answer |
| "Not authorised. Add the dashboard key" | `DASHBOARD_KEY` is set | Open the site with `?key=your-key` on the end |
| Page loads but everything is zero | Token is for the wrong project, or for a DAG other than Oudtshoorn | Check you took it from SENTINEL-01, and which DAG the token's user belongs to |
| "Unknown site …" | `DASHBOARD_SITE` is misspelt | Correct it (e.g. `Oudtshoorn`) and redeploy |
| Netlify says "Page not found" | The folder structure was uploaded one level too deep | Redo step 2.6, dragging the folder *contents* |

Send me the exact error text and I'll tell you what to change.
