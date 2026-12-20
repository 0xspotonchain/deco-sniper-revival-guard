"use strict";
// deco-sniper-revival-guard — tx-liveness guard for the DECO sniper.
// Rule: a fresh transaction is silent; no tx for over 5 minutes is an urgent fail.
// The guard never logs routine health — silence means alive.

const STALE_AFTER_MS = 5 * 60 * 1000; // 5m

function toMs(t) {
  if (t == null) return null;
  const n = t instanceof Date ? t.getTime() : Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// check({ lastTxAt, now, chain }) -> verdict
// fresh (age <= 5m): { ok:true, silent:true, level:"silent", message:null }
// stale / missing:   { ok:false, silent:false, level:"urgent", action:"revive", message:"[URGENT] ..." }
function check(input = {}) {
  const now = toMs(input.now) ?? Date.now();
  const lastTxAt = toMs(input.lastTxAt);
  const chain = input.chain || "sniper";
  const limitMs = Number(input.staleAfterMs) > 0 ? Number(input.staleAfterMs) : STALE_AFTER_MS;
  if (lastTxAt == null) {
    return { ok: false, silent: false, level: "urgent", action: "revive", chain, ageMs: null, limitMs,
      message: `[URGENT] ${chain}: no transaction on record — revival required (tx-liveness guard, 5m).` };
  }
  const ageMs = Math.max(0, now - lastTxAt); // clock skew never makes a tx look stale
  if (ageMs <= limitMs) {
    return { ok: true, silent: true, level: "silent", action: "none", chain, ageMs, limitMs, message: null };
  }
  const mins = (ageMs / 60000).toFixed(1);
  return { ok: false, silent: false, level: "urgent", action: "revive", chain, ageMs, limitMs,
    message: `[URGENT] ${chain}: last tx ${mins}m ago (>5m) — revival required (tx-liveness guard).` };
}

// checkAll([{chain, lastTxAt}, ...], now) -> only the urgent verdicts, plus a silent count.
// Healthy chains produce no output at all; callers alert solely on `urgent`.
function checkAll(entries = [], now) {
  const verdicts = entries.map((e) => check({ ...e, now }));
  const urgent = verdicts.filter((v) => !v.ok);
  return { ok: urgent.length === 0, silent: verdicts.length - urgent.length, urgent, verdicts };
}

// format(result) -> string to send, or null when everything is silent.
function format(result) {
  if (!result || result.ok) return null;
  const list = result.urgent || [result];
  return list.map((v) => v.message).join("\n");
}

module.exports = { STALE_AFTER_MS, check, checkAll, format };
