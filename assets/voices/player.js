// One dialogue channel, mixed through the same room and master volume as the bank.
window.createFaceValueVoices = function createFaceValueVoices(sound, options, readClip) {
  let current;
  const waiting = { elapsed: 0, shape: '' };
  const morphLeadMs = 40;
  function stop() {
    const line = current;
    current = null;
    if (!line) return;
    line.abort.abort();
    if (line.tail) clearTimeout(line.tail);
    if (line.source && !line.ended) {
      const now = sound.cx.currentTime;
      line.gain.gain.setTargetAtTime(0, now, 0.007);
      line.source.stop(now + 0.035);
    }
    line.actor?.hush();
  }

  async function play(speaker, text, actor) {
    stop();
    const take = window.faceValueCast?.[speaker]?.[text];
    if (!options.voices || !sound.on || !take) return;
    const line = (current = { actor, abort: new AbortController(), index: 0, cues: take.cues });
    try {
      sound.wake();
      const cx = sound.cx;
      if (!cx) {
        current = null;
        return;
      }
      const key = 'voices/' + speaker + '/' + take.id;
      const response = readClip ? await readClip(key)
        : await fetch('assets/' + key + '.ogg', { signal: line.abort.signal });
      if (current !== line) return;
      if (response.ok === false) throw Error('Missing clip ' + key);
      const buffer = await cx.decodeAudioData(await response.arrayBuffer());
      if (current !== line) return;
      const source = (line.source = cx.createBufferSource());
      const gain = (line.gain = cx.createGain());
      source.buffer = buffer;
      gain.gain.value = 0.95;
      source.connect(gain).connect(sound.dry);
      // The audio clock advances as buffers are rendered, ahead of the speakers.
      // Take one estimate per line so a changing estimate cannot skip a syllable.
      const latency = (cx.baseLatency || 0) + (cx.outputLatency || 0);
      const finish = () => {
        if (current !== line) return;
        current = null;
        actor?.hush();
      };
      source.onended = () => {
        line.ended = true;
        gain.disconnect();
        if (current !== line) return;
        const remaining = line.start + buffer.duration - cx.currentTime;
        if (remaining > 0) line.tail = setTimeout(finish, remaining * 1000);
        else finish();
      };
      const start = cx.currentTime;
      line.start = start + latency;
      source.start(start);
      if (actor) actor.talkD = buffer.duration;
    } catch (error) {
      if (current !== line) return;
      current = null;
      console.warn('Voice unavailable, continuing with dialogue text.', error);
    }
  }

  // Face animation follows audio time even if the frame rate drops.
  function sample(actor) {
    const line = current;
    if (!line || line.actor !== actor) return null;
    // Returning null here would let the text animation run while the clip loads.
    if (!line.source || sound.cx.state !== 'running') return waiting;
    const elapsed = sound.cx.currentTime - line.start;
    if (elapsed < 0) return waiting;
    const ms = elapsed * 1000 + morphLeadMs;
    const cues = line.cues;
    while (line.index < cues.length && cues[line.index][0] <= ms) line.index++;
    return { elapsed, shape: cues[line.index - 1]?.[1] || '' };
  }
  return { play, stop, sample };
};
