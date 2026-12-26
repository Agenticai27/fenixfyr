# FENIXFYR

Store for FENIXFYR Fitness and Wellness: gym supplements, wellness supplements and gym accessories, sold through partner (affiliate) links and codes. One set of content builds two sites:

| Site | For | Local preview |
|---|---|---|
| fenixfyr.com | Main site, US units | http://localhost:4173 |
| fenixfyr.ca | Canada, metric, links back to fenixfyr.com on every page | http://localhost:4174 |

## Preview on a Mac

Uses the Ruby that comes with macOS. Nothing to install.

```bash
ruby tools/serve.rb com 4173
```

```bash
ruby tools/serve.rb ca 4174
```

Pages rebuild when you change something in `src/`.

## Add a partner link or code

Open `src/data/products.json`, find the product, and fill in its `offers`:

```json
"offers": [
  {
    "partner": "Partner name",
    "product": "Their product name and size",
    "code": "THEIRCODE",
    "saving": "10% off",
    "price": { "com": 0.00, "ca": 0.00 },
    "url": { "com": "https://...", "ca": "https://..." }
  }
]
```

- `url` is your affiliate link. Leave out `com` or `ca` if the partner doesn't sell in that country, and the offer won't show there.
- `code`, `saving` and `price` are optional. Some partner programs don't allow fixed prices, so check their terms.
- A product can have more than one offer.
- Until a product has a link, its public page points to Instagram instead. The home page only talks about codes once there is at least one. The local preview shows dashed samples so you can see the layout.

## Change the content

| What | File |
|---|---|
| Products and partner offers | `src/data/products.json` |
| Product drawings | `src/pages/_art.erb` |
| US and Canada differences | `src/data/regions.json` |

## Workouts, recipes and wellness pages

These are built but switched off. To turn them on, set `"training": true` in `src/data/site.json`.

## Build for hosting

```bash
ruby tools/build.rb
```

Publish `dist/com` to fenixfyr.com and `dist/ca` to fenixfyr.ca.

Design notes are in [docs/research.md](docs/research.md).
