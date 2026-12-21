"use strict";

// Standalone statutory examples used by regression checks. Rates are in spending-data.js.
function defenceFundParts(year, gpm, excise) {
  const { gpmRate, exciseRate } = defenceFundRates[year];
  const hasGpm = gpm !== null && gpmRate !== null;
  const gpmShare = hasGpm ? toCents(gpm) * gpmRate : 0;
  const exciseShare = excise === null ? 0 : toCents(excise) * exciseRate;
  const total = Math.round((gpmShare + exciseShare) / 1000);
  let gpmCents = Math.floor(gpmShare / 1000);
  let exciseCents = Math.floor(exciseShare / 1000);
  const remainder = total - gpmCents - exciseCents;
  // Apvalinus bendrą sumą, likęs centas tenka didesnei cento daliai.
  if (remainder === 2) {
    gpmCents += 1;
    exciseCents += 1;
  } else if (remainder === 1) {
    if (gpmShare % 1000 >= exciseShare % 1000) gpmCents += 1;
    else exciseCents += 1;
  }
  return {
    gpm: hasGpm ? gpmCents : null,
    excise: excise === null ? null : exciseCents,
  };
}

function parseDefenceAmount(value) {
  const text = value.trim();
  if (!text) return null;
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(text)) return NaN;
  const euros = Number(text.replace(/\s/g, "").replace(",", "."));
  return euros <= 100_000_000 ? euros : NaN;
}
