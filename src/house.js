import { makeCabinet } from "./cabinet.js";
import { openBook } from "./book.js";
import { placeCoin } from "./placement.js";

export function createHouse(game) {
  const { ui, el, state, sound, money, plural, three, photo, worth } = game;
  const { Camera, Vector, Film } = three;
  const volumes = [
    { id: 'cent', title: 'Pennies', color: '#78322b', mark: '1¢', issue: ['wheat', 1909, 'S'] },
    { id: 'nickel', title: 'Nickels', color: '#284f47', mark: '5¢', issue: ['buffalo', 1937, 'D'] },
    { id: 'dime', title: 'Dimes', color: '#2e4568', mark: '10¢', issue: ['mercury', 1941, ''] },
    { id: 'quarter', title: 'Quarters', color: '#704129', mark: '25¢', issue: ['washington_silver', 1932, 'D'] },
    { id: 'half', title: 'Half dollars', color: '#493353', mark: '50¢', issue: ['walker', 1943, 'S'] },
    { id: 'dollar', title: 'Dollar coins', color: '#273e54', mark: '$1', issue: ['sacagawea', 2000, 'P'] },
    { id: 'notes', title: 'Banknotes', color: '#345239', mark: '$' }
  ];
  volumes.forEach((v, i) => v.number = ['I','II','III','IV','V','VI','VII'][i]);
  const filed = (items, id) => id ? items.filter(item => (item.note ? 'notes' : item.den) === id) : items;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let room;

  function open() {
    if (ui.busy || ui.black.classList.contains('on')) return;
    const origin = game.here(), previous = game.scene(), desk = game.desk();
    const fromHunt = origin === 'desk';
    const startingAspect = desk.aspect();
    const before = document.activeElement;
    const keyboard = before?.matches(':focus-visible');
    sound.wake();
    game.hush();
    if (!fromHunt) sound.ambience('home');
    room ||= makeCabinet(desk, volumes, three, photo, plural);
    const { cabinet, center, albums } = room;
    cabinet.visible = true;
    if (!state.lot) {
      desk.tally([]);
      desk.bin.visible = true;
    }
    const camera = new Camera(40, 1, 0.5, 900);
    const buttons = new Map();
    const panel = el('section.house', { 'aria-label': 'Home' });
    const stage = el('div.house-view');
    const heading = el('header.house-heading');
    const controls = el('div.house-targets', { role: 'group', 'aria-label': 'Collection albums' });
    const foot = el('footer.house-foot');
    stage.append(heading, controls, foot);
    panel.append(stage);
    let hover = null, book = null, changed = false;
    let atDesk = false, leaving = false;
    let progress = fromHunt && !reduced.matches ? 0 : 1;

    function leave(next) {
      ui.close();
      next?.();
    }

    function back() {
      if (book) return book.close();
      if (fromHunt) return toDesk();
      if (atDesk) return show(false);
      leave();
    }

    function toDesk() {
      if (fromHunt) {
        atDesk = leaving = stage.hidden = true;
        hover = null;
        panel.focus({ preventScroll: true });
      } else if (state.lot) {
        leave(() => game.takeHome(origin === 'bank' ? 'bank' : null));
      } else show(true);
    }

    const button = (name, onclick, main = false) =>
      el('button.btn' + (main ? '.main' : ''), { onclick }, name);

    function show(emptyDesk) {
      atDesk = emptyDesk;
      hover = null;
      // Only put visible buttons in the game's modal focus loop.
      if (atDesk) controls.remove();
      else heading.after(controls);
      const count = state.finds.length;
      const stats = count ? plural(count, 'keeper') + ' · About ' +
        money(state.finds.reduce((sum, item) => sum + worth(item), 0), true) : 'No finds filed yet';
      const bank = () => leave(origin === 'title' ? game.start : undefined);
      const waiting = origin === 'bank' && state.lot && !ui.speech.querySelector('.reply button');
      heading.replaceChildren(
        el('div', el('h2', atDesk ? 'Sorting desk' : 'Album shelf'),
          el('p', atDesk ? money(state.savings, true) + ' in savings' : stats)),
        el('nav',
          !atDesk && count ? button('All finds', () => read(null)) : null,
          atDesk ? button('Album shelf', () => show(false)) :
            !waiting ? button('Sorting desk', toDesk, true) : null,
          origin === 'bank' ? button('Back to the bank', bank) :
            origin === 'title' ? button('Title screen', () => leave()) : null));
      const pending = state.lot?.kept.length || 0;
      foot.replaceChildren();
      if (atDesk) {
        foot.append(el('p', 'Pick up coins or bills at the bank to start sorting.'));
        if (origin === 'title') foot.append(button('Go to the bank', bank, true));
      } else if (pending) {
        foot.append(el('p', pending + ' kept at the desk. Return the rest to the bank to file them.'));
      } else {
        foot.append(el('p', 'Choose an album to open it.'));
      }
      if (!atDesk) {
        for (const album of albums) {
          const { volume } = album;
          const items = filed(state.finds, volume.id);
          album.file(items);
          const label = volume.title + ' · ' + (items.length ? plural(items.length, volume.id === 'notes' ? 'note' : 'coin') : 'Empty');
          buttons.get(album).setAttribute('aria-label', label);
        }
      }
      if (panel.isConnected) panel.focus({ preventScroll: true });
    }

    function read(volume) {
      const trigger = document.activeElement;
      hover = null;
      stage.remove();
      book = openBook(game, panel, volume, filed(state.finds, volume?.id),
        filed(state.lot?.kept || [], volume?.id).length, sold => {
          book = null;
          panel.append(stage);
          if (sold) {
            changed = true;
            show(false);
          }
          if (trigger?.isConnected) trigger.focus({ preventScroll: true });
          else panel.focus({ preventScroll: true });
        });
    }

    for (const album of albums) {
      const target = el('button.house-album', {
        'data-volume': album.volume.id,
        onclick: () => read(album.volume),
        onpointerenter: () => { hover = album; },
        onpointerleave: () => { if (hover === album) hover = null; },
        onfocus: () => { hover = album; },
        onblur: () => { if (hover === album) hover = null; }
      });
      buttons.set(album, target);
      controls.append(target);
    }

    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        back();
      } else if (book) book.key(event);
    });

    // Project each book into a native button so tapping, Tab and screen readers
    // all operate the same physical object, including after a resize.
    const point = new Vector();
    function positionTarget(album, width, height) {
      const { face } = album;
      face.updateWorldMatrix(true, false);
      let left = 1, right = -1, top = -1, bottom = 1;
      for (const x of [-10, 10]) for (const y of [-12.5, 12.5]) {
        point.set(x, y, 0).applyMatrix4(face.matrixWorld).project(camera);
        left = Math.min(left, point.x);
        right = Math.max(right, point.x);
        top = Math.max(top, point.y);
        bottom = Math.min(bottom, point.y);
      }
      const style = buttons.get(album).style;
      style.left = ((1 + left) * width / 2).toFixed(1) + 'px';
      style.top = ((1 - top) * height / 2).toFixed(1) + 'px';
      style.width = ((right - left) * width / 2).toFixed(1) + 'px';
      style.height = ((top - bottom) * height / 2).toFixed(1) + 'px';
    }

    const view = {
      cam: camera, scene: desk.scene,
      update(dt) {
        const width = ui.root.clientWidth, height = ui.root.clientHeight;
        const aspect = width / height;
        const tall = aspect < 0.72;
        room.arrange(tall);
        const delta = reduced.matches ? 1 : dt / 0.68;
        progress = atDesk ? Math.max(0, progress - delta) : Math.min(1, progress + delta);
        if (leaving && progress === 0) return leave();
        const mix = progress * progress * (3 - 2 * progress);
        const deskCamera = fromHunt ? desk.cam.position : new Vector(0, 55, 63);
        const deskTarget = fromHunt ? desk.now.l : new Vector(0, 0, -5);
        const deskFov = fromHunt ? desk.cam.fov : Math.max(42, 2 * Math.atan(29 / (89 * aspect)) * 180 / Math.PI);
        const frameHeight = tall
          ? Math.max(154, 59 / aspect, 131 / Math.max(0.55, 1 - 180 / height))
          : Math.max(82, 108 / aspect, 65 / Math.max(0.55, 1 - 155 / height));
        const distance = Math.max(94, frameHeight * 0.85);
        const shelfFov = Math.atan(frameHeight / (distance * 2)) * 360 / Math.PI;
        camera.aspect = aspect;
        camera.position.copy(deskCamera).lerp(new Vector(center.x, center.y + 5, center.z + distance), mix);
        camera.lookAt(point.copy(deskTarget).lerp(center, mix));
        camera.fov = deskFov * (1 - mix) + shelfFov * mix;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        controls.style.visibility = progress > 0.98 ? 'visible' : 'hidden';
        for (const album of albums) {
          album.update(reduced.matches ? 1 : dt, album === hover);
          if (!book && progress > 0.98) positionTarget(album, width, height);
        }
      },
      render() {
        desk.film ||= new Film(desk.r);
        desk.film.blur = desk.blur;
        desk.film.render(desk.scene, camera, { vignette: 0.68 });
      }
    };

    ui.root.classList.add('visiting-house');
    ui.open(panel, { closable: false, onclose: () => {
      cabinet.visible = false;
      ui.root.classList.remove('visiting-house');
      game.move(origin, previous);
      if (fromHunt && startingAspect !== desk.aspect()) desk.reframe();
      if (!fromHunt) sound.ambience(origin === 'bank' ? 'bank' : null);
      if (changed) game.refresh(origin);
      if (keyboard && before?.isConnected) before.focus({ preventScroll: true });
      else desk.r.domElement.focus({ preventScroll: true });
    } });
    game.move('shelf', view);
    show(false);
    view.update(0);
  }
  return { open, place: (coin, from) => placeCoin(game, volumes.find(v => v.id === coin.den), coin, from), shortcut: () => ({ label: 'Album shelf', short: 'Albums', act: open }) };
}
