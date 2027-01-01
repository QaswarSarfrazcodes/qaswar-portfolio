/* Theme switch, phone menu and contact form. Pages are fully readable without it. */
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  const themeBtn = document.querySelector('.theme-btn');
  const isDark = () => root.dataset.theme
    ? root.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const label = () => {
    themeBtn.textContent = isDark() ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} theme`);
  };
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('qs-theme', root.dataset.theme); } catch (e) { /* private mode */ }
    label();
  });
  label();

  const menuBtn = document.querySelector('.menu-btn');
  const nav = document.getElementById('nav');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* The sound line under the home hero. It moves for a few seconds, rests, and wakes for the
     pointer or the alert path. With reduced motion it is only redrawn when the state changes. */
  const signal = (() => {
    const hero = document.querySelector('.hero');
    if (!hero) return () => {};
    const canvas = document.createElement('canvas');
    canvas.className = 'signal';
    canvas.setAttribute('aria-hidden', 'true');
    hero.prepend(canvas);
    const ctx = canvas.getContext('2d');
    const shapes = { calm: [0.3, 0], sound: [0.95, 1], classifier: [0.7, 0.35], countdown: [0.6, 0], alert: [0.8, 0] };
    let [amp, rough] = shapes.calm;
    let target = shapes.calm;
    let w, h, last, frame;
    let t = 0, speed = 1, awake = 0, visible = true, px = 0, touch = 0;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      [[0.3, 1.4], [1, 0]].forEach(([alpha, shift]) => {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const smooth = Math.sin(x * 0.011 - t * 1.5 + shift) * 0.65 + Math.sin(x * 0.019 - t * 2.1 + shift * 2) * 0.35;
          const noise = Math.sin(x * 0.31 + t * 17) * Math.sin(x * 0.083 - t * 7 + shift) + Math.sin(x * 0.19 - t * 11) * 0.4;
          const near = touch * Math.exp(-(((x - px) / 110) ** 2)) * Math.sin(x * 0.085 - t * 9 + shift) * 0.55;
          const y = h / 2 - (amp * (smooth * (1 - rough) + noise * rough * 0.75) + near) * h * 0.42;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
    };
    const step = now => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      const ease = Math.min(1, dt * 4);
      amp += (target[0] - amp) * ease;
      rough += (target[1] - rough) * ease;
      touch -= touch * Math.min(1, dt * 1.8);
      speed += ((now < awake ? 1 : 0) - speed) * Math.min(1, dt * 2.5);
      t += dt * speed;
      draw();
      frame = visible && (now < awake || speed > 0.01) ? requestAnimationFrame(step) : 0;
    };
    const wake = ms => {
      if (still.matches) { [amp, rough] = target; draw(); return; }
      awake = Math.max(awake, performance.now() + ms);
      if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(step); }
    };
    const size = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      w = root.clientWidth;
      h = canvas.clientHeight;
      canvas.style.left = -hero.getBoundingClientRect().left + 'px';
      canvas.style.width = w + 'px';
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw();
    };
    new ResizeObserver(size).observe(hero);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(0); }).observe(hero);
    hero.addEventListener('pointermove', e => {
      if (still.matches || e.pointerType === 'touch') return;
      px = e.clientX;
      touch = Math.min(1, touch + 0.12);
      wake(900);
    });
    size();
    wake(4000);

    return (state, level = 1) => {
      canvas.dataset.state = state;
      target = [shapes[state][0] * level, shapes[state][1]];
      wake(state === 'calm' || state === 'alert' ? 3000 : 2500);
    };
  })();

  /* The line in each inner page header, one shape per page */
  const head = document.querySelector('[data-line]');
  if (head) {
    const curve = f => Array.from({ length: 131 }, (_, i) => `${i ? 'L' : 'M'}${i * 4} ${f(i * 4).toFixed(1)}`).join('');
    const bell = (x, mid, wide) => Math.exp(-(((x - mid) / wide) ** 2));
    const shapes = {
      /* one peak per project, in the order of the list below the header */
      projects: () => [...document.querySelectorAll('.jump a')].map((a, i) => {
        const name = 't-' + a.hash.slice(1);
        const x = i * 46 + 10;
        const top = 170 - 92 - 36 * Math.sin(i * 1.15 + 0.6);
        a.className = name;
        return `<path class="peak ${name}" d="M${x} 170C${x + 32} 170 ${x + 28} ${top} ${x + 43} ${top}S${x + 54} 170 ${x + 86} 170"/>`;
      }).join(''),
      /* scattered results settling inside a narrowing band of uncertainty */
      research: () => {
        const mid = x => 130 - x * 0.12 + Math.sin(x / 70) * 14;
        const spread = x => 72 * Math.exp(-x / 210) + 7;
        const back = curve(x => mid(520 - x) + spread(520 - x)).replace(/([ML])(\d+)/g, (_, c, x) => 'L' + (520 - x));
        const dots = Array.from({ length: 44 }, (_, i) => {
          const x = 8 + i * 11.6;
          const off = Math.sin(i * 12.9898) * 43758.5453;
          return `<circle class="dot" cx="${x}" cy="${(mid(x) + (off - Math.floor(off) - 0.5) * 1.7 * spread(x)).toFixed(1)}" r="3.5"/>`;
        }).join('');
        return `<path class="area" d="${curve(x => mid(x) - spread(x))}${back}Z"/><path d="${curve(mid)}"/>${dots}`;
      },
      /* a path that climbs in stages */
      experience: () => '<path d="M10 176H90C130 176 120 134 160 134H230C270 134 260 86 300 86H370C410 86 400 34 440 34H510"/>'
        + [[50, 176], [195, 134], [335, 86], [475, 34]].map(([x, y]) => `<circle class="node" cx="${x}" cy="${y}" r="9"/>`).join(''),
      /* many tones that share one rhythm */
      skills: () => [1, 0.72, 0.44, 0.16, -0.16, -0.44, -0.72].map(k =>
        `<path opacity="${0.35 + Math.abs(k) * 0.65}" d="${curve(x => 100 - k * 78 * Math.sin(x / 520 * Math.PI) * Math.sin(x / 41))}"/>`).join(''),
      /* a message and its reply */
      contact: () => `<path d="${curve(x => 100 - Math.sin(x / 5.5) * (74 * bell(x, 140, 48) + 46 * bell(x, 390, 36)))}"/>`
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'line');
    svg.setAttribute('viewBox', '0 0 520 200');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = shapes[head.dataset.line]();
    head.append(svg);
    /* pointing at a project in the list lifts its peak */
    document.querySelectorAll('.jump a').forEach((a, i) => {
      const lift = on => () => svg.children[i].classList.toggle('up', on);
      a.addEventListener('pointerenter', lift(true));
      a.addEventListener('pointerleave', lift(false));
      a.addEventListener('focus', lift(true));
      a.addEventListener('blur', lift(false));
    });
  }

  /* Playable alert path. A simulation only: it never asks for the microphone. */
  document.querySelectorAll('.flow').forEach(flow => {
    const steps = [...flow.querySelectorAll('li')];
    const [sound, classifier, countdown, alert] = steps;
    const count = document.createElement('b');
    count.className = 'count';
    count.setAttribute('aria-hidden', 'true');
    countdown.append(count);

    const demo = document.createElement('div');
    demo.className = 'demo';
    demo.innerHTML = '<button type="button" class="btn"></button><p role="status"></p>';
    flow.querySelector('ol').after(demo);
    const [btn, status] = demo.children;
    let timer;
    let running = false;

    const go = step => {
      const at = steps.indexOf(step);
      steps.forEach((s, i) => {
        s.classList.toggle('done', i < at);
        s.classList.toggle('now', i === at);
      });
      signal(['sound', 'classifier', 'countdown', 'alert'][at] || 'calm');
    };
    const button = (text, stop) => {
      btn.textContent = text;
      btn.classList.toggle('stop', stop);
    };
    const finish = text => {
      clearTimeout(timer);
      running = false;
      status.textContent = text;
      button('Play it again', false);
    };
    const tick = left => {
      count.textContent = left;
      count.style.setProperty('--left', left * 10 + '%');
      if (left) signal('countdown', 0.25 + left * 0.075);
      if (left) { timer = setTimeout(tick, 1000, left - 1); return; }
      go(alert);
      finish('No one cancelled, so the guardian is alerted.');
    };

    btn.addEventListener('click', () => {
      if (running) {
        go(null);
        alert.classList.add('skipped');
        return finish('Cancelled in time. The guardian is never contacted.');
      }
      running = true;
      alert.classList.remove('skipped');
      go(sound);
      status.textContent = 'The phone picks up a loud sound.';
      button('Cancel, false alarm', true);
      timer = setTimeout(() => {
        go(classifier);
        status.textContent = 'The classifier scores it above 0.50, so it may be a scream.';
        timer = setTimeout(() => {
          go(countdown);
          status.textContent = 'Ten seconds to cancel before the guardian is told.';
          tick(10);
        }, 1800);
      }, 1500);
    });
    button('Play the alert path', false);
    status.textContent = 'A simulation. No microphone is used.';
  });

  /* draw the process line once, when it comes into view */
  const wave = document.querySelector('.wave');
  if (wave) {
    new IntersectionObserver(([entry], watcher) => {
      if (!entry.isIntersecting) return;
      wave.classList.add('drawn');
      watcher.disconnect();
    }, { threshold: 0 }).observe(wave.parentElement);
  }

  const form = document.getElementById('contact-form');
  if (!form) return;
  const status = document.getElementById('form-status');
  const button = form.querySelector('button[type="submit"]');
  const field = id => form.querySelector('#' + id);

  form.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.botcheck.checked) return;

    const name = field('name').value.trim();
    const email = field('email').value.trim();
    const message = field('message').value.trim();
    const flag = (id, text) => {
      field(id).setAttribute('aria-invalid', 'true');
      field(id).focus();
      status.textContent = text;
    };
    if (!name) return flag('name', 'Please add your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return flag('email', 'Please add an email address I can reply to.');
    if (!message) return flag('message', 'Please write a message.');

    button.disabled = true;
    status.textContent = 'Sending...';
    const data = new FormData(form);
    /* Web3Forms access keys are public by design: they only post to this form. */
    data.set('access_key', '68781ac7-4208-4aee-8b70-bb20e4694812');
    data.set('subject', `Portfolio: ${field('subject').value} from ${name}`);
    try {
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: data });
      if (!(await res.json()).success) throw new Error('rejected');
      status.textContent = 'Message sent.';
      form.reset();
    } catch (err) {
      status.textContent = 'The message could not be sent. Please email qaswarsofttec@gmail.com directly.';
    }
    button.disabled = false;
  });
})();
