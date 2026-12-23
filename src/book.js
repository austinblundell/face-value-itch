import { showCoinAlbum } from "./slots.js";

export function openBook(game, panel, volume, items, pending, onClose) {
  const { el, sound, state, save, money, plural, describe, worth, silver, photo } = game;
  const title = volume?.title || 'All finds';
  let index = 0, closed = false, confirming = false;
  const page = el('div.folio-spread');
  const bottom = el('div.folio-bottom');
  const bar = el('div.folio-bar');
  const album = el('div.folio', { 'aria-label': title, role: 'region', tabindex: '-1' }, bar, page, bottom);
  album.style.setProperty('--cloth', volume?.color || '#4b3325');
  panel.append(album);

  const button = (name, onclick, disabled = false) => el('button.btn', { onclick, disabled }, name);

  function close(sold = false) {
    closed = true;
    sound.paper(0.5);
    album.remove();
    onClose(sold);
  }
  const returnButton = button('‹  Album shelf', () => close());
  bar.append(returnButton);

  function mountPhoto(item, holder, window, front = 0) {
    let face = front;
    async function draw(which) {
      try {
        const image = await photo(item, which);
        if (closed || !holder.isConnected || face !== which) return;
        if (!image) throw new Error('No preview');
        window.replaceChildren(image);
      } catch {
        if (holder.isConnected && face === which) window.replaceChildren('Retry');
      }
    }
    holder.addEventListener('click', () => {
      if (window.querySelector('canvas')) {
        face ^= 1;
        sound.flip();
      }
      holder.setAttribute('aria-pressed', String(face !== front));
      draw(face);
    });
    return { holder, render: () => draw(front) };
  }

  // Only draw the visible spread. A page turn cancels the rest of the queue.
  async function renderPage(leaf, renderers) {
    for (const render of renderers) {
      if (closed || !leaf.isConnected) return;
      await render();
    }
  }

  if (volume && volume.id !== 'notes') {
    const key = showCoinAlbum(game, volume, items, pending, {
      album, bar, page, bottom, button, mountPhoto, renderPage
    });
    return { close, key };
  }

  // Notes and All finds keep the original acquisition order, newest first.
  const label = volume ? 'note' : 'keeper';
  const value = items.reduce((sum, item) => sum + worth(item), 0);
  const bullion = items.filter(item => silver(item) > 0);
  const ounces = bullion.reduce((sum, item) => sum + silver(item), 0);
  const spreads = [[[], []]];
  let filled = 0;
  for (const item of items.slice().reverse()) {
    if (item.note && filled % 2) filled++;
    if (filled >= 8) {
      spreads.push([[], []]);
      filled = 0;
    }
    spreads.at(-1)[filled < 4 ? 0 : 1].push(item);
    filled += item.note ? 2 : 1;
  }
  if (items.length) bar.append(el('p', 'Select a find to turn it over.'));

  function sale() {
    if (volume || !bullion.length) return;
    const price = Math.floor(bullion.reduce((sum, item) => sum + worth(item), 0) * 100) / 100;
    const shop = el('div.folio-shop');
    const offer = 'Sell ' + plural(bullion.length, 'silver coin') + ' for ' + money(price, true);
    const cancel = () => {
      confirming = false;
      shop.replaceChildren(sell);
      sell.focus();
    };
    const sell = button(offer, () => {
      confirming = true;
      const keep = button('Keep them', cancel);
      shop.replaceChildren(keep, button('Confirm sale · ' + money(price, true), () => {
        const sold = new Set(bullion);
        state.finds = state.finds.filter(item => !sold.has(item));
        state.savings = Math.round((state.savings + price) * 100) / 100;
        save();
        sound.many(14, 0.5, 0.05, 'half', 'silver');
        close(true);
      }));
      keep.focus();
    });
    shop.append(sell);
    bottom.append(shop);
  }

  function mount(item) {
    const caption = describe(item);
    const window = el('span.window');
    const details = (caption.why || caption.name) + ' · ' + money(worth(item), true);
    const holder = el('button.flip' + (item.note ? '.bill' : ''), {
      title: caption.facts + ' · Turn over',
      'aria-label': caption.date + ' ' + caption.name + '. Turn over',
      'aria-pressed': 'false'
    }, window, el('b', item.note ? caption.date : caption.short), el('span', details));
    return mountPhoto(item, holder, window);
  }

  function turn(next) {
    if (next < 0 || next >= spreads.length) return;
    index = next;
    confirming = false;
    sound.paper(0.6);
    const renderers = [];
    const summary = plural(items.length, label) + (items.length ? ' · About ' + money(value, true) : '');
    const extra = ounces ? plural(bullion.length, 'silver coin') + ' · ' + ounces.toFixed(2) + ' troy oz' : '';
    const leaves = spreads[index].map((finds, side) => {
      const header = el('div.folio-head', side ?
        [el('strong', summary), extra ? el('small', extra) : null] :
        [el('small', volume ? (volume.id==='notes'?'PRAIRIE & MAIN':'UNITED STATES') + '   ·   VOL. ' + volume.number : 'COLLECTION'),
          el('h2', title)]);
      const leaf = el('section.folio-leaf', header);
      if (!items.length && !side) {
        leaf.append(el('div.first-find',
          el('div.folio-stamp', { 'aria-hidden': 'true' }, volume.mark),
          el('h3', pending ? 'Still on the desk' : 'Your first find'),
          el('p', pending
            ? 'You kept ' + plural(pending, label) + ' for this album. Return the rest to the bank to file them.'
            : 'Keep a bill at the sorting desk. It goes here when you return the rest to the bank.')));
      } else {
        const grid = el('div.finds');
        let used = 0;
        for (const item of finds) {
          if (item.note && used % 2) {
            grid.append(el('i.vacant', { 'aria-hidden': 'true' }));
            used++;
          }
          const { holder, render } = mount(item);
          grid.append(holder);
          renderers.push(render);
          used += item.note ? 2 : 1;
        }
        const notes = volume?.id === 'notes';
        for (; used < 4; used += notes ? 2 : 1)
          grid.append(el('i.vacant' + (notes ? '.bill' : ''), { 'aria-hidden': 'true' }));
        leaf.append(grid);
      }
      leaf.append(el('div.folio-number', String(index * 2 + side + 1)));
      return leaf;
    });
    page.replaceChildren(...leaves);
    const first = 2 * index + 1;
    const pages = el('span', { 'aria-live': 'polite' }, 'Pages ' + first + '–' + (first + 1) + ' of ' + spreads.length * 2);
    bottom.replaceChildren();
    if (spreads.length > 1) {
      bottom.append(el('div.folio-turn', button('‹ Previous', () => turn(index - 1), !index),
        pages, button('Next ›', () => turn(index + 1), index === spreads.length - 1)));
    } else if (pending && items.length) {
      bottom.append(el('p', pending + ' more at the desk. Return the rest to file them.'));
    }
    sale();
    album.scrollTop = 0;
    album.focus({ preventScroll: true });
    renderPage(leaves[0], renderers);
  }
  turn(0);
  function key(event) {
    if (confirming || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turn(index + (event.key === 'ArrowLeft' ? -1 : 1));
  }
  return { close, key };
}
