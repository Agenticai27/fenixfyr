(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
  };

  /* Menu */
  const burger = $('.burger'), nav = $('#nav');
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open);
    $('.burger-label').textContent = open ? 'Close' : 'Menu';
  });

  /* Canada and US. On localhost the two sites live on two ports. */
  const region = document.documentElement.dataset.region;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    $$('[data-peer]').forEach((a) => {
      const u = new URL(a.href);
      a.href = `http://${location.hostname}:${region === 'ca' ? 4173 : 4174}${u.pathname}`;
    });
  }
  const ask = $('#region-ask');
  if (ask) {
    // Guess from the device's time zone and language. No location lookup, nothing sent anywhere.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const zones = /^(Canada\/|America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Montreal|Regina|St_Johns|Moncton|Glace_Bay|Goose_Bay|Iqaluit|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Yellowknife|Whitehorse|Dawson|Dawson_Creek|Fort_Nelson|Creston|Swift_Current|Thunder_Bay|Nipigon|Rainy_River|Atikokan|Pangnirtung|Blanc-Sablon))/;
    const canadian = zones.test(zone) || (navigator.languages || []).some((l) => /-CA$/i.test(l));
    ask.hidden = !canadian || store.get('fx-region') === 'com';
    $('#region-stay').addEventListener('click', () => { store.set('fx-region', 'com'); ask.hidden = true; });
  }

  /* Copy a partner code */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const code = $('b', b.parentElement);
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(code); // clipboard blocked: select it so it can be copied by hand
      b.textContent = 'Selected';
    }
    setTimeout(() => { b.textContent = 'Copy'; }, 2000);
  }));
})();
