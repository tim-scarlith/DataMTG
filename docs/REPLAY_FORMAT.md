# `.esreplay` format

Undocumented by Endstep. Notes come from one Modern best-of-three replay (`formatVersion` 1).

Gzip file containing NDJSON (one JSON object per line).

## Line 1: header
`format`, `formatVersion`, `recordedAt`, `seat` (recording player), `players[]` (`name`, `seat`, `isBot`), `formatId`, `result`, `games`, `complete`

## Other lines
`t` = ms since start, `k` = kind. Most kinds also have `at` = epoch ms.

| `k` | Content |
|-----|---------|
| `key` | Full game state in `state` |
| `diff` | State change in `patch`: `s` set, `o` nested object, `a` array items by `id`, `p` item patch, `d` deleted keys |
| `action` | Input from the recording player in `action` |
| `event` | Game log entry in `event` |
| `chapter` | Game start/end: `game`, `edge`, `outcome` |

## Useful events
- `GAME_STARTED`: `tossPlayerIndex` matched the player going first
- `HAND_SETTLED`: cards kept (`amount`), `mulligans`
- `GAME_OUTCOME`: winner (`playerIndex`), `turnNumber`, `endReason`
- `SPELL_CAST`, `LAND_PLAYED`, `PLAYER_LIFE_CHANGED`, `PLAYER_DAMAGED`

## Limits
- Only cards seen in the match appear; there is no full decklist or deck name.
- `SIDEBOARD_SUBMIT` has card positions, not names.
- No rating or Elo found.
- `gameId` was the same for all three games; use `chapter` to separate them.
- Check `formatVersion` before parsing.
