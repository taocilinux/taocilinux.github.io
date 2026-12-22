/* Home page background. On load, sparks from all over the screen are pulled
   into the Taoci mark, some straight and some spiralling. The headline forms
   the same way, left to right, then the real text (faded in by site.css) takes
   over. In the mark the sparks keep flowing along the two arches, red to the
   left and white to the right, and the whole mark tilts a little with the
   cursor. Pointing at one of the two buttons gathers a few sparks that run
   round its edge. The screenshot comes out of sparks too: they
   light up on the mark's arches, fly over and unfold into their piece of it.
   Scrolling scatters it into a starfield, and it gathers again at
   the end of the page.
   The mark's shape is read from assets/favicon.svg. No libraries. */
(function () {
  var canvas = document.querySelector('.sky');
  var slots = [document.querySelector('.mark-slot.first'), document.querySelector('.mark-slot.last')];
  var title = document.querySelector('.hero h1');
  var buttons = document.querySelectorAll('.hero .btn');
  var shot = document.querySelector('.shot .frame');
  if (!canvas || !shot || buttons.length !== 2 || !slots[0] || !slots[1] || !title) return;
  var gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return; // the CSS gradient stays

  var MARK = 2400, FIELD = 700, WORDS = 900, RING = 170, N = MARK + FIELD + WORDS + RING * 2, STRIDE = 10;
  var still = matchMedia('(prefers-reduced-motion: reduce)');

  var VERT = [
    'attribute vec2 aMark;',   // along its arch 0..1 and off its centre line, or place in the headline 0..1, or along a button's edge 0..1 and px outside it
    'attribute vec3 aField;',  // place in the field 0..1, z is depth
    'attribute vec4 aLook;',   // size, seed, flare, 0 loose star, 1 red arch, 2 white arch, 3 headline, 4 and 5 the buttons
    'attribute float aTone;',  // 0 white, 1 red, 2 warm
    'uniform vec2 uRes; uniform vec3 uSlot; uniform float uScatter, uScroll, uTime, uDpr, uCrowd, uAge; uniform vec2 uLean; uniform vec4 uTitle, uArch[2], uBtn[2]; uniform vec2 uHot;',
    'varying vec3 vColor; varying float vAlpha, vFlare;',
    'void main() {',
    '  float seed = aLook.y, near = aField.z;',
    '  float t = clamp(uScatter * 1.5 - seed * 0.5, 0.0, 1.0);',
    '  t = t * t * (3.0 - 2.0 * t);',
    '  float isMark = step(0.5, aLook.w) * step(aLook.w, 2.5);',
    '  t = mix(1.0, t, isMark);',
    '  vec2 f = fract(aField.xy + vec2(uTime * (0.0007 + 0.0022 * near), -uTime * 0.0006 - uScroll * (0.05 + 0.3 * near * near)));',
    '  f = f * (uRes + 80.0) - 40.0;',
    '  vec2 sway = vec2(sin(uTime * (0.35 + seed * 0.5) + seed * 50.0), cos(uTime * (0.3 + near * 0.5) + seed * 90.0));',
    // The mark has some depth, seen when it tilts to the cursor. It never turns
    // by itself: perspective then makes the arches look off centre.
    // Each arch is a leg, a half circle and a leg: centre x and y, radius, leg length.
    '  vec4 arch = aLook.w < 1.5 ? uArch[0] : uArch[1];',
    '  float whole = 2.0 * arch.w + 3.14159 * arch.z, pace = (0.016 + 0.008 * floor(fract(seed * 5.7) * 3.0)) / whole;',
    '  float run = fract(aMark.x + (aLook.w < 1.5 ? -pace : pace) * uTime), s = run * whole;',
    '  float turn = clamp((s - arch.w) / arch.z, 0.0, 3.14159), reach = arch.z + aMark.y;',
    '  float leg = max(0.0, arch.w - s) + max(0.0, s - arch.w - 3.14159 * arch.z);',
    '  vec2 place = arch.xy + vec2(-cos(turn) * reach, leg - sin(turn) * reach);',
    '  vec3 q = vec3(place + sway * (0.003 + 0.007 * near), (fract(seed * 13.7) - 0.5) * 0.2);',
    '  float yaw = 0.07 * uLean.x, tip = 0.05 * uLean.y;',
    '  q.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * q.xz;',
    '  q.yz = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * q.yz;',
    '  vec2 m = uSlot.xy + q.xy * uSlot.z / (1.0 + q.z * 0.6);',
    '  vec2 p = mix(m, f, t);',
    '  p.x += sin(t * 3.1416) * (seed - 0.5) * uRes.x * 0.18;',
    '  p += uLean * mix(1.5, 2.0 + 8.0 * near, t);', // nearer stars move more
    // Arrival: each spark starts anywhere on the screen and closes in on the mark.
    // About half also swing round it, by up to 150 degrees.
    '  float k = clamp((uAge - fract(seed * 7.31) * 0.3) / 1.4, 0.0, 1.0), away = pow(1.0 - k, 3.0);',
    '  float swing = fract(seed * 23.3) * 2.0 - 1.0;',
    '  swing = sign(swing) * max(0.0, abs(swing) - 0.45) * 4.7 * away;',
    '  vec2 arm = mix(p, aField.xy * uRes, away) - uSlot.xy;',
    '  arm = mat2(cos(swing), sin(swing), -sin(swing), cos(swing)) * arm;',
    '  p = mix(p, uSlot.xy + arm, isMark);',
    '  float shown = mix(smoothstep(0.0, 1.2, uAge), 1.0 - 0.6 * away, isMark);',
    '  float size = aLook.x;',
    // Headline: a short pull from nearby, sweeping left to right, gone once the text is there.
    '  if (aLook.w > 2.5 && aLook.w < 3.5) {',
    '    float since = uAge - aMark.x * 0.4 - seed * 0.1;',
    '    float left = pow(1.0 - clamp(since / 0.6, 0.0, 1.0), 3.0);',
    '    p = uTitle.xy + aMark * uTitle.zw + (aField.xy - vec2(0.7, 0.5)) * vec2(420.0, 300.0) * left;',
    '    shown = smoothstep(0.0, 0.15, since) * (1.0 - smoothstep(0.45, 1.0, since)) * 0.8;',
    '    size *= 0.75; t = 0.0;',
    '  }',
    // Buttons: each spark runs clockwise on its own rectangle just outside the
    // edge, pulled in from nearby while the button is pointed at.
    '  if (aLook.w > 3.5 && aLook.w < 5.5) {',
    '    vec4 b = aLook.w < 4.5 ? uBtn[0] : uBtn[1];',
    '    float hot = clamp((aLook.w < 4.5 ? uHot.x : uHot.y) * 1.4 - seed * 0.4, 0.0, 1.0);',
    '    vec2 o = b.xy - aMark.y, e = b.zw + 2.0 * aMark.y;',
    '    float round = 2.0 * (e.x + e.y), at = fract(aMark.x + uTime * (14.0 + 16.0 * near) / round) * round;',
    '    vec2 edge = at < e.x ? vec2(at, 0.0) : at < e.x + e.y ? vec2(e.x, at - e.x) : at < 2.0 * e.x + e.y ? vec2(2.0 * e.x + e.y - at, e.y) : vec2(0.0, round - at);',
    '    p = o + edge + (aField.xy - 0.5) * vec2(260.0, 200.0) * pow(1.0 - hot, 2.0);',
    '    shown = hot; size *= 0.8; t = 0.0;',
    '  }',
    '  gl_Position = vec4(p / uRes * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);',
    '  float twinkle = 0.78 + 0.22 * sin(uTime * (0.5 + seed * 1.4) + seed * 40.0);',
    '  float flare = aLook.z;',
    '  gl_PointSize = max(1.5, size * (flare > 0.5 ? 9.0 : 2.6) * uDpr * mix(1.0, 0.7 + near * 0.5, t));',
    '  vColor = aTone < 0.5 ? vec3(0.98, 0.96, 0.92) : (aTone < 1.5 ? vec3(1.0, 0.36, 0.24) : vec3(1.0, 0.72, 0.46));',
    '  vColor = mix(vColor, vec3(0.98, 0.93, 0.88), t * 0.45);',
    '  vAlpha = twinkle * mix(0.95, 0.2 + near * 0.32, t);',
    '  vAlpha *= mix(1.0, step(fract(seed * 37.0), uCrowd), t);', // fewer loose stars on small screens
    '  vAlpha *= shown * mix(1.0, mix(smoothstep(0.0, 0.05, min(run, 1.0 - run)), 1.0, t), isMark);', // in at one foot, out at the other
    '  vFlare = flare;',
    '}'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'varying vec3 vColor; varying float vAlpha, vFlare;',
    'void main() {',
    '  vec2 q = gl_PointCoord * 2.0 - 1.0;',
    '  float d = length(q), a;',
    '  if (vFlare > 0.5) {',
    '    float fade = max(0.0, 1.0 - d);',
    '    float rays = (0.012 / (abs(q.x) + 0.012) + 0.012 / (abs(q.y) + 0.012)) * fade * fade * 0.55;',
    '    a = smoothstep(0.17, 0.05, d) + 0.32 * fade * fade * fade + rays;',
    '  } else a = smoothstep(1.0, 0.15, d);',
    '  a = min(a, 1.0) * vAlpha;',
    '  gl_FragColor = vec4(vColor * a, a);',
    '}'
  ].join('\n');

  // The screenshot, in GRID columns of soft round pieces.
  var GRID = 44;
  var PIC_VERT = [
    'attribute vec2 aCell; attribute vec4 aRand;',
    'uniform vec2 uRes; uniform vec4 uRect; uniform float uGo, uTime, uDpr, uStep; uniform vec3 uSlot; uniform vec4 uArch[2];',
    'varying vec2 vCell; varying vec3 vGlow; varying float vShown, vHome, vSpan;',
    'void main() {',
    // Upper rows land first, with enough chance in it that no line shows.
    '  float k = clamp(uGo * 1.7 - (aCell.y * 0.35 + aRand.x * 0.35), 0.0, 1.0);',
    // Every star lights up on the mark, sits there for a moment, then flies to its place.
    '  float away = 1.0 - smoothstep(0.08, 0.92, k), near = aRand.z;',
    '  vec2 p = uRect.xy + aCell * uRect.zw;',
    '  float red = step(aRand.w, 0.6);',
    '  vec4 arch = red > 0.5 ? uArch[0] : uArch[1];',
    '  float s = aRand.y * (2.0 * arch.w + 3.14159 * arch.z), wide = arch.z + (aRand.z - 0.5) * 0.12;',
    '  float turn = clamp((s - arch.w) / arch.z, 0.0, 3.14159);',
    '  float leg = max(0.0, arch.w - s) + max(0.0, s - arch.w - 3.14159 * arch.z);',
    '  vec2 mark = uSlot.xy + (arch.xy + vec2(-cos(turn) * wide, leg - sin(turn) * wide)) * uSlot.z;',
    '  p = mix(p, mark, away);',
    '  p.x += sin(away * 3.1416) * (near - 0.5) * 120.0;', // no two take the same line
    '  gl_Position = vec4(p / uRes * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);',
    '  vHome = smoothstep(0.62, 0.97, k);',
    '  float size = mix(8.0 + 16.0 * pow(near, 4.0), uStep, vHome);',
    '  gl_PointSize = size * uDpr;',
    '  vCell = aCell; vSpan = size;',
    '  vGlow = aRand.w < 0.48 ? vec3(1.0, 0.4, 0.26) : (aRand.w < 0.6 ? vec3(1.0, 0.72, 0.46) : vec3(0.98, 0.95, 0.9));',
    '  vShown = smoothstep(0.0, 0.08, k) * (0.8 + 0.2 * sin(uTime * 1.5 + aRand.y * 40.0) * (1.0 - vHome));',
    '}'
  ].join('\n');
  var PIC_FRAG = [
    'precision mediump float;',
    'uniform sampler2D uPic; uniform vec2 uBox;',
    'varying vec2 vCell; varying vec3 vGlow; varying float vShown, vHome, vSpan;',
    'void main() {',
    '  vec2 c = gl_PointCoord - 0.5;',
    '  float d = length(c) * 2.0, fade = max(0.0, 1.0 - d);',
    '  float star = (smoothstep(0.3, 0.05, d) + 0.35 * fade * fade) * vShown * (1.0 - vHome);',
    '  float piece = vHome * smoothstep(1.0, 0.35, d);', // round and feathered, neighbours overlap
    '  vec2 at = vCell + c * vSpan / uBox;',
    '  piece *= step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0);',
    '  gl_FragColor = vec4(texture2D(uPic, at).rgb * piece + vGlow * star, piece);',
    '}'
  ].join('\n');

  function picPoints(img) {
    var rows = Math.round(GRID * img.naturalHeight / img.naturalWidth), out = new Float32Array(GRID * rows * 6);
    for (var i = 0; i < GRID * rows; i++) {
      out.set([(i % GRID + 0.5) / GRID, (Math.floor(i / GRID) + 0.5) / rows, rnd(), rnd(), rnd(), rnd()], i * 6);
    }
    return out;
  }

  // The image at the size it's shown, so the pieces are as sharp as the real one.
  function texture(img) {
    var c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.min(img.naturalWidth, Math.round(img.clientWidth * dpr));
    c.height = Math.round(c.width * img.naturalHeight / img.naturalWidth);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(function (t) {
      gl.texParameteri(gl.TEXTURE_2D, t[0], t[1]);
    });
  }

  // Same arrangement on every visit.
  var state = 20261;
  function rnd() {
    state = (state + 0x6D2B79F5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function markPoints(svg) {
    var box = 256, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = box;
    // The favicon draws the mark at translate(60 54) scale(1.48438) in a 500 box.
    var k = box / 500, s = 1.48438 * k;
    var paths = svg.querySelectorAll('path'), red = [], pale = [];
    paths.forEach(function (p, i) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, box, box);
      x.setTransform(s, 0, 0, s, 60 * k, 54 * k);
      x.fill(new Path2D(p.getAttribute('d')));
      var d = x.getImageData(0, 0, box, box).data;
      for (var n = 0; n < box * box; n++) if (d[n * 4 + 3] > 128) (i ? pale : red).push(n);
    });
    return { box: box, red: red, pale: pale };
  }

  // Places inside the headline's letters, as fractions of its box.
  function titlePoints() {
    var box = title.getBoundingClientRect(), css = getComputedStyle(title);
    var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), out = [];
    c.width = Math.ceil(box.width); c.height = Math.ceil(box.height);
    if (!c.width || !c.height) return out;
    x.font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily;
    if ('letterSpacing' in x) x.letterSpacing = css.letterSpacing;
    x.textBaseline = 'middle';
    var node = title.firstChild, range = document.createRange(), word = /\S+/g, hit;
    while ((hit = word.exec(node.data))) { // word by word, since it wraps on a phone
      range.setStart(node, hit.index); range.setEnd(node, hit.index + hit[0].length);
      var at = range.getBoundingClientRect();
      x.fillText(hit[0], at.left - box.left, at.top - box.top + at.height / 2);
    }
    var d = x.getImageData(0, 0, c.width, c.height).data;
    for (var n = 0; n < c.width * c.height; n++) {
      if (d[n * 4 + 3] > 128) out.push([(n % c.width) / c.width, Math.floor(n / c.width) / c.height]);
    }
    return out;
  }

  // The arch a set of pixels draws, in fractions of the mark's box.
  function archOf(list, box) {
    var x0 = box, x1 = 0, y0 = box, y1 = 0;
    list.forEach(function (n) {
      var x = n % box, y = Math.floor(n / box);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    });
    var row = Math.round(y0 + (y1 - y0) * 0.7), mid = (x0 + x1) / 2;
    var thick = list.filter(function (n) { return Math.floor(n / box) === row && n % box < mid; }).length;
    var radius = (x1 - x0 - thick) / 2, cy = y0 + thick / 2 + radius;
    return [mid / box - 0.5, cy / box - 0.5, radius / box, Math.max(0, y1 - cy) / box, thick / box];
  }

  function buffer(mark, words) {
    arches = [archOf(mark.red, mark.box), archOf(mark.pale, mark.box)];
    arches[0][0] = arches[1][0] = 0; // one shared centre line
    var data = new Float32Array(N * STRIDE), reds = Math.round(MARK * mark.red.length / (mark.red.length + mark.pale.length));
    for (var i = 0; i < N; i++) {
      var o = i * STRIDE, inMark = i < MARK, inWords = i >= MARK + FIELD && i < MARK + FIELD + WORDS, inRing = i >= MARK + FIELD + WORDS, kind = 0, seed = rnd(), x = 0, y = 0, tone = rnd() < 0.14 ? 2 : 0;
      if (inMark) {
        // Evenly spaced in three streams of one speed each. Random places or
        // speeds would clump, and drifting clumps make the arches look crooked.
        var isRed = i < reds, n = isRed ? i : i - reds, count = isRed ? reds : MARK - reds;
        var stream = n % 3, arch = arches[isRed ? 0 : 1];
        x = (n + rnd() * 2) / count % 1;
        y = ((n * 0.618034) % 1 - 0.5) * arch[4] * 0.96 + (rnd() - 0.5) * (rnd() < 0.12 ? 0.05 : 0.008);
        seed = (Math.floor(rnd() * 5) + (stream + 0.05 + rnd() * 0.9) / 3) / 5.7;
        kind = isRed ? 1 : 2;
        if (n % 46 === 7) y *= 0.4; // big stars stay inside, on the edge they'd bend the outline
        if (isRed) tone = rnd() < 0.8 ? 1 : 2;
      }
      if (inWords) {
        var spot = words.length ? words[Math.floor(rnd() * words.length)] : [0, 0];
        x = spot[0]; y = spot[1]; kind = words.length ? 3 : 0; tone = rnd() < 0.2 ? 2 : 0;
      }
      if (inRing) {
        var nth = i - MARK - FIELD - WORDS;
        x = (nth % RING + rnd()) / RING; y = 1.5 + rnd() * rnd() * 13;
        kind = nth < RING ? 4 : 5; tone = rnd() < 0.45 ? 1 : rnd() < 0.4 ? 2 : 0;
      }
      var flare = (inMark ? n % 46 === 7 : rnd() < (inWords ? 0.012 : 0.03)) ? 1 : 0;
      data.set([x, y, rnd(), rnd(), Math.pow(rnd(), 1.6),
        flare ? 2 + rnd() * 2.2 : 0.55 + Math.pow(rnd(), 4) * 1.3, seed, flare, kind, tone], o);
    }
    return data;
  }

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  var u = {}, sky, pic, picData, points, arches, w = 0, h = 0, dpr = 1, y = scrollY, scatter = null, frame = 0, last = 0, age = 0;
  var lean = [0, 0], pull = [0, 0], hot = [0, 0], drawn = 0; // where the cursor pulls the sparks, -1..1

  // One program with its points; use() makes it current.
  function layer(vert, frag, data, stride, attribs, names) {
    var prog = gl.createProgram(), buf = gl.createBuffer(), at = {};
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
    attribs.forEach(function (a, i) { gl.bindAttribLocation(prog, i, a[0]); });
    gl.linkProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    names.forEach(function (n) { at[n] = gl.getUniformLocation(prog, n); });
    return { u: at, count: data.length / stride, use: function () {
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      attribs.forEach(function (a, i) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, a[1], gl.FLOAT, false, stride * 4, a[2] * 4);
      });
    } };
  }

  function setup() {
    sky = layer(VERT, FRAG, points, STRIDE, [['aMark', 2, 0], ['aField', 3, 2], ['aLook', 4, 5], ['aTone', 1, 9]],
      ['uRes', 'uSlot', 'uScatter', 'uScroll', 'uTime', 'uDpr', 'uCrowd', 'uLean', 'uAge', 'uTitle', 'uArch', 'uBtn', 'uHot']);
    pic = picData && layer(PIC_VERT, PIC_FRAG, picData, 6, [['aCell', 2, 0], ['aRand', 4, 2]],
      ['uRes', 'uRect', 'uGo', 'uTime', 'uDpr', 'uStep', 'uBox', 'uSlot', 'uArch']);
    if (pic) { pic.use(); gl.uniform4fv(pic.u.uArch, arches[0].slice(0, 4).concat(arches[1].slice(0, 4))); }
    if (pic) texture(shot.querySelector('img'));
    u = sky.u; sky.use();
    gl.uniform4fv(u.uArch, arches[0].slice(0, 4).concat(arches[1].slice(0, 4)));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    size();
  }

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } // setting it blanks the canvas
    gl.viewport(0, 0, canvas.width, canvas.height);
    wake();
  }

  function smooth(a, b, v) { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }

  function draw(now) {
    frame = 0;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    var quiet = still.matches;
    var first = slots[0].getBoundingClientRect(), end = slots[1].getBoundingClientRect();
    var useEnd = Math.abs(end.top + end.height / 2 - h / 2) < Math.abs(first.top + first.height / 2 - h / 2);
    var r = useEnd ? end : first, target, mid = first.top + first.height / 2;
    if (quiet) { target = 0; y = 0; }
    else {
      y += (scrollY - y) * (1 - Math.exp(-dt * 12));
      if (Math.abs(scrollY - y) < 0.1) y = scrollY;
      // The first mark lets go with the first bit of scrolling and then takes its time, the image waits for it.
      target = useEnd ? smooth(0, 0.85, (document.documentElement.scrollHeight - innerHeight - scrollY) / h)
                      : Math.min(1, Math.max(0, (Math.min(mid + scrollY, h * 0.6) - mid) / (h * (w > 720 ? 0.9 : 0.6))));
    }
    // Follow with a little lag, so a wheel notch reads as drift.
    scatter = scatter === null || quiet ? target : scatter + (target - scatter) * (1 - Math.exp(-dt * 7));
    for (var i = 0; i < 2; i++) lean[i] = quiet ? 0 : lean[i] + (pull[i] - lean[i]) * (1 - Math.exp(-dt * 3.5));
    gl.clear(gl.COLOR_BUFFER_BIT);
    sky.use();
    age = quiet ? 60 : age + dt; // seconds on screen, so a background tab still gets the arrival
    gl.uniform1f(u.uAge, age);
    var box = title.getBoundingClientRect();
    gl.uniform4f(u.uTitle, box.left, box.top, box.width, box.height);
    var rects = [];
    buttons.forEach(function (b, i) {
      var q = b.getBoundingClientRect(), on = age > 1 && b.matches(':hover, :focus-visible') ? 1 : 0;
      rects.push(q.left, q.top, q.width, q.height);
      hot[i] = quiet ? on : hot[i] + (on - hot[i]) * (1 - Math.exp(-dt * (on ? 6 : 4)));
    });
    gl.uniform4fv(u.uBtn, rects);
    gl.uniform2f(u.uHot, hot[0], hot[1]);
    gl.uniform2f(u.uLean, lean[0], lean[1]);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3f(u.uSlot, r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width, r.height) * 1.45);
    gl.uniform1f(u.uScatter, scatter);
    gl.uniform1f(u.uScroll, y / h);
    gl.uniform1f(u.uTime, quiet ? 0 : now / 1000);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uCrowd, Math.min(1, Math.max(0.35, w * h / 1000000)));
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, N);
    if (pic) drawPic(dt, quiet, now / 1000, first);
    if (!quiet) wake();
  }
  function drawPic(dt, quiet, time, slot) {
    // Stars leave the mark as it comes apart, the image is done about when all of it is on screen.
    var box = shot.getBoundingClientRect(), goal = Math.min(1, Math.max(0, (h * 0.94 - box.top) / Math.min(h * 0.74, box.height * 1.15)));
    drawn = quiet ? 1 : drawn + (goal - drawn) * (1 - Math.exp(-dt * 8));
    if (Math.abs(goal - drawn) < 0.001) drawn = goal;
    shot.classList.toggle('drawing', drawn < 1);
    shot.style.setProperty('--seen', smooth(0.88, 1, drawn).toFixed(3));
    if (drawn <= 0 || drawn >= 1 || box.bottom < 0) return;
    pic.use();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(pic.u.uRes, w, h);
    gl.uniform4f(pic.u.uRect, box.left, box.top, box.width, box.height);
    gl.uniform3f(pic.u.uSlot, slot.left + slot.width / 2, slot.top + slot.height / 2, Math.min(slot.width, slot.height) * 1.45);
    gl.uniform1f(pic.u.uGo, drawn);
    gl.uniform1f(pic.u.uTime, time);
    gl.uniform1f(pic.u.uDpr, dpr);
    gl.uniform1f(pic.u.uStep, Math.max(box.width / GRID, box.height / (pic.count / GRID)) * 2.6);
    gl.uniform2f(pic.u.uBox, box.width, box.height);
    gl.drawArrays(gl.POINTS, 0, pic.count);
  }
  function wake() { if (!frame && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(draw); }

  fetch('assets/favicon.svg').then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (t) {
    points = buffer(markPoints(new DOMParser().parseFromString(t, 'image/svg+xml')), titlePoints());
    setup();
    var img = shot.querySelector('img');
    img.decode().then(function () { picData = picPoints(img); if (!gl.isContextLost()) setup(); }).catch(function () {}); // without it the image just shows
    canvas.classList.add('on');
    addEventListener('resize', size);
    addEventListener('scroll', wake, { passive: true });
    addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') pull = [e.clientX / w * 2 - 1, e.clientY / h * 2 - 1];
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { pull = [0, 0]; });
    buttons.forEach(function (b) { // only matters with reduced motion, where nothing else redraws
      ['pointerenter', 'pointerleave', 'focus', 'blur'].forEach(function (n) { b.addEventListener(n, wake); });
    });
    document.addEventListener('visibilitychange', wake);
    still.addEventListener('change', wake);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); shot.classList.remove('drawing'); });
    canvas.addEventListener('webglcontextrestored', setup);
  }).catch(function (e) { console.warn('Starfield off:', e); });
})();
