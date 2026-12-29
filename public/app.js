// Ask before destructive actions. The server still checks every permission.
document.addEventListener('click', e => {
  const msg = e.target.dataset.confirm;
  if (msg && !window.confirm(msg)) e.preventDefault();
});

const menuButton = document.querySelector('.menu-toggle');
const siteLinks = document.querySelector('.site-links');
if (menuButton && siteLinks) {
  const closeMenu = () => {
    siteLinks.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
  };
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    siteLinks.classList.toggle('is-open', open);
  });
  siteLinks.addEventListener('click', e => {
    if (e.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menuButton.focus();
    }
  });
}

// Formatting buttons above each message box
document.querySelectorAll('textarea[name="body"]').forEach(box => {
  const bar = document.createElement('div');
  bar.className = 'tools';
  for (const [label, mark] of [['Bold', '**'], ['Italic', '*']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => {
      const { selectionStart: s, selectionEnd: e, value: v } = box;
      box.value = v.slice(0, s) + mark + v.slice(s, e) + mark + v.slice(e);
      box.focus();
    };
    bar.append(b);
  }
  box.before(bar);
});

// Live preview on the Appearance page; nothing is saved until you publish
document.addEventListener('input', e => {
  const key = e.target.dataset.var;
  if (!key) return;
  let value = e.target.value;
  if (key === 'radius') value += 'px';
  if (key === 'font') value = e.target.selectedOptions[0].dataset.css;
  document.documentElement.style.setProperty('--' + key, value);
});
