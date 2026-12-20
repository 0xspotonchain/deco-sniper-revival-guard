# deco-sniper-revival-guard

[![test](https://github.com/0xspotonchain/deco-sniper-revival-guard/actions/workflows/test.yml/badge.svg)](https://github.com/0xspotonchain/deco-sniper-revival-guard/actions/workflows/test.yml)

Sniper revival guard for DECO — a tx-liveness check that stays **silent while the sniper is alive** and fails **urgent** the moment it goes stale.

## The rule

| Last transaction | Verdict | Output |
| --- | --- | --- |
| ≤ 5 minutes ago | alive | silent — no log, no alert (`message: null`) |
| > 5 minutes ago | **urgent fail** | `[URGENT] <chain>: last tx Xm ago (>5m) — revival required` |
| none on record | **urgent fail** | `[URGENT] <chain>: no transaction on record — revival required` |

Silence means alive. Routine health is never reported; only a stale or missing transaction breaks the silence, with `action: "revive"` so the caller can restart the sniper immediately. A future timestamp (clock skew) never counts as stale.

## Proof of revival (Dec 21, 2026)

- **Revived: 6** sniper chains back to fresh transactions.
- Fresh Arc proof tx (sell, success, Dec 21 01:15 +07): [0x0e4a37dd…b626 on Arc Testnet explorer](https://explorer.testnet.arc.io/tx/0x0e4a37ddc55927c6e476fa0c50889cc02e5ce65b2013d8abcc7cafe4c402b626) — swap of 53.84 DECO for 0.099404 USDC.
- Reported figures at revival: **GIWA 13.0254 · OP 11.7657**.

## Usage

```js
const { check, checkAll, format } = require("./index");

// One chain
const v = check({ chain: "Arc", lastTxAt: Date.now() - 60_000 });
v.silent; // true — say nothing

// Every chain at once: healthy ones produce no output at all
const result = checkAll([
  { chain: "Arc", lastTxAt: arcLastTxAt },
  { chain: "GIWA", lastTxAt: giwaLastTxAt },
  { chain: "OP", lastTxAt: opLastTxAt },
]);
const alert = format(result); // null when all fresh; [URGENT] lines otherwise
if (alert) sendUrgent(alert);
```

`check({ chain, lastTxAt, now?, staleAfterMs? })` returns `{ ok, silent, level, action, chain, ageMs, limitMs, message }`. The default limit is `STALE_AFTER_MS = 5 * 60 * 1000` (5m).

## Test

```bash
node test.js
```

Covers the 5m limit, fresh-is-silent, the exact 5m boundary, stale/missing urgent fails, clock skew, and multi-chain `checkAll` surfacing only the urgent chains. CI runs the same suite in the cloud on every push (see the badge above).

Part of [DECO](https://0xspotonchain.github.io/deco/) — testnet tokens, sniper, wallets and bounties, for zero real money. Built with Muse code 3TPA8I.
