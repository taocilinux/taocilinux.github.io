/* The full pages hold the content. The home page shows the newest five
   entries of each, and both show open GitHub issues from stats.json. */
(function () {
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(iso) { var p = iso.slice(0, 10).split('-'); return +p[2] + ' ' + months[p[1] - 1] + ' ' + p[0]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function row(it) {
    var li = el('li'), a = el('a'), meta = el('span', 'meta'), time = el('time', '', day(it.date));
    a.href = it.href; time.dateTime = it.date.slice(0, 10); meta.append(time);
    if (it.status) meta.append(el('span', 'status ' + it.status, it.label));
    if (it.tag) meta.append(el('span', '', it.tag));
    a.append(meta, el('span', 'title', it.title));
    li.append(a);
    return li;
  }

  // Read the entries straight out of a full page.
  function entries(doc, base) {
    return Array.from(doc.querySelectorAll('[data-entry]')).map(function (e) {
      var s = e.querySelector('.status');
      return {
        date: e.querySelector('time').dateTime, title: e.querySelector('.name').textContent.trim(),
        href: base + '#' + e.id, tag: e.dataset.tag || '',
        status: s ? s.className.replace('status', '').trim() : '', label: s ? s.textContent : ''
      };
    });
  }
  function page(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw r.status; return r.text(); })
      .then(function (t) { return entries(new DOMParser().parseFromString(t, 'text/html'), url); });
  }
  function live(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (v) {
      return (v.issues || []).map(function (i) { return { date: i.date, title: i.title, href: i.url, tag: [i.repo].concat(i.labels).join(', ') }; });
    }).catch(function () { return []; });
  }

  document.querySelectorAll('[data-latest]').forEach(function (list) {
    var url = list.dataset.latest;
    Promise.all([page(url), list.dataset.live ? live(list.dataset.live) : []]).then(function (r) {
      var all = r[1].concat(r[0]).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      if (all.length) list.replaceChildren.apply(list, all.slice(0, 5).map(row));
      else list.replaceChildren(el('li', 'note none', 'Nothing here yet.'));
    }, function () { /* the link already in the list stays */ });
  });

  // On a phone the header links scroll sideways, keep the current one in view.
  var here = document.querySelector('.top nav [aria-current="page"]');
  if (here) here.parentNode.scrollLeft = here.offsetLeft - (here.parentNode.clientWidth - here.offsetWidth) / 2;

  var open = document.getElementById('open-issues');
  if (open) live('../stats.json').then(function (all) {
    if (all.length) open.replaceChildren.apply(open, all.map(row));
  });

  var table = document.getElementById('compat');
  if (table) {
    var q = document.getElementById('q'), st = document.getElementById('st'), none = document.getElementById('none');
    var apply = function () {
      var words = q.value.toLowerCase().trim(), shown = 0;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var ok = tr.textContent.toLowerCase().indexOf(words) >= 0 && (!st.value || tr.querySelector('.status').classList.contains(st.value));
        tr.hidden = !ok; if (ok) shown++;
      });
      none.hidden = shown > 0;
    };
    document.getElementById('filters').hidden = false;
    q.addEventListener('input', apply); st.addEventListener('change', apply);
  }
})();
