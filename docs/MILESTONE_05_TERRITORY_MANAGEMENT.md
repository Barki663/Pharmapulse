# PharmaPulse Milestone 5 — Territory Management

## Organizational model

`Company -> Region -> Area -> Territory`

Employee assignments are time-bounded and retain history:

- RSM: one region.
- ASM: one area, reports to the RSM assigned to the same region.
- MR: one territory, reports to the ASM assigned to the same area.

## API

| Method | Endpoint | Access |
|---|---|---|
| POST | `/company/regions` | Company Admin |
| POST | `/company/areas` | Company Admin |
| POST | `/company/territories` | Company Admin |
| GET | `/company/territory-structure` | Company Admin/RSM/ASM/MR, scoped |
| POST | `/company/regions/:id/active` | Company Admin |
| POST | `/company/areas/:id/active` | Company Admin |
| POST | `/company/territories/:id/active` | Company Admin |

Deactivate endpoints accept `{ "isActive": false }`; activation accepts `true`. Parent deactivation is blocked while active children remain. Territory deactivation is blocked while an active employee assignment uses it.

## Assignment payloads

Create/transfer an RSM with `regionId`; an ASM with `areaId` and `managerUserId` (RSM); an MR with `territoryId` and `managerUserId` (ASM). The server checks the manager's active assignment is geographically consistent.

## Migration caution

Migration `20261215000200_territory_hierarchy` adds normalized UUID hierarchy tables and assignment foreign keys. Before applying to an existing live database, map legacy territory strings to the new UUID records. The migration preserves UUID-shaped values and sets non-UUID legacy territory values to NULL so they can be reconciled; do not deploy until every active employee has a valid scope assignment.
