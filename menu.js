/* the way back: one small button on every playroom page */
(() => {
  const root = new URL('.', document.currentScript.src), here = location.pathname;
  const rooms = [['', 'The playroom'], ['dance/', 'Shadow dancer'], ['patterns/', 'The Pattern Room'], ['salt/', 'The Salt Mirror'], ['walk/', 'A Walk Made of Numbers'], ['greenhouse/', 'The Glasshouse Moon'], ['reef/', 'The Reef Walk']];
  const css = document.createElement('style');
  css.textContent = `#pm{position:fixed;left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));z-index:9999;font:17px/1.3 Georgia,serif}
#pm button{all:unset;box-sizing:border-box;width:44px;height:44px;display:grid;place-content:center;gap:5px;cursor:pointer;border:1px solid #7a6a45;border-radius:10px;background:rgba(20,16,28,.82)}
#pm button:hover,#pm button:focus-visible,#pm a:focus-visible{border-color:#7fe9d2;outline:2px solid #7fe9d2;outline-offset:1px}
#pm button i{display:block;width:20px;height:2px;border-radius:1px;background:#f1ead8}
#pm nav{margin-top:6px;min-width:190px;border:1px solid #7a6a45;border-radius:10px;overflow:hidden;background:#1d1728}
#pm nav[hidden]{display:none}#pm a{display:block;padding:12px 16px;color:#f1ead8;text-decoration:none}#pm a:hover{background:#2c2440}#pm a[aria-current]{color:#e0b65a}#pm a+a{border-top:1px solid #3a3150}`;
  const box = document.createElement('div'); box.id = 'pm';
  box.innerHTML = '<button type="button" aria-label="Playroom menu" aria-expanded="false" aria-controls="pmn"><i></i><i></i><i></i></button><nav id="pmn" aria-label="Playroom" hidden></nav>';
  const b = box.firstChild, n = box.lastChild;
  for (const [p, t] of rooms) { const a = document.createElement('a'); a.href = new URL(p, root); a.textContent = t; if (p && a.pathname === here.replace(/index\.html$/, '')) a.setAttribute('aria-current', 'page'); n.append(a); }
  const open = on => { n.hidden = !on; b.setAttribute('aria-expanded', on); };
  b.onclick = () => open(n.hidden);
  addEventListener('pointerdown', e => { if (!box.contains(e.target)) open(false); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); b.focus(); } e.stopPropagation(); });
  document.head.append(css); document.body.append(box);
})();
