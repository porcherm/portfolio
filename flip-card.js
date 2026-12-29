(() => {
  const gallery = document.querySelector('.galeria');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  gallery.classList.add('com-flip');
  for (const card of gallery.querySelectorAll('[data-ramo]')) {
    const link = card.querySelector('a');
    const image = link.querySelector('img');
    const title = link.querySelector('strong');
    const category = card.querySelector('span');
    card.classList.add('cartao');
    card.innerHTML = `<div class="rotor">
      <button type="button" class="face frente"><i aria-hidden="true">↻</i></button>
      <div class="face verso" inert><button type="button" aria-label="Voltar à frente">↶</button></div>
    </div>`;
    const rotor = card.firstElementChild;
    const [front, back] = rotor.children;
    front.setAttribute('aria-label', 'Virar cartão de ' + title.textContent);
    front.append(image,title,category);
    link.textContent = 'Abrir site ↗';
    link.setAttribute('aria-label','Abrir site de ' + title.textContent);
    link.draggable = false;
    back.append(image.cloneNode(),title.cloneNode(true),category.cloneNode(true),link);

    let flipped = false, angle = 0, velocity = 0, frame, drag;
    function settle(next, focus = false) {
      flipped = next;
      front.inert = flipped;
      back.inert = !flipped;
      const target = flipped ? 180 : 0;
      cancelAnimationFrame(frame);
      let last = performance.now();
      function step(now) {
        const dt = Math.min((now-last)/1000, .032);
        last = now;
        velocity += (170*(target-angle) - 20*velocity)*dt;
        angle += velocity*dt;
        if (reduced.matches || (Math.abs(angle-target)<.1 && Math.abs(velocity)<1)) {
          angle = target;
          velocity = 0;
        } else frame = requestAnimationFrame(step);
        rotor.style.setProperty('--giro',angle+'deg');
      }
      step(last);
      if (focus) (flipped ? link : front).focus({preventScroll:true});
    }
    card.addEventListener('click', e => {
      if (!e.target.closest('a')) settle(!flipped,true);
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Escape' && flipped) settle(false,true);
    });
    card.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button || e.target.closest('a')) return;
      drag = {id:e.pointerId, x:e.clientX, start:angle, active:false};
    });
    function resetTilt() {
      for (const prop of ['--x','--y','--escala','--px','--py']) rotor.style.removeProperty(prop);
    }
    card.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      const rect = card.getBoundingClientRect();
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.x;
        if (!drag.active && Math.abs(dx)<6) return;
        drag.active = true;
        card.setPointerCapture(e.pointerId);
        cancelAnimationFrame(frame);
        resetTilt();
        velocity = 0;
        angle = drag.start + Math.max(-1,Math.min(1,dx/rect.width))*180;
        if (!reduced.matches) rotor.style.setProperty('--giro',angle+'deg');
      } else if (e.pointerType === 'mouse' && !reduced.matches) {
        const x = (e.clientX-rect.left)/rect.width;
        const y = (e.clientY-rect.top)/rect.height;
        rotor.style.setProperty('--x',(0.5-y)*24+'deg');
        rotor.style.setProperty('--y',(x-0.5)*24+'deg');
        rotor.style.setProperty('--px',x*100+'%');
        rotor.style.setProperty('--py',y*100+'%');
        rotor.style.setProperty('--escala',1.03);
      }
    });
    card.addEventListener('pointerup', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.active) {
        const next = Math.abs(e.clientX-drag.x)>card.clientWidth*.25 ? !flipped : flipped;
        // Keep the spring on the nearest equivalent turn for either drag direction.
        angle += 360*Math.round(((next ? 180 : 0)-angle)/360);
        settle(next);
        const suppress = event => event.stopImmediatePropagation();
        card.addEventListener('click',suppress,{capture:true,once:true});
        setTimeout(()=>card.removeEventListener('click',suppress,true),0);
      }
      drag = null;
    });
    card.addEventListener('pointercancel', () => {
      if (drag?.active) settle(flipped);
      drag = null;
      resetTilt();
    });
    card.addEventListener('pointerleave', () => {
      if (!drag?.active) drag = null;
      resetTilt();
    });
  }
})();
