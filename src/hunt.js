import { layoutCoinAlbum } from "./catalogue.js";

export function createAlbumHunt(state, issues, valuable) {
  let filed, pending, slotFor, indexed;
  function missing(coin) {
    const { finds, lot } = state;
    if (!coin || coin.note || !lot) return false;
    if (filed !== finds || pending !== lot.kept) {
      const { den } = lot.item;
      slotFor = layoutCoinAlbum(den, issues(den), finds).slotFor;
      filed = finds;
      pending = lot.kept;
      indexed = 0;
    }
    // Only committed keepers occupy a slot. This also picks up manual keeps
    // and special finds, including any from a resumed roll or earlier handful.
    while (indexed < pending.length) {
      const slot = slotFor(pending[indexed++]);
      if (slot) slot.count++;
    }
    return slotFor(coin)?.count === 0;
  }

  function collect(coins, rollIndex) {
    const selected = [];
    for (const coin of coins) {
      if (!valuable(coin) && !missing(coin)) continue;
      coin.ri = rollIndex;
      state.lot.kept.push(coin);
      selected.push(coin);
    }
    return selected;
  }
  return { missing, collect };
}
