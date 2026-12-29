(() => {
  const section = document.querySelector('#sites');
  const stage = section.querySelector('.galeria');
  const cards = [...stage.children];
  const filters = section.querySelectorAll('.filtro button');
  const controls = section.querySelector('.controles');
  const [prev,next,pause] = controls.querySelectorAll('button');
  const counter = controls.querySelector('output');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const delay = 4000, visibleCards = 4, bounce = .35, parallax = .5, dim = .5;
  let items = cards, index = 0, timer, drag, outgoing, departing;
  let paused = motion.matches, hovered = false, visible = false;
  let x = 0, y = 0;
  section.classList.add('pilha');
  for (const card of cards) card.querySelector('a').draggable = false;

  function schedule() {
    clearTimeout(timer);
    if (visible && !document.hidden && !paused && !hovered && !drag &&
        !stage.contains(document.activeElement) && items.length > 1) {
      timer = setTimeout(() => swap(1), delay);
    }
  }

  function pose(slot, offset = 0, drop = 0) {
    const scale = Math.min(1.08,stage.clientWidth/640);
    const spread = hovered && !motion.matches ? 1.12 : 1;
    const single = items.length === 1;
    const dx = (single ? 0 : -60) + slot*60*spread + x + offset;
    const dy = (single ? 0 : 80) - slot*70*spread + y + drop;
    return `scale(${scale}) translate(${dx}px,${dy}px) perspective(900px) translateZ(${-slot*90}px) rotate(${offset/15}deg) skewY(6deg)`;
  }

  function layout() {
    items.forEach((card,i) => {
      if (card === departing) return;
      const slot = (i-index+items.length)%items.length;
      card.hidden = slot >= visibleCards - (departing ? 1 : 0);
      card.inert = slot !== 0;
      if (card.hidden) return;
      card.style.zIndex = visibleCards-slot;
      card.style.setProperty('--pose',pose(slot));
      card.style.setProperty('--luz',1-dim*slot/(visibleCards-1));
    });
  }

  function render() {
    layout();
    controls.hidden = items.length < 2;
    counter.textContent = (index+1)+' / '+items.length;
    pause.textContent = paused ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label',paused ? 'Iniciar troca automática' : 'Pausar troca automática');
    schedule();
  }

  function swap(direction, offset = 0) {
    if (items.length < 2) return;
    outgoing?.cancel();
    departing = null;
    const current = items[index];
    const focused = current.contains(document.activeElement);
    const from = pose(0,direction > 0 ? offset : 0);
    index = (index+direction+items.length)%items.length;
    render();
    if (focused) items[index].querySelector('a').focus({preventScroll:true});
    if (motion.matches) return;
    const card = direction > 0 ? current : items[index];
    const frames = [
      {transform:from,opacity:1,zIndex:5},
      {transform:pose(0,offset || -55,325),opacity:1,zIndex:5,offset:.4},
      {transform:pose(3,0,260),opacity:0,zIndex:0,offset:.5},
      {transform:pose(3,0,-55*bounce),opacity:.9,zIndex:0,offset:.8},
      {transform:pose(3),opacity:1,zIndex:0}
    ];
    // Keep the departing card in the stack until its replacement is ready.
    if (direction > 0) {
      departing = card;
      card.hidden = false;
      layout();
    } else {
      for (const frame of frames) delete frame.offset;
      frames.reverse();
    }
    outgoing = card.animate(frames,{duration:850,easing:'ease-in-out'});
    const animation = outgoing;
    animation.onfinish = () => {
      if (outgoing !== animation) return;
      outgoing = null;
      departing = null;
      layout();
    };
  }

  function reset() {
    outgoing?.cancel();
    outgoing = null;
    departing = null;
    for (const card of cards) {
      card.hidden = true;
    }
  }
  for (const filter of filters) filter.onclick = () => {
    reset();
    for (const other of filters) other.setAttribute('aria-pressed',other === filter);
    items = cards.filter(card => !filter.dataset.f || card.dataset.ramo === filter.dataset.f);
    index = 0;
    render();
  };
  prev.onclick = () => swap(-1);
  next.onclick = () => swap(1);
  pause.onclick = () => {paused = !paused; render()};
  stage.onkeydown = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      swap(e.key === 'ArrowRight' ? 1 : -1);
    }
  };
  stage.onpointerenter = e => {
    if (e.pointerType !== 'mouse') return;
    hovered = true;
    schedule();
    layout();
  };
  stage.onpointerleave = () => {
    hovered = false;
    if (drag && !drag.delta) drag = null;
    x = y = 0;
    if (!drag) layout();
    schedule();
  };
  stage.onpointerdown = e => {
    if (!e.isPrimary || e.button || items.length < 2) return;
    drag = {id:e.pointerId,start:e.clientX,delta:0};
    schedule();
  };
  stage.onpointermove = e => {
    if (!e.isPrimary) return;
    if (drag) {
      const delta = e.clientX-drag.start;
      if (Math.abs(delta)<6 && !drag.delta) return;
      stage.setPointerCapture(e.pointerId);
      drag.delta = delta*640/stage.clientWidth;
      const card = items[index];
      card.style.transition = 'none';
      card.style.setProperty('--pose',pose(0,drag.delta));
    } else if (hovered && !motion.matches) {
      const rect = stage.getBoundingClientRect();
      x = ((e.clientX-rect.left)/rect.width-.5)*60*parallax;
      y = ((e.clientY-rect.top)/rect.height-.5)*50*parallax;
      layout();
    }
  };
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const {delta} = drag;
    drag = null;
    items[index].style.transition = '';
    if (Math.abs(delta)>50 && e.type === 'pointerup') swap(delta<0 ? 1 : -1,delta);
    else layout();
    schedule();
  }
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = release;
  stage.onfocusin = stage.onfocusout = () => queueMicrotask(schedule);
  document.addEventListener('visibilitychange',schedule);
  motion.onchange = () => {paused = motion.matches; render()};
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(stage);
  render();
})();
