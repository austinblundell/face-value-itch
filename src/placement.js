import { wheat } from "./coins.js";
import { showCoinAlbum } from "./slots.js";

function liftCoin(game, desk, coin, from, face) {
  const { r, hero, cam } = desk;
  const { Scene, Mesh, canvas } = game.three;
  // A fast K or swipe can get ahead of the high resolution inspection mesh.
  // set() immediately strikes both faces from the already loaded roll atlas.
  if (hero.coin !== coin) hero.set(coin).catch(() => {});
  const scene = new Scene();
  scene.environment = desk.scene.environment;
  for (const light of desk.scene.children.filter(node => node.isLight)) {
    const copy = light.clone();
    copy.castShadow = false;
    if (copy.target) copy.target.updateMatrixWorld();
    scene.add(copy);
  }
  const mesh = new Mesh(hero.mesh.geometry, hero.mesh.material);
  if (wheat.issue(coin) && hero.u.fvPrelit) hero.u.fvPrelit.value = 0;
  mesh.position.copy(from.p);
  mesh.scale.copy(from.s);
  scene.add(mesh);
  const start = from.p.clone().project(cam);
  const depth = -from.p.clone().applyMatrix4(cam.matrixWorldInverse).z;
  const w = game.ui.root.clientWidth, h = game.ui.root.clientHeight;
  const x = (start.x + 1) * w / 2, y = (1 - start.y) * h / 2;
  const diameter = from.s.x * h * cam.projectionMatrix.elements[5] / depth;
  const pad = 1.36, span = diameter * pad;
  const camera = cam.clone();
  camera.setViewOffset(w, h, x - span / 2, y - span / 2, span, span);
  mesh.quaternion.copy(cam.quaternion);
  mesh.rotateX(Math.PI / 2 + face * Math.PI);
  const facing = mesh.quaternion.clone();
  const buffer = r.domElement;
  const size = Math.min(buffer.width, buffer.height, 1024, Math.ceil(span * r.getPixelRatio()));
  const layer = canvas(size, size, () => {});
  const ctx = layer.getContext('2d');
  layer.className = 'keeper-coin';
  layer.style.width = layer.style.height = span + 'px';
  function draw(t, pocket) {
    const arch = Math.sin(Math.PI * t);
    const end = pocket.getBoundingClientRect();
    const left = x + (end.x + end.width / 2 - x) * t;
    const top = y + (end.y + end.height / 2 - y) * t - arch * h * .105;
    const scale = 1 + (end.width / diameter - 1) * t;
    const move = 'translate3d(' + left + 'px,' + top + 'px,0) translate(-50%,-50%) ';
    layer.style.transform = move + 'scale(' + scale + ')';
    // Project the real silhouette, including the thin edge halfway through a flip.
    layer.style.filter = 'drop-shadow(0 ' + (9 + arch * 30) + 'px ' +
      (5 + arch * 12) + 'px rgb(38 19 5 / ' + (.55 - arch * .22) + '))';

    // Orient the struck coin just as in the album, including reverse-first
    // series. Slerp from the player's actual tilt or partially completed flip.
    mesh.quaternion.slerpQuaternions(from.q, facing, t);
    mesh.rotateY(arch * .16);
    mesh.rotateZ(-arch * .22);

    const pixels = Math.min(size, buffer.width, buffer.height);
    const viewport = pixels / r.getPixelRatio();
    const alpha = r.getClearAlpha();
    try {
      r.setClearAlpha(0);
      r.setViewport(0, 0, viewport, viewport);
      r.render(scene, camera);
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(buffer, 0, buffer.height - pixels, pixels, pixels, 0, 0, size, size);
    } finally {
      r.setClearAlpha(alpha);
      r.setViewport(0, 0, buffer.width / r.getPixelRatio(), buffer.height / r.getPixelRatio());
    }
  }
  return { layer, draw };
}
export function placeCoin(game, volume, coin, from) {
  const { ui, el, state, sound, photo } = game;
  const desk = game.desk();
  if (!volume || ui.busy || game.here() !== 'desk' || state.lot?.kept.at(-1) !== coin) return;
  const page = el('div.folio-spread', { 'aria-hidden': 'true' });
  const album = el('section.folio.keeper-album', page);
  album.style.setProperty('--cloth', volume.color);
  const items = state.finds.concat(state.lot.kept.slice(0, -1));
  let seated = false;
  const slot = showCoinAlbum(game, volume, items, 0, {
    album, page, preview: coin,
    mountPhoto(item, holder, pocket, face) {
      return { render: async () => {
        if (!holder.isConnected || !holder.offsetWidth || seated && holder === slot.holder) return;
        const image = await photo(item, face).catch(() => null);
        if (image && holder.isConnected && !(seated && holder === slot.holder))
          pocket.replaceChildren(image);
      } };
    }
  });
  if (!slot) return; // Unreadable date or an issue outside the checklist.
  const { holder, pocket, face, count, label } = slot;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flight = liftCoin(game, desk, coin, from, face);
  const leaf = holder.closest('.folio-leaf');
  leaf.classList.add('keeper-leaf');
  holder.classList.add('keeper-destination');
  const caption = el('div.keeper-caption', el('strong', label),
    count ? el('span', 'Copy ' + (count + 1)) : null);
  // Cache the now stationary roll without the hero. No second desk pass or
  // double exposure of the next coin while the album is out.
  desk.hero.mesh.visible = false;
  desk.render();
  const surface = desk.r.domElement;
  const table = game.three.canvas(surface.width, surface.height, ctx => ctx.drawImage(surface, 0, 0));
  table.className = 'keeper-table';
  const panel = el('div.keeper-view', { 'aria-label': volume.title + ' · ' + label +
    (count ? ', copy ' + (count + 1) : '') }, table, album, flight.layer);
  album.append(caption);

  // The shared photo queue is serialized. Give the new coin first priority
  // and never let a delayed portrait of an older copy overwrite its successor.
  let portrait;
  async function pictures() {
    portrait = await photo(coin, face).catch(() => null);
    for (const render of slot.renderers) {
      if (!panel.isConnected) break;
      await render();
    }
  }
  function seat() {
    seated = true;
    holder.classList.remove('unfilled');
    holder.classList.add('flip');
    if (portrait) pocket.replaceChildren(portrait);
    else {
      // A slow high-detail pack must not stall the roll. Use the final live
      // frame of this exact coin if its normal album photo isn't ready.
      flight.layer.removeAttribute('style');
      flight.layer.className = 'keeper-imprint';
      pocket.replaceChildren(flight.layer);
    }
    if (count) {
      holder.querySelector('.copies')?.remove();
      holder.append(el('i.copies', '×' + (count + 1)));
    }
    if (portrait) flight.layer.remove();
    panel.dataset.phase = 'seated';
    sound.drop(coin);
  }

  const previous = game.scene();
  function smooth(value) {
    const v = Math.min(1, Math.max(0, value));
    return v * v * (3 - 2 * v);
  }
  const land = reduced ? .06 : .74;
  const leave = land + (reduced ? .28 : .38);
  const duration = leave + (reduced ? .1 : .27);
  let elapsed = 0, finished = false;
  return new Promise(resolve => {
    function finish(error) {
      if (finished) return;
      finished = true;
      if (error) console.warn('Album preview unavailable', error);
      game.move('desk', previous);
      ui.root.classList.remove('placing-coin');
      if (ui.veil.contains(panel)) ui.close();
      resolve();
    }
    const view = {
      update(dt) {
        elapsed += dt;
        // Ease the next coin back up from the row under the retreating album.
        if (elapsed > leave && desk.order.length && !desk.autoRate) desk.update(dt);
      },
      render() {
        try {
          if (elapsed >= duration || !panel.isConnected) return finish();
          const open = smooth(elapsed / (reduced ? land : .31));
          const close = smooth((elapsed - leave) / (duration - leave));
          const visible = open * (1 - close);
          panel.style.opacity = 1 - close;
          album.style.opacity = open;
          if (!reduced) {
            page.style.transform = 'perspective(1250px) translateY(' + ((1 - visible) * 13) +
              '%) rotateX(' + ((1 - visible) * 14) + 'deg) scale(' + (.88 + .12 * visible) + ')';
          }
          if (!seated) {
            desk.hero.mesh.visible = false;
            const t = reduced ? 1 : smooth((elapsed - .055) / (land - .055));
            flight.draw(t, pocket);
            if (elapsed >= land) seat();
          }
          if (close) panel.dataset.phase = 'returning';
        } catch (error) {
          finish(error);
        } finally {
          if (elapsed >= leave || finished) desk.render();
        }
      }
    };
    try {
      panel.dataset.phase = 'flying';
      panel.addEventListener('keydown', e => {
        if (e.key === 'Tab' || e.key === 'Escape') e.preventDefault();
        if (e.key === 'Escape') elapsed = duration;
      });
      ui.root.classList.add('placing-coin');
      ui.open(panel, { closable: false });
      game.move('desk', view);
      pictures().catch(() => {});
      sound.paper(.35);
      view.render();
    } catch (error) {
      finish(error);
    }
  });
}
