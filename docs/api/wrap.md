# LG Wrap API

## GET /api/wrap/me

Requires a Camper session. The server reads the Camper's current house when it
validates the session. Request parameters do not select a house.

The four application states return HTTP 200 and match the frontend's
`MyWrapResponse` type. The server returns the first matching condition.

| Condition                                             | `status`        | `isOpen` | `house`       | `snapshot`         |
| ----------------------------------------------------- | --------------- | -------- | ------------- | ------------------ |
| Wrap is disabled or the opening time is in the future | `not_open`      | false    | null          | null               |
| Wrap is open and the Camper has no house              | `no_house`      | true     | null          | null               |
| The Camper's house has no published snapshot          | `not_published` | true     | House summary | null               |
| The Camper's house has a published snapshot           | `ready`         | true     | House summary | Published snapshot |

All states include `opensAt` (an ISO timestamp or null). When enabled without
a scheduled time, Wrap opens immediately. The house summary contains `id`,
`name`, `color` and `themeKey`. The published snapshot uses the
`WrapSnapshot` shape, with `publishedBy` set to null for Camper responses.
See [the schema](../db/wrap.md#slide-payload) for the slide types.

Session and server failures use the [shared error format](auth.md#shared-errors).
A missing or expired session returns 401, an Admin session returns 403, and an
unexpected failure returns 500.

### Caching

Successful responses use `Cache-Control: private, no-store`. Every request
checks the session, opening gate and current published snapshot metadata.
Each server process can reuse the published snapshot payload by house for up
to 30 seconds, provided its ID and update timestamp still match the current
publication. Archiving or replacing it takes effect on the next read.
The load-test concurrency and latency targets are pending agreement.
