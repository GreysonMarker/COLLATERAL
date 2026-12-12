# Citywide destruction (v28)

Entry point remains `dist/index.html`. This is a change to the existing city, not a demo block or a change to hero damage.

- Downtown curtain walls and glass base sections, masonry buildings, metal trim, and residential walls/windows feed one material-aware fracture path. Large falls still use the existing load-bearing and connection checks; they do not block heroes or chain-collapse other buildings on contact.
- Glass ejects thin, bright, fast shards and little dust. Brick ejects warm fragments and tinted dust. Concrete throws heavy irregular chunks. Long steel pieces hold momentum and bounce harder. Large individual fragments can deflect off nearby intact building geometry. They do not become gameplay obstacles.
- Serious Punch, blasts and cold laser cuts open collision while the facade and support work is queued. Collision uses the same voxel centers as the cut. Queued lasers finish the originally targeted building instead of repeating their raycast on a potentially different target.
- Structural damage stays until an explicit city reset. Cosmetic lifetime, a fixed particle pool, and a separate per-frame cap keep the fragment work bounded. The immediate shader mask handles the complete opening, and the temporary exposed shell is capped while the authoritative geometry finishes asynchronously.

## Checks

Run `node check-citywide-destruction.mjs` for cold hits in four widely separated scenes, including a tapered tower and a residential wall; standing collision before impact, same-frame clearance, persistent collision after queued geometry, a solid adjacent section, material dispatch, debris cleanup, a swept impact against a standing wall, and reset. The fixtures exercise both mobile and desktop budgets.

Run `node check-destruction-load.mjs` for fixed GPU buffers under repeated impact load and beam recharge rules, `node check-multiplayer.mjs` for room and damage event replay, and `node render/check.mjs` for the actual standalone route and asset smoke tests. Device frame rates should be measured in a real session using Pause → Performance report.

## Queue update (v29)

Damage remains permanent for the session. “Rebuild” below means producing a replacement mesh for the already-damaged building, not repairing it. Large hits still use the support solver; debris still cannot snag the player.

- While actual damage is waiting, speculative building preparation steps aside. Short slices prioritize nearby wreckage; periodic oldest-first passes prevent distant buildings from being forgotten. Hits to a single building are still applied in order.
- Smaller render tasks rotate instead of waiting behind a whole tower. Each building frees its temporary mask when its own work finishes. New collision pieces are enabled with their building, and removing speculative pieces touches only that building's buckets.
- The impact cut still opens immediately. After the first temporary interior each frame, extra temporary shells are spread out. Permanent exposed geometry and support checks are not skipped. Convex testing no longer allocates per-corner vectors; beams are indexed by local columns and are only meshed where exposed.
- In the same headless mobile / 60-step stress scenario on the generated 4,588-building map, all 24 simultaneous cuts still opened immediately. The previous version still had 13 buildings waiting to enter the detailed phase at the 24-second checkpoint. The updated run completed the whole detailed queue in about 13 simulated seconds. The three-nearby-building run dropped from about 1.4 to 0.6 simulated seconds after the last hit. These are CPU simulation observations, not rendered phone frame rates.
