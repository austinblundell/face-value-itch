import { layoutCoinAlbum } from "./catalogue.js";

export function showCoinAlbum(game, volume, items, pending, binding) {
  const { el, issues, designName, describe, sound, money, worth, plural } = game;
  const { album, bar, page, bottom, button, mountPhoto, renderPage, preview } = binding;
  const den = volume.id;
  const { columns, spreads, initial, filled, repeats, unplaced, total, target } =
    layoutCoinAlbum(den, issues(den), items, preview);
  if (preview && !target) return null;
  function series({ d, y }) {
    if (den === 'quarter' && y >= 1999) {
      if (y <= 2008) return '50 State Quarters';
      if (y === 2009) return 'D.C. & Territories';
      if (d === '2021_crossing') return 'Crossing the Delaware';
      if (y <= 2021) return 'America the Beautiful';
      return y < 2026 ? 'American Women' : '250th Anniversary';
    }
    if (d.startsWith('pres_')) return 'Presidential';
    if (d.startsWith('native_')) return 'Native American';
    if (d.startsWith('2009_')) return 'Lincoln Bicentennial';
    if (/^200[45]_/.test(d)) return 'Westward Journey';
    if (d.startsWith('2026_')) return '250th Anniversary';
    return ({
      indian: 'Indian Head', wheat: 'Lincoln Wheat', steel: 'Lincoln Wheat',
      memorial: 'Lincoln Memorial', shield: 'Lincoln Shield',
      vnick: 'Liberty Head', buffalo: 'Buffalo', jefferson: 'Jefferson',
      war: 'Wartime Silver', monticello: 'Jefferson', barber: 'Barber',
      mercury: 'Mercury', roosevelt_silver: 'Roosevelt', roosevelt: 'Roosevelt',
      slq: 'Standing Liberty', washington_silver: 'Washington', washington: 'Washington',
      bicentennial: 'Bicentennial', walker: 'Walking Liberty', franklin: 'Franklin',
      kennedy_90: 'Kennedy', kennedy_40: 'Kennedy', kennedy: 'Kennedy',
      kennedy_bicentennial: 'Bicentennial', ike: 'Eisenhower', ike_bicentennial: 'Bicentennial',
      sba: 'Susan B. Anthony', sacagawea: 'Sacagawea'
    })[d] || 'United States';
  }

  const range = slots => {
    const a = slots[0].issue.y, b = slots.at(-1).issue.y;
    return a === b ? String(a) : a + '–' + b;
  };
  album.classList.add('dated');
  album.style.setProperty('--columns', columns);

  let destination;
  function port(slot, renderers) {
    const { issue, legend, coin, count } = slot;
    const name = designName({ den, ...issue });
    const date = issue.y + (issue.m ? '-' + issue.m : '');
    const caption = coin && describe(coin);
    const label = date + ' ' + name + (issue.proof ? ' proof' : '');
    const info = label + (coin ? ' · ' + money(worth(coin), true) : ' · Empty');
    const pocket = el('span.window', { 'aria-hidden': 'true' });
    const holder = el(coin ? (preview ? 'div.coin-slot.flip' : 'button.coin-slot.flip') : 'div.coin-slot.unfilled', preview ? {} : {
      role: coin ? null : 'img',
      'aria-label': coin ? info + (count > 1 ? ', ' + count + ' copies' : '') + '. Turn over' : info,
      'aria-pressed': coin ? 'false' : null,
      title: coin ? [label, caption.why, caption.facts, 'Turn over'].filter(Boolean).join(' · ') : info,
      onpointerenter: () => { detail.textContent = info; },
      onpointerleave: e => { if (e.pointerType !== 'touch') detail.textContent = hint; },
      onfocus: () => { detail.textContent = info; },
      onblur: () => { detail.textContent = hint; }
    }, pocket, el('b', date), legend ? el('small', legend) : null);
    if (count > 1) holder.append(el('i.copies', { 'aria-hidden': 'true' }, '×' + count));
    // Display the side that distinguishes the different designs in a series.
    const reverse = den === 'quarter' && issue.y >= 1999 || den === 'cent' && issue.y === 2009 ||
      den === 'nickel' && (issue.y === 2004 || issue.y === 2005) || issue.d.startsWith('native_');
    const face = Number(reverse);
    if (slot === target) destination = { holder, pocket, face, count, label };
    if (coin) {
      const { render } = mountPhoto(coin, holder, pocket, face);
      if (slot === target) renderers.unshift(render);
      else renderers.push(render);
    }
    return holder;
  }

  function print(index) {
    const renderers = [];
    const spread = spreads[index];
    const rows = Math.ceil(Math.max(...spread.map(leaf => leaf.length)) / columns);
    page.style.setProperty('--rows', rows);
    page.classList.toggle('legends', spread.some(leaf => leaf.some(slot => slot.legend)));
    const leaves = spread.map((slots, side) => {
      const names = [...new Set(slots.map(slot => series(slot.issue)))];
      const seriesTitle = names.join(' · ');
      const heading = el('div.folio-head', el('small', { title: seriesTitle },
        seriesTitle.length > 40 ? 'United States  ·  Vol. ' + volume.number : seriesTitle),
        el('h2', volume.title, el('span', '  ·  ' + range(slots))));
      const grid = el('div.finds', slots.map(slot => port(slot, renderers)));
      const number = index * 2 + side + 1;
      const foot = el('div.folio-number', { 'aria-label': 'Page ' + number + ' of ' + spreads.length * 2 }, String(number));
      return el('section.folio-leaf', heading, grid, foot);
    });
    page.replaceChildren(...leaves);
    return { leaves, renderers };
  }

  // The keep animation has the same leaves, dates, legends and chosen faces
  // as the shelf. There are no page or flip controls while the book is moving.
  if (preview) return { ...print(initial), ...destination };

  const hint = pending ? pending + ' at the desk. Return the rest to file ' + (pending === 1 ? 'it.' : 'them.') :
    unplaced ? 'See All finds for ' + plural(unplaced, 'coin') + ' without a matching date.' :
    'A year alone means no mint mark.' + (filled ? ' Select a coin to flip it.' : '');
  const detail = el('p.slot-detail', hint);
  const progress = el('strong.slot-progress', filled + ' of ' + total + ' filled');
  if (repeats) progress.append(el('small', ' · ' + plural(repeats, 'duplicate')));
  bar.append(detail, progress);
  let index;
  const previous = button('‹ Previous', () => turn(index - 1));
  const next = button('Next ›', () => turn(index + 1));
  const jump = el('select.slot-jump', { 'aria-label': 'Jump to years',
    onchange: () => turn(jump.selectedIndex) });
  for (const spread of spreads) {
    const slots = spread.flat();
    const n = slots.filter(s => s.coin).length;
    jump.append(el('option', range(slots) + '   ·   ' + n + ' / ' + slots.length + ' filled'));
  }
  bottom.append(el('div.folio-turn', previous, jump, next));

  function turn(nextIndex) {
    if (nextIndex === index || !spreads[nextIndex]) return;
    index = nextIndex;
    previous.disabled = index === 0;
    next.disabled = index === spreads.length - 1;
    jump.selectedIndex = index;
    detail.textContent = hint;
    sound.paper(0.6);
    const { leaves, renderers } = print(index);
    album.scrollTop = 0;
    if (document.activeElement !== jump) album.focus({ preventScroll: true });
    renderPage(leaves[0], renderers);
  }
  turn(initial);
  return event => {
    if (event.target === jump || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turn(index + (event.key === 'ArrowLeft' ? -1 : 1));
  };
}
