export function makeCabinet(desk, volumes, three, photo, plural) {
  const { Group, Mesh, Material, RoundedBox, Plane, Cylinder, Circle, Ring, Light, Vector, canvas,
    texture, grain, shadow, radians, wrapper, exampleCoin } = three;
  const cabinet = new Group();
  cabinet.name = 'Album cabinet';
  cabinet.position.set(-16, 23, -69);
  desk.scene.add(cabinet);
  const center = cabinet.position.clone().add(new Vector(0, 29, 0));
  const width = 20, height = 25, pitch = 23.6;
  const gold = new Material({ color: 0xc39449, metalness: 0.75, roughness: 0.34 });
  const pages = new Material({ color: 0xe7d8b3, roughness: 0.88 });
  const wood = desk.scene.children.find(o => o.isMesh && o.material.map && o.material.roughnessMap).material;
  const stain = (color) => {
    const mat = wood.clone();
    mat.color.set(color);
    return mat;
  };
  const walnut = stain(0xbb906e), trim = stain(0x865a45), backing = stain(0x805346);
  const dark = new Material({ color: 0x271713, roughness: 0.89 });
  const add = (parent, object, x, y, z) => {
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  };
  function mesh(parent, geometry, material, x, y, z, cast = true) {
    const object = add(parent, new Mesh(geometry, material), x, y, z);
    object.castShadow = cast;
    object.receiveShadow = true;
    return object;
  }
  function box(parent, w, h, d, x, y, z, material, radius = 0.07) {
    return mesh(parent, new RoundedBox(w, h, d, 2, radius), material, x, y, z);
  }
  // Keep the grain at furniture scale and aligned with each cut.
  function board(parent, w, h, d, x, y, z, mat, r = 0.1) {
    const piece = box(parent, w, h, d, x, y, z, mat, r);
    const { position: p, uv, normal } = piece.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const u = Math.abs(normal.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i);
      const v = Math.abs(normal.getY(i)) > 0.7 ? -p.getZ(i) : p.getY(i);
      const vertical = h > w;
      uv.setXY(i, 0.5 + (vertical ? v : u) / 132, 0.5 + (vertical ? u : v) / 73 + Math.sin(y) * 0.1);
    }
    return piece;
  }
  function contact(parent, x, y, z, w, d, opacity = 0.7, spread = 1.3) {
    return add(parent, shadow(w, d, { out: spread, inn: 0.5, opacity }), x, y + 0.025, z);
  }

  const wall = texture(canvas(384, 384, (g, w, h) => {
    g.fillStyle = '#485849';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 96) {
      g.fillStyle = 'rgba(24,32,23,.17)';
      g.fillRect(x, 0, 43, h);
      g.fillStyle = 'rgba(191,164,110,.3)';
      g.fillRect(x + 46, 0, 2, h);
      g.fillRect(x + 52, 0, 2, h);
    }
    grain(g, w, h, { seed: 17, amt: 0.13 });
  }), { repeat: [20, 11] });
  mesh(cabinet, new Plane(460, 320), new Material({ map: wall }), 0, 51, -20, false);
  const frame = add(cabinet, new Group(), 0, 0, 0);
  const uprights = add(frame, new Group(), 0, 0, 0);
  const crown = add(frame, new Group(), 0, 0, 0);
  const rails = [];
  board(uprights, 103, 68, 1.8, 0, 30.7, -16.6, backing);
  for (const x of [-39, -26, -13, 0, 13, 26, 39]) {
    box(uprights, 0.12, 65, 0.1, x, 31, -15.67, dark);
  }
  for (const x of [-51.5, 51.5]) {
    board(uprights, 3.3, 65, 23, x, 30.5, -6.6, walnut, 0.27);
    board(uprights, 4.1, 64, 1.2, x, 30.5, 5.3, trim, 0.32);
    board(uprights, 3.2, 63, 0.65, x, 30.5, 6, walnut, 0.28);
    for (const dx of [-0.91, 0.91]) {
      box(uprights, 0.07, 62.7, 0.06, x + dx, 30.5, 6.33, gold);
    }
    const shade = contact(uprights, x * 1.04, 30, -19.9, 5, 69, 0.85, 8);
    shade.rotation.x = 0;
  }
  for (const [i, y] of [0, 32, 64, 96, 128].entries()) {
    const shelf = add(frame, new Group(), 0, 0, 0);
    rails.push(shelf);
    const span = i === 0 || i === 4 ? 109 : 102;
    board(shelf, span, 2.45, 24, 0, y - 1.23, -5.7, walnut, 0.24);
    board(shelf, span + 0.7, 0.68, 1.55, 0, y - 0.32, 6.7, walnut, 0.26);
    board(shelf, span - 0.4, 0.52, 1.2, 0, y - 2.3, 6.3, trim, 0.19);
    box(shelf, span - 1, 0.085, 0.08, 0, y - 1.43, 6.34, gold);
    if (i !== 4) {
      contact(shelf, 0, y, -13, 98, 6, 0.8, 5);
      const shade = contact(shelf, 0, y + 29.6, -15.5, 100, 4, 0.93, 9);
      shade.rotation.x = 0;
    }
  }
  board(crown, 106, 2.9, 22.6, 0, 65.3, -5.5, trim, 0.45);
  board(crown, 111, 1.35, 25, 0, 67, -5, walnut, 0.42);
  board(frame, 106, 1.4, 23, 0, -3.12, -5.5, trim, 0.43);
  for (const x of [-45, 45]) {
    board(frame, 4, 15, 4, x, -11, -15, walnut, 0.23);
    const brace = board(frame, 3, 17.5, 3, x, -10, -9.3, walnut, 0.25);
    brace.rotation.x = radians(42);
  }
  // Soft warm light on the bindings, separate from the working lamp on the mat.
  const light = add(cabinet, new Light(0xffe6bf, 16300, 0, radians(48), 0.84, 2), -16, 63, 64);
  add(cabinet, light.target, 1, 29, -2);
  light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536);
  light.shadow.camera.near = 38;
  light.shadow.camera.far = 131;
  light.shadow.normalBias = 0.027;
  light.shadow.bias = -0.00022;
  light.shadow.radius = 3;

  // A few well-used reference books and paper rolls at one end of the shelf.
  const stack = add(cabinet, new Group(), 0, 0, 0);
  const references = [
    ['UNITED STATES COINS', '#71392b', 2.5, -5],
    ['THE MINT  •  1946', '#293843', 1.8, 3],
    ['Grading by Hand', '#545236', 2.1, -8],
  ];
  let top = 0;
  for (const [title, color, thick, yaw] of references) {
    const book = add(stack, new Group(), -43.1, top, -3.6);
    book.rotation.y = radians(yaw);
    const binding = new Material({ color });
    for (const y of [0.1, thick - 0.1]) box(book, 12, 0.2, 11, 0, y, 0, binding);
    box(book, 11.65, thick - 0.3, 10.2, 0, thick / 2, 0, pages);
    box(book, 12, thick, 1.1, 0, thick / 2, 5.1, binding, 0.36);
    const map = texture(canvas(512, 88, g => {
      g.fillStyle = color;
      g.fillRect(0, 0, 512, 88);
      g.fillStyle = '#e2c17e';
      g.font = '35px "Goudy Bookletter 1911", serif';
      g.textAlign = 'center';
      g.fillText(title, 256, 55, 395);
      for (const x of [28, 35, 477, 484]) g.fillRect(x, 0, 2.5, 88);
    }));
    mesh(book, new Plane(11.6, thick - 0.5), new Material({ map }), 0, thick / 2, 5.66, false);
    contact(book, 0, 0, 0, 12, 11);
    top += thick;
  }
  const paper = wrapper('cent', 'bwr');
  for (const [y, z] of [[1, 0], [1, -2], [2.73, -1]]) {
    const roll = mesh(stack, new Cylinder(1, 1, 8, 32), [paper, trim, trim], -42.7, top + y, z - 2);
    roll.rotation.set(0, 0.23, Math.PI / 2);
  }

  // A brass-rimmed display stand on the opposite end.
  const stand = add(cabinet, new Group(), 42, 0, -3);
  stand.rotation.y = -0.23;
  board(stand, 10, 1.35, 8, 0, 0.7, 0, trim, 0.38);
  board(stand, 8.8, 0.56, 7, 0, 1.55, 0, walnut, 0.22);
  contact(stand, 0, 0, 0, 10, 8);
  mesh(stand, new Cylinder(0.36, 0.68, 6, 22), gold, 0, 4.6, -0.3);
  mesh(stand, new Ring(5.24, 0.33, 12, 64), gold, 0, 11, 0);
  const inset = mesh(stand, new Cylinder(5.1, 5.1, 0.62, 56), dark, 0, 11, 0);
  inset.rotation.x = Math.PI / 2;
  const disc = new Material({ color: 0x251a14, roughness: 0.44 });
  mesh(stand, new Circle(5.04, 72), disc, 0, 11, 0.33, false);
  photo(exampleCoin('half', 'walker', 1943, 'S'), 1).then(shot => {
    if (!shot) return;
    disc.color.set(0xffffff);
    disc.map = texture(shot);
    disc.needsUpdate = true;
  }).catch(() => {});

  // Letterpress cover artwork is drawn once per change in the number or last find.
  function cover(g, volume, count, image) {
    const w = 640, h = 800, mid = 344;
    g.fillStyle = volume.color;
    g.fillRect(0, 0, w, h);
    const hinge = g.createLinearGradient(0, 0, w, 0);
    for (const [t, color] of [[0,'#0007'], [.033,'#fff2'], [.065,'#0002'], [.077,'#0009'],
      [.09,'#fff1'], [.23,'#0000'], [.93,'#0001'], [1,'#0005']]) hinge.addColorStop(t, color);
    g.fillStyle = hinge;
    g.fillRect(0, 0, w, h);
    grain(g, w, h, { seed: 37, amt: 0.16, fibres: 4300 });
    const foil = g.createLinearGradient(120, 130, 470, 710);
    for (const [t,c] of [[0,'#c99650'], [.24,'#fff2c1'], [.47,'#d6a758'], [.77,'#ffedb0'], [1,'#c69048']])
      foil.addColorStop(t,c);
    g.fillStyle = g.strokeStyle = foil;
    g.lineWidth = 3.5;
    g.strokeRect(84, 32, 520, 735);
    g.lineWidth = 1.6;
    g.strokeRect(94, 42, 500, 715);
    // Clipped corners, tooling and the raised bands across the spine.
    for (const x of [94, 594]) for (const y of [42, 757]) {
      g.save();
      g.translate(x, y);
      g.scale(x === 94 ? 1 : -1, y === 42 ? 1 : -1);
      g.beginPath();
      g.arc(0, 0, 34, 0, Math.PI / 2);
      g.stroke();
      g.beginPath();
      g.arc(13, 13, 4, 0, 7);
      g.fill();
      g.restore();
    }
    for (const y of [65, 77, 722, 734]) g.fillRect(0, y, 40, 3);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#000a';
    g.shadowOffsetY = 3;
    g.shadowBlur = 2;
    const text = (s, y, size, max, spacing) => {
      g.letterSpacing = spacing + 'px';
      g.font = size + 'px "Goudy Bookletter 1911", Georgia, serif';
      g.fillText(s, mid + spacing / 2, y, max);
    };
    text(volume.id==='notes'?'PRAIRIE & MAIN':'UNITED STATES', 116, 28, 410, 6);
    text(volume.title, 203, volume.title.length > 10 ? 74 : 86, 462, 0);
    const note = volume.id === 'notes';
    function rim(radius) {
      g.beginPath();
      if (note) {
        const pad = radius - 120;
        g.rect(mid - 192 - pad, 420 - 83 - pad, 384 + pad * 2, 166 + pad * 2);
      } else g.arc(mid, 420, radius, 0, Math.PI * 2);
    }
    g.lineWidth = 3;
    for (const r of [124, 134]) { rim(r); g.stroke(); }
    g.shadowBlur = g.shadowOffsetY = 0;
    g.save();
    rim(119);
    g.clip();
    if (image) {
      if (note) g.drawImage(image, mid - 192, 337, 384, 166);
      else g.drawImage(image, mid - 139, 281, 278, 278);
    } else {
      g.fillStyle = '#201b16';
      g.fillRect(112, 264, 464, 310);
      g.fillStyle = foil;
      text(volume.mark, 427, 88, 210, 0);
    }
    g.restore();
    for (const x of [mid - 175, mid + 175]) g.fillRect(x - 34, 622, 68, 2);
    text('VOL. ' + volume.number, 625, 32, 218, 4);
    g.fillStyle = count ? '#fff0c2' : '#e4cca6';
    text(count ? plural(count, note ? 'note' : 'coin') : 'Empty', 700, 50, 390, 1);
  }

  const albums = volumes.map((volume, index) => {
    let row = 0;
    const wideX = (index < 4 ? index - 1.5 : index - 5) * pitch;
    const pivot = add(cabinet, new Group(), 0, row + 0.03, -0.9);
    const yaw = radians([-6, 3, -3, 6, 4, -4, 5][index]);
    pivot.rotation.y = yaw;
    const book = add(pivot, new Group(), 0, 0.48, 0);
    book.rotation.x = -0.128;
    const cloth = new Material({ color: volume.color, roughness: 0.61 });
    box(book, width - 0.6, height - 0.65, 3.05, 0, height / 2, 0, pages, 0.1);
    box(book, width, height, 0.42, 0, height / 2, -1.71, cloth, 0.18);
    box(book, width, height, 0.42, 0, height / 2, 1.71, cloth, 0.18);
    box(book, 1.45, height, 3.82, -9.33, height / 2, 0, cloth, 0.54);
    const art = document.createElement('canvas');
    art.width = 640;
    art.height = 800;
    const map = texture(art);
    const face = mesh(book, new Plane(width - 0.16, height - 0.16),
      new Material({ map, roughness: 0.68 }), 0, height / 2, 1.94, false);
    contact(pivot, 0, 0, -0.18, width, 4, 0.93, 1.7);
    const shade = contact(cabinet, 0, row + 12, -15.5, width + 1, height, 0.8, 5);
    shade.rotation.x = 0;
    let last, size = -1, serial = 0, lift = 0;
    return {
      volume, face,
      position(tall) {
        row = tall ? 32 * (3 - Math.floor(index / 2)) : (index < 4 ? 32 : 0);
        pivot.position.x = shade.position.x = tall ? (index % 2 - 0.5) * pitch : wideX;
        shade.position.y = row + 12;
      },
      file(items) {
        const item = items.at(-1);
        if (size === items.length && last === item) return;
        last = item;
        size = items.length;
        const generation = ++serial;
        const draw = (shot) => {
          if (generation !== serial) return;
          cover(art.getContext('2d', { willReadFrequently: true }), volume, size, shot);
          map.needsUpdate = true;
        };
        draw();
        const sample = volume.id === 'notes'
          ? { note: true, face: 1, type: 'b1', series: '2021', pre: 'E', num: 21315070,
              suf: 'D', wear: 0.12, seed: 421, up: 1 }
          : exampleCoin(volume.id, ...volume.issue);
        photo(item || sample, 0).then(draw).catch(() => {});
      },
      update(dt, active) {
        const target = active ? 1 : 0;
        lift += (target - lift) * (1 - Math.exp(-dt * 13));
        pivot.position.z = -0.9 + lift * 4;
        pivot.position.y = row + 0.03 + lift * 0.87;
        pivot.rotation.y = yaw * (1 - lift);
        face.material.emissive.setRGB(0.045 * lift, 0.033 * lift, 0.018 * lift);
      }
    };
  });
  // On a narrow screen stack the same seven books two across. Keep the
  // volumes full size, moving just the joinery and the two bookends.
  let narrow;
  function arrange(tall) {
    if (tall === narrow) return;
    narrow = tall;
    frame.scale.x = tall ? 0.54 : 1;
    uprights.scale.y = tall ? 2 : 1;
    crown.position.y = tall ? 64 : 0;
    rails[2].visible = rails[3].visible = tall;
    rails[4].position.y = tall ? 0 : -64;
    stack.visible = !tall;
    stand.position.x = tall ? pitch / 2 : 42;
    light.position.set(-16, tall ? 87 : 63, tall ? 94 : 64);
    light.target.position.y = tall ? 61 : 29;
    light.intensity = tall ? 31500 : 16300;
    light.shadow.camera.far = tall ? 160 : 131;
    light.shadow.camera.updateProjectionMatrix();
    center.y = cabinet.position.y + (tall ? 68 : 29);
    for (const album of albums) album.position(tall);
  }
  return { cabinet, center, albums, arrange };
}
