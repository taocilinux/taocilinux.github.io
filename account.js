// The menu says "Sign in", or your username when you are signed in on community.taocilinux.org.
(() => {
  const link = document.querySelector('.top nav a[href="https://community.taocilinux.org/account"]');
  if (!link) return;
  const show = (name) => { link.textContent = name || 'Sign in'; };
  let last = null;
  try { last = localStorage.getItem('account'); } catch {}
  show(last); // last known name first, so it does not flicker on every page
  fetch('https://community.taocilinux.org/me', { credentials: 'include' })
    .then((res) => { if (!res.ok) throw 0; return res.json(); })
    .then((me) => {
      show(me && me.username);
      const write = document.getElementById('write'); // on the Blog page, for people who may post
      if (write) write.hidden = !(me && me.blog);
      try { me ? localStorage.setItem('account', me.username) : localStorage.removeItem('account'); } catch {}
    })
    .catch(() => {});
})();
