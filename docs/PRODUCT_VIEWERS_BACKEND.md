# Live Product Viewers — Backend Spec

**Audience:** Backend team
**Date:** 1 Jan 2027
**Status:** Frontend built and working on the local demo. **Not on the backend yet.** Until it is, the live site shows a line without a number.

---

## 1. Why

The product page used to show an invented number. It now shows the **real** number of visitors, so it goes up and down by itself through the day and is low at night. Do not add a minimum, a multiplier or random numbers: a false popularity claim can count as a dark pattern under India's consumer protection guidelines.

## 2. Endpoint

`POST /api/product-viewers/:slug` (public)

```json
{ "visitorId": "random UUID, one per browser tab" }
```

```json
{ "success": true, "data": { "now": 3, "today": 41 } }
```

- `now`: different visitors seen on this product in the last 70 seconds, including this one.
- `today`: different visitors since midnight IST, including this one.
- `400` if `visitorId` is missing or not a UUID. `404` if the product doesn't exist.

The page calls it on opening and every 30 seconds while the tab is visible. It shows:

| Result | Text |
|---|---|
| `now` is 2 or more | "3 people are viewing this right now" |
| otherwise, `today` is 2 or more | "41 people viewed this today" |
| otherwise | "Handcrafted in small batches with care" (no number) |

## 3. Storage

One record per product, visitor and day, updated on each call. Unique index on `{ slug, day, visitorId }` and an index on `{ slug, lastSeenAt }`.

```js
{ slug, day: "2027-01-01", visitorId, lastSeenAt, expiresAt } // TTL index on expiresAt, 2 days
```

- Redis also works: a sorted set for `now` and a set for `today`, both with an expiry.
- Cache the two counts for about 10 seconds per product to keep the load low.
- Rate-limit by IP and skip known bots.
- Do not save the IP, phone or anything else about the visitor.
- If this fails, return an error quickly. The page shows the line without a number and everything else keeps working.

## 4. Switching it on

Tell the frontend team. They set `VIEWER_COUNT_ENABLED` to `true` in `src/lib/demoMode.js`.

## 5. Tests

- [ ] One visitor calling many times counts once.
- [ ] Two browsers on one product: `now` is 2. Close one: it drops to 1 within about 70 seconds.
- [ ] `today` starts again at midnight IST.
- [ ] 100 calls a second do not slow down checkout.
