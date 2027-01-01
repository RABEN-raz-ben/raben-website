(() => {
  const bar = document.querySelector('.be-join');
  if (!bar) return;
  const root = document.documentElement;
  const action = bar.querySelector('.be-action');
  const url = new URL(action.href);
  const staff = new URLSearchParams(location.search).get('staff');
  if (/^[1-9][0-9]*$/.test(staff) && Number.isSafeInteger(+staff) && +staff>1) {
    url.searchParams.set('staff', staff);
    action.href = url.href;
  }
  root.classList.add('be-signup');
  const measure = () => root.style.setProperty('--join-h', Math.ceil(bar.getBoundingClientRect().height)+'px');
  measure();
  new ResizeObserver(measure).observe(bar);

  // Native modal dialogs make the rest of the document inert. Move the same
  // link into the active dialog to preserve focus order and avoid duplicates.
  const home = document.createComment('BookEasy signup');
  bar.before(home);
  function sync() {
    // Keep signup behind accessibility settings, including a nested booking.
    const opened = Array.from(document.querySelectorAll('dialog[open]:not(#be-access-panel)'));
    const current = opened.at(-1);
    if (current && bar.parentElement!==current) {
      current.classList.add('be-active');
      current.append(bar);
    } else if (!current && bar.previousSibling!==home) {
      home.after(bar);
    }
  }
  const observer = new MutationObserver(records => {
    if (records.some(change => change.type==='attributes' ||
        [...change.addedNodes,...change.removedNodes].some(node =>
          node.nodeType===1 && (node.matches('dialog') || node.querySelector('dialog'))))) sync();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  sync();
})();
