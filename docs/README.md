# How this site works

| File | What it does |
|---|---|
| `index.html` | All the text, including the steps of each route on the map |
| `styles.css` | Layout and colors, for light and dark themes |
| `site.js` | Starts the map and loads the data for the chart |
| `map.js` | Draws the platform map and moves the packet along the chosen route |
| `skyline.js` | Draws the contributions chart, its figures and the monthly table |
| `svg.js` | Helpers shared by both drawings |
| `data/activity.json` | Contributions per day, written by `generator/` |

## Run it

```bash
python3 -m http.server 8766 --bind 127.0.0.1
```

Then open <http://localhost:8766>. Opening `index.html` as a file does not work, because browsers block modules and data loaded that way.

## Change the content

- **Projects, platform text and toolbox:** edit `index.html`.
- **A route on the map:** edit `routes`, `roads` and `nodes` in `map.js`, and the matching `<ol data-steps>` in `index.html`. Each list needs one item per stop, in the same order.
- **Colors:** edit the variables at the top of `styles.css`. Yellow marks what is live: the packet, the current stop and the longest streak.

`index.html` sets a Content Security Policy that only allows files from this site. An external font, script or image is blocked, with an error in the browser console, until the policy allows it.

## Contributions data

```bash
cd generator
GITHUB_TOKEN=$(gh auth token) go run . -login henrique-sulimann
go test ./...
```

The Go program uses the standard library only. It asks GitHub for the last 12 months of contributions and writes `data/activity.json`. The numbers depend on **Settings > Public profile > Include private contributions on my profile**. With it off, GitHub can report zero, and the program fails and keeps the last good file.

## Publishing

`.github/workflows/publish.yaml` runs on each push to `main`, every day and on demand. It refreshes the data, runs the tests, saves the data to `main` and deploys the site. It uses the job's own token, so no personal token is stored.

The repository needs **Settings > Pages > Source** set to **GitHub Actions**. Only the files the page needs are published: `generator/` and `docs/` stay in the repository.

GitHub disables scheduled workflows after 60 days without repository activity. The daily data commit counts as activity. If the job has been failing for that long, enable it again in the Actions tab.
