(() => {
  'use strict';
  const root = document.querySelector('[data-recipe-key]');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const $$ = s => Array.from(root.querySelectorAll(s));
  const prefix = 'bylynch:recipe:' + root.dataset.recipeKey + ':v1:';
  const read = (key, fallback) => { try { const value = localStorage.getItem(prefix + key); return value === null ? fallback : JSON.parse(value); } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch {} };
  const asSet = value => new Set(Array.isArray(value) ? value.map(String) : []);
  const steps = $$('[data-step]');
  const ingredients = $$('[data-ingredient]');
  const done = asSet(read('steps', []));
  const checked = asSet(read('ingredients', []));
  function renderChecks() {
    let completed = 0;
    for (const step of steps) {
      const active = done.has(step.dataset.step);
      step.classList.toggle('is-done', active);
      const button = step.querySelector('[data-complete]');
      button.textContent = active ? 'Completed · undo' : 'Mark done';
      button.setAttribute('aria-pressed', String(active));
      if (active) completed++;
    }
    for (const input of ingredients) input.checked = checked.has(input.dataset.ingredient);
    $('[data-progress-text]').textContent = completed + ' of ' + steps.length + ' steps';
    $('[data-progress]').value = completed;
  }
  for (const step of steps) step.querySelector('[data-complete]').addEventListener('click', () => {
    const id = step.dataset.step;
    if (done.has(id)) done.delete(id); else done.add(id);
    write('steps', [...done]); renderChecks();
  });
  for (const input of ingredients) input.addEventListener('change', () => {
    const id = input.dataset.ingredient;
    if (input.checked) checked.add(id); else checked.delete(id);
    write('ingredients', [...checked]); renderChecks();
  });
  $('[data-reset]').addEventListener('click', () => {
    if (!window.confirm('Clear all ingredient and step checkmarks?')) return;
    done.clear(); checked.clear(); write('steps', []); write('ingredients', []); renderChecks();
  });
  const textButton = $('[data-text-size]');
  let large = read('largeText', false) === true;
  function renderText() { root.classList.toggle('is-large', large); textButton.textContent = large ? 'Regular text' : 'Larger text'; textButton.setAttribute('aria-pressed', String(large)); }
  textButton.addEventListener('click', () => { large = !large; write('largeText', large); renderText(); });
  const saved = read('timer', null);
  let timer = saved && typeof saved === 'object' && Number.isFinite(saved.end) && Number.isFinite(saved.remaining) && typeof saved.label === 'string' ? saved : null;
  const clock = $('[data-clock]'), mini = $('[data-mini-clock]'), label = $('[data-timer-label]'), pause = $('[data-pause]'), clear = $('[data-clear]');
  let audio;
  function unlockAudio() { try { const Audio = window.AudioContext || window.webkitAudioContext; if (Audio) { audio ||= new Audio(); if (audio.state === 'suspended') audio.resume().catch(() => {}); } } catch {} }
  function chime() { try { if (!audio || audio.state !== 'running') return; for (const delay of [0, .23, .48]) { const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + delay; osc.frequency.value = 880; osc.connect(gain); gain.connect(audio.destination); gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.1, t + .01); gain.gain.exponentialRampToValueAtTime(.0001, t + .19); osc.start(t); osc.stop(t + .21); } } catch {} }
  const remaining = () => timer ? Math.max(0, Math.ceil(timer.running ? (timer.end - Date.now()) / 1000 : timer.remaining)) : 0;
  const format = seconds => { const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60, pad = n => String(n).padStart(2, '0'); return (h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s); };
  function setLabel(text) { if (label.textContent !== text) label.textContent = text; }
  function renderTimer() {
    const seconds = remaining();
    const display = format(seconds);
    clock.textContent = mini.textContent = display;
    pause.disabled = !timer || seconds === 0;
    clear.disabled = !timer;
    pause.textContent = timer && !timer.running && seconds > 0 ? 'Resume' : 'Pause';
    if (!timer) { setLabel('Choose a timer'); return; }
    setLabel(seconds === 0 ? timer.label + ' · Time to check' : timer.label);
    if (timer.running && seconds === 0) { timer.running = false; timer.remaining = 0; write('timer', timer); chime(); window.alert('Kitchen timer finished: ' + timer.label); }
  }
  function start(minutes, name) {
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) return;
    unlockAudio();
    timer = { running: true, end: Date.now() + minutes * 60000, remaining: minutes * 60, label: name };
    write('timer', timer); renderTimer();
  }
  for (const button of $$('[data-minutes]')) button.addEventListener('click', () => start(Number(button.dataset.minutes), button.dataset.label || 'Kitchen timer'));
  $('[data-custom-timer]').addEventListener('click', () => {
    const input = $('#recipe-minutes');
    if (input.reportValidity()) start(Number(input.value), 'Custom timer');
  });
  pause.addEventListener('click', () => {
    if (!timer || remaining() <= 0) return;
    unlockAudio();
    if (timer.running) { timer.remaining = remaining(); timer.running = false; }
    else { timer.end = Date.now() + timer.remaining * 1000; timer.running = true; }
    write('timer', timer); renderTimer();
  });
  clear.addEventListener('click', () => { timer = null; write('timer', null); renderTimer(); });
  renderChecks(); renderText();
  for (const element of $$('[data-enhanced], [data-text-size]')) element.hidden = false;
  renderTimer(); window.setInterval(renderTimer, 500);
  document.addEventListener('visibilitychange', renderTimer);
})();
