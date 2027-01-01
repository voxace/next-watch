# Next watch

Find your next TV show. The 250 best scripted series, ranked by weighted critic and audience scores, with a quiz and recommendations that learn your taste and explain themselves.

It is a static website: no server, no build step, no account, no tracking.

## Run it

```sh
npm start        # then open http://localhost:8080
```

Any static file server works. Opening `index.html` directly from disk does not, because browsers block module and data loading there.

## Put it online with GitHub Pages

1. In the repo, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Wait a minute. The site appears at `https://voxace.github.io/next-watch/`.

GitHub Pages needs a public repo on the free plan. To make this one public: **Settings → General → Danger Zone → Change visibility**.

## What gets saved

Ratings, shortlist, quiz answers, favourite people, score weights and filters are kept in the browser's `localStorage`. Nothing is sent anywhere and nothing personal is in this repo. To move to another device, use **My taste → Copy my code** and paste the code there.

## How recommendations work

Everything is in [`js/engine.js`](js/engine.js), with no dependencies.

1. **Profiles.** Every show has ten taste dials (dark, funny, pace, complexity, otherworldliness, warmth, intensity, romance, serialisation, offbeat), plus interests, genres and overall quality.
2. **Learning.** A Bayesian logistic regression turns ratings and this-or-that picks into a weight for each feature, and keeps track of how unsure it is about each.
3. **Closeness.** Similarity to shows you rated, shared creators and shared cast are added. Shows you disliked push similar ones down.
4. **The quiz.** Each pair is the one whose answer is expected to teach the most (expected information gain), among shows still worth recommending. Tonight's mood affects the result without changing your long-term taste.
5. **Variety.** The final list trades a little fit for range, so you don't get ten versions of one show.

`npm run bench` tests it on simulated viewers with a hidden taste. It measures how efficiently the engine learns, not how happy real people will be. The simulated tastes are built from the same kinds of features the engine uses, which flatters it, so read the gaps between rows rather than the absolute numbers.

| Method | Average rank of top 5 picks (50 = random, 100 = perfect) |
| --- | --- |
| Top-rated list | 65.0 |
| Previous engine | 72.5 |
| New engine, ratings only | 78.7 |
| New engine, random pairs | 84.4 |
| New engine, full quiz | 88.8 |

## Scores

The default is a plain average of IMDb, Rotten Tomatoes critics and audience, and Metacritic critics and users. Weights can be changed in the app, and TVmaze can be added. When a platform has no score, it is estimated from how the show does elsewhere, and the app says so.

The pool is scripted live-action series with 50,000+ IMDb votes, at least three of the five main scores and at least one from critics. Collected on 1 January 2027. To update:

```sh
python3 scripts/refresh_scores.py
```

## Editing shows

`data/shows.json` has one show per line.

| Key | Meaning | Key | Meaning |
| --- | --- | --- | --- |
| `t` `y` `y1` | title, first and last year | `k` `g` | interests, genres |
| `s` | scores in platform order | `h` `n` | one-line hook, ending note |
| `e` | ending: **P**roper, **W**raps up though cut short, **D**ebated, **X** left hanging, **E**pisodic, **A**nthology, **R**unning | `d` | ten taste dials, 0 to 9 |
| `fin` `avg` | last episode and typical episode on IMDb | `nb` | shows with similar plot descriptions |

Endings, hooks, notes, interests and dials are editorial judgement, so change anything you disagree with.

## Layout

```
index.html         page shell
css/style.css      styles
js/app.js          views and interaction
js/engine.js       scoring and recommendations
js/art.js          generated cover art
js/store.js        saving and backup codes
data/shows.json    the shows
scripts/           score refresh
tests/             npm test, npm run bench
```

## Credits

Information courtesy of IMDb (https://www.imdb.com). Used with permission. IMDb data is for personal and non-commercial use. Schedules, cast and ratings from [TVmaze](https://www.tvmaze.com) (CC BY-SA). Scores from Rotten Tomatoes and Metacritic. Creators from Wikidata. Covers are original drawings generated from each show's profile.
