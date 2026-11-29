# Luxembourgish Vocabulary

A lightweight, native-like Progressive Web App for practising Luxembourgish vocabulary.

## Architecture

- **GitHub Pages** hosts the frontend.
- **Cloudflare Worker** provides a secure API between the frontend and Notion.
- **Notion** is the source of truth for vocabulary, translations and learning scores.

## Frontend structure

- `index.html`: single vocabulary practice interface.
- `css/style.css`: responsive styling.
- `js/app.js`: quiz interaction and weighted word selection.
- `js/api.js`: Cloudflare API client.
- `manifest.json`: PWA metadata.
- `service-worker.js`: application-shell caching.
- `assets/icons/`: application icons.

## Notion database properties

| Property | Type |
|---|---|
| Luxembourgish | Title |
| English | Rich text |
| Score | Number |

## Learning rules

- **Known:** increase the word's score by 10.
- **Unknown:** leave its score unchanged.
- **Skip:** set its score to 999.
- **Edit word:** update the Luxembourgish and/or English text without changing the score.

Words with a score of 999 are excluded from practice. Other words are selected with weight `1 / (1 + score)`, matching the original VBA selection logic.

## Cloudflare API contract

The frontend expects the Worker at:

`https://luxembourgish-learning.e-laudani27.workers.dev`

- `GET /api/v1/vocabulary` returns `{ "words": [{ "id", "luxembourgish", "english", "score" }] }`.
- `POST /api/v1/answer` accepts `{ "id", "action", "requestId" }`, where action is `known`, `unknown` or `skip`.
- `PATCH /api/v1/word` accepts `{ "id", "luxembourgish", "english" }`.

The Notion token must only be stored as a Cloudflare Worker secret. Never put it in this repository or frontend JavaScript.

## Publishing

In GitHub, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save.
