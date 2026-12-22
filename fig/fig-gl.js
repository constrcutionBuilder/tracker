/* WebGL2-Darstellung der Anatomie-Figur: Skinning auf der GPU, Nachbearbeitung mit weicher Verschattung und Konturlinien. */
(function () {
  'use strict';
  var F = (window.Fig3D = window.Fig3D || {});
  var NR = 3000, FR = 8000, DIST = 5200;

  // ---------------------------------------------------------------- Modell laden
  F.loadModel = function (url) {
    // Die Modelldatei kann roh (.bin) oder als Base64-Text (.txt) vorliegen.
    var b64 = /\.txt$/.test(url);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Modell konnte nicht geladen werden (' + r.status + ')');
      return b64 ? r.text() : r.arrayBuffer();
    }).then(function (data) {
      if (!b64) return data;
      var bin = atob(data.replace(/\s+/g, '')), n = bin.length, out = new Uint8Array(n);
      for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
      return out.buffer;
    }).then(function (buf) {
      var dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x31474946) throw new Error('Unbekanntes Modellformat');
      var hl = dv.getUint32(4, true), vl = dv.getUint32(8, true);
      var header = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 12, hl)));
      return { h: header, verts: new Uint8Array(buf, 12 + hl, vl), idx: new Uint16Array(buf, 12 + hl + vl, header.nt * 3) };
    });
  };

  // ---------------------------------------------------------------- Geräte (Grundformen)
  function Mesh() { this.p = []; this.n = []; this.id = []; this.b = []; this.i = []; }
  Mesh.prototype.lathe = function (c, ax, prof, seg, id, bone) {
    // Rotationskörper um die Achse ax durch c; prof = [[Abstand entlang der Achse, Radius], ...]
    var m = F.math, a = m.nrm(ax), e1 = m.nrm(m.cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), e2 = m.cross(a, e1);
    for (var k = 0; k + 1 < prof.length; k++) {
      var p0 = prof[k], p1 = prof[k + 1], base = this.p.length / 3;
      var dx = p1[0] - p0[0], dr = p1[1] - p0[1], l = Math.hypot(dx, dr) || 1, na = -dr / l, nr = dx / l;
      for (var s = 0; s <= seg; s++) {
        var t = (s / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
        var rd = [e1[0] * cs + e2[0] * sn, e1[1] * cs + e2[1] * sn, e1[2] * cs + e2[2] * sn];
        for (var q = 0; q < 2; q++) {
          var pp = q ? p1 : p0;
          this.p.push(c[0] + a[0] * pp[0] + rd[0] * pp[1], c[1] + a[1] * pp[0] + rd[1] * pp[1], c[2] + a[2] * pp[0] + rd[2] * pp[1]);
          this.n.push(a[0] * na + rd[0] * nr, a[1] * na + rd[1] * nr, a[2] * na + rd[2] * nr);
          this.id.push(id); this.b.push(bone, 0, 0, 0);
        }
      }
      for (s = 0; s < seg; s++) { var o = base + s * 2; this.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  };

  // Quader mit Mittelpunkt c, halben Kantenlängen hs und Ausrichtung R (3x3, spaltenweise; fehlt = achsparallel)
  Mesh.prototype.box = function (c, hs, R, id, bone) {
    var m = F.math, Rm = R || m.I3, self = this;
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(function (n) {
      var a = n[0] ? 0 : (n[1] ? 1 : 2), u = (a + 1) % 3, v = (a + 2) % 3, sg = n[a], base = self.p.length / 3, nw = m.mVec(Rm, n);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
        var l = [0, 0, 0]; l[a] = sg * hs[a]; l[u] = q[0] * hs[u]; l[v] = q[1] * hs[v];
        var w = m.add(c, m.mVec(Rm, l));
        self.p.push(w[0], w[1], w[2]); self.n.push(nw[0], nw[1], nw[2]); self.id.push(id); self.b.push(bone, 0, 0, 0);
      });
      self.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
  };
  // Stab mit Endkappen von a nach b
  Mesh.prototype.tube = function (a, b, r, id, bone, seg) {
    var m = F.math, d = m.sub(b, a), l = m.len(d);
    this.lathe(a, d, [[0, 0], [0, r], [l, r], [l, 0]], seg || 14, id, bone);
  };

  // Geräte je Übung: ex.props(B, rig) baut sie aus Quadern, Stäben und Rotationskörpern.
  // bone: Name eines Körperteils ('handR', 'chest' …), 'world' (fest im Raum) oder 'p1'..'p7' (von ex.dyn je Bild gesetzt).
  function buildProps(rig, ids) {
    var out = {};
    F.EXERCISES.forEach(function (ex) {
      if (!ex.props) return;
      var mesh = new Mesh();
      function bi(bone) { var i = rig.idx[bone]; if (i == null) throw new Error('Unbekannter Knochen: ' + bone); return i; }
      var B = {
        lathe: function (c, ax, prof, seg, mat, bone) { mesh.lathe(c, ax, prof, seg, ids[mat], bi(bone)); },
        box: function (c, hs, R, mat, bone) { mesh.box(c, hs, R, ids[mat], bi(bone)); },
        tube: function (a, b, r, mat, bone, seg) { mesh.tube(a, b, r, ids[mat], bi(bone), seg); },
        // Strecke der Länge 1 entlang z: wird über ihre Transformation zwischen zwei Punkte gespannt (Seile, Hebel)
        seg: function (r, mat, bone) { mesh.lathe([0, 0, 0], [0, 0, 1], [[0, 0], [0, r], [1, r], [1, 0]], 10, ids[mat], bi(bone)); }
      };
      ex.props(B, rig);
      if (mesh.p.length / 3 > 65535) throw new Error('Gerät zu groß: ' + ex.id);
      out[ex.id] = mesh;
    });
    return out;
  }

  // ---------------------------------------------------------------- Shader
  var VS = '#version 300 es\n' +
    'layout(location=0) in vec3 aPos; layout(location=1) in float aId; layout(location=2) in vec3 aNrm; layout(location=3) in uvec4 aBone; layout(location=4) in vec4 aW;\n' +
    'uniform highp sampler2D uBones; uniform highp sampler2D uPart; uniform mat4 uVP; uniform mat3 uView; uniform vec4 uQ;\n' +
    'out vec3 vN; out vec4 vC; flat out float vId;\n' +
    'mat4 bone(uint i){ int r=int(i); return mat4(texelFetch(uBones,ivec2(0,r),0),texelFetch(uBones,ivec2(1,r),0),texelFetch(uBones,ivec2(2,r),0),texelFetch(uBones,ivec2(3,r),0)); }\n' +
    'void main(){ vec3 p = aPos*uQ.w + uQ.xyz;\n' +
    '  mat4 m = bone(aBone.x)*aW.x + bone(aBone.y)*aW.y + bone(aBone.z)*aW.z + bone(aBone.w)*aW.w;\n' +
    '  gl_Position = uVP*(m*vec4(p,1.)); vN = uView*(mat3(m)*aNrm); vC = texelFetch(uPart, ivec2(int(aId+.5),0), 0); vId = aId; }';
  var FS = '#version 300 es\n' +
    'precision highp float; in vec3 vN; in vec4 vC; flat in float vId; out vec4 o; uniform vec3 uL1; uniform vec3 uL2; uniform int uMode;\n' +
    'void main(){ if(uMode==1){ float id = vId+1.; o = vec4(mod(id,256.)/255., floor(id/256.)/255., 0., 1.); return; }\n' +
    '  vec3 n = normalize(vN);\n' +
    '  if(vC.a > .2){ if(n.z < 0.) n = -n;\n' +
    '    float d1 = max(dot(n,uL1),0.), d2 = .5+.5*dot(n,uL2); float s = pow(max(dot(n,normalize(uL1+vec3(0.,0.,1.))),0.), 48.);\n' +
    '    vec3 b = pow(vC.rgb, vec3(2.2)); vec3 c = b*(.9*d1+.45*d2+.25) + vec3(1.)*s*vC.a*.55;\n' +
    '    o = vec4(pow(c, vec3(.4545)), 1.); return; }\n' +
    '  if(gl_FrontFacing) n=-n;\n' +
    '  float k1 = .5+.5*dot(n,uL1); k1*=k1; float k2=.5+.5*dot(n,uL2);\n' +
    '  float sp = pow(max(dot(n,normalize(uL1+vec3(0.,0.,1.))),0.),26.);\n' +
    '  float rim = pow(1.-max(n.z,0.),2.5);\n' +
    '  vec3 base = pow(vC.rgb, vec3(2.2));\n' +
    '  vec3 col = base*(1.30*k1+.50*k2+.26)*(1.-.28*rim) + vec3(.9)*sp*.06;\n' +
    '  o = vec4(pow(col, vec3(.4545)), 1.); }';
  var GV = '#version 300 es\n' +
    'layout(location=0) in vec2 q; uniform mat4 uVP; uniform vec4 uG; out vec2 vq; void main(){ vq = q; gl_Position = uVP*vec4(uG.x+q.x*uG.w, uG.y+q.y*uG.w, uG.z, 1.); }';
  var GF = '#version 300 es\n' +
    'precision highp float; in vec2 vq; out vec4 o; uniform vec3 uBg; uniform vec4 uG; uniform float uRad; void main(){\n' +
    '  float r = length(vq*uG.w*vec2(1., 1.2))/uRad; float a = .26*exp(-r*r*2.4) + .09*exp(-r*r*.55);\n' +
    '  a *= 1.-smoothstep(.8, 1., length(vq));\n' +
    '  o = vec4(mix(uBg, min(uBg*.45, vec3(.2,.2,.22)), a), 1.); }';
  var QV = '#version 300 es\n' +
    'layout(location=0) in vec2 q; out vec2 uv; void main(){ uv = q*.5+.5; gl_Position = vec4(q,0.,1.); }';
  var QF = '#version 300 es\n' +
    'precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uCol; uniform highp sampler2D uDep; uniform vec2 uPx; uniform float uAo; uniform float uLn;\n' +
    'float lin(vec2 t){ float d = texture(uDep,t).r; float z = d*2.-1.; return 2.*' + NR + '.*' + FR + './(' + (FR + NR) + '.-z*' + (FR - NR) + '.); }\n' +
    'void main(){ float dc = texture(uDep,uv).r; vec3 col = texture(uCol,uv).rgb; float zc = lin(uv);\n' +
    '  vec2 e = uPx*uLn; float l = lin(uv-vec2(e.x,0.)), r = lin(uv+vec2(e.x,0.)), u = lin(uv+vec2(0.,e.y)), d = lin(uv-vec2(0.,e.y));\n' +
    '  if(dc >= 1.){ float m = min(min(l,r),min(u,d)); o = vec4(mix(col, vec3(.13,.13,.14), m < ' + (FR - 200) + '. ? .85 : 0.), 1.); return; }\n' +
    '  float line = smoothstep(2.5, 9., abs(4.*zc-l-r-u-d));\n' +
    '  float occ = 0.;\n' +
    '  for(int i=0;i<16;i++){ float a = float(i)*2.39996; float rr = (2.3+float(i)*1.4)*uAo;\n' +
    '    float s = lin(uv+vec2(cos(a),sin(a))*rr*uPx); float df = zc-s;\n' +
    '    occ += smoothstep(1.,10.,df)*(1.-smoothstep(25.,70.,df)); }\n' +
    '  float ao = 1.-.62*occ/16.;\n' +
    '  col = pow(col, vec3(2.2))*ao*(1.-.55*line);\n' +
    '  o = vec4(pow(col, vec3(.4545)),1.); }';

  // ---------------------------------------------------------------- Renderer
  // opts.theme: 'dark' = dunkler Hintergrund mit helleren Geräten (für die App), sonst hell
  F.createRenderer = function (canvas, model, rig, opts) {
    var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    var h = model.h, nParts = h.parts.length, ID_STEEL = nParts, ID_PLATE = nParts + 1, ID_PAD = nParts + 2, NID = nParts + 3;
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }
    function prog(v, f) {
      var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      return { p: p, u: u };
    }
    var pm = prog(VS, FS), pg = prog(GV, GF), pq = prog(QV, QF);

    // Figur: ein Vertex-Puffer, je Chunk ein VAO (16-Bit-Indizes)
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, model.verts, gl.STATIC_DRAW);
    var ib = gl.createBuffer();
    var chunks = h.chunks.map(function (c) {
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      var o = c[0] * 20;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, false, 20, o);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_SHORT, false, 20, o + 6);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 20, o + 8);
      gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 20, o + 12);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 20, o + 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      return { vao: vao, off: c[2] * 2, n: c[3] };
    });
    gl.bindVertexArray(chunks[0].vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    // Geräte
    var propMeshes = buildProps(rig, { steel: ID_STEEL, plate: ID_PLATE, pad: ID_PAD }), props = {};
    Object.keys(propMeshes).forEach(function (k) {
      var m = propMeshes[k], vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      function buf(loc, data, size, type, norm, integer) {
        var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc);
        if (integer) gl.vertexAttribIPointer(loc, size, type, 0, 0); else gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
      }
      var nv = m.p.length / 3, w = new Uint8Array(nv * 4);
      for (var i = 0; i < nv; i++) w[i * 4] = 255;
      buf(0, new Float32Array(m.p), 3, gl.FLOAT, false); buf(1, new Float32Array(m.id), 1, gl.FLOAT, false); buf(2, new Float32Array(m.n), 3, gl.FLOAT, false);
      buf(3, new Uint8Array(m.b), 4, gl.UNSIGNED_BYTE, false, true); buf(4, w, 4, gl.UNSIGNED_BYTE, true);
      var e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
      props[k] = { vao: vao, n: m.i.length };
    });
    gl.bindVertexArray(null);

    // Vollbild-Dreieck und Bodenfläche
    var qvao = gl.createVertexArray(); gl.bindVertexArray(qvao);
    var qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var gvao = gl.createVertexArray(); gl.bindVertexArray(gvao);
    var gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Texturen: Knochenmatrizen, Farben je Teil
    function tex(filter) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    var tBones = tex(gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, rig.NB);
    var tPart = tex(gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, NID, 1);
    var partCol = new Uint8Array(NID * 4);

    var fbo = gl.createFramebuffer(), tc = null, td = null, W = 0, H = 0;
    function resize(w, hh) {
      w = Math.max(2, Math.round(w)); hh = Math.max(2, Math.round(hh));
      if (w === W && hh === H) return;
      W = w; H = hh; canvas.width = W; canvas.height = H;
      if (tc) { gl.deleteTexture(tc); gl.deleteTexture(td); }
      tc = tex(gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
      td = tex(gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tc, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, td, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    var COL = { M: [0.66, 0.65, 0.66], S: [0.90, 0.88, 0.84], K: [0.80, 0.78, 0.765], prim: [0.68, 0.95, 0.22], sec: [0.36, 0.68, 1.0], steel: [0.36, 0.37, 0.40], plate: [0.17, 0.175, 0.19], pad: [0.27, 0.275, 0.30] };
    var BG = [0.957, 0.957, 0.961];
    if (opts && opts.theme === 'dark') {
      BG = [0.122, 0.141, 0.176];
      COL.steel = [0.62, 0.64, 0.69]; COL.plate = [0.40, 0.41, 0.45]; COL.pad = [0.34, 0.36, 0.42];
    }
    function word(name, key) {
      for (var i = name.indexOf(key); i >= 0; i = name.indexOf(key, i + 1)) {
        if ((i === 0 || name[i - 1] === ' ') && (i + key.length === name.length || name[i + key.length] === ' ')) return true;
      }
      return false;
    }
    function setHighlight(prim, sec) {
      for (var i = 0; i < NID; i++) {
        var c, a = 0;
        if (i === ID_STEEL) { c = COL.steel; a = 255; } else if (i === ID_PLATE) { c = COL.plate; a = 120; } else if (i === ID_PAD) { c = COL.pad; a = 70; }
        else {
          var p = h.parts[i], nm = p.n.toLowerCase().replace(/\b(left|right) /g, ''); // „acromial part of right deltoid“ -> „acromial part of deltoid“
          c = COL[p.k];
          if (p.k === 'M') {
            if (prim && prim.some(function (k) { return word(nm, k); })) c = COL.prim;
            else if (sec && sec.some(function (k) { return word(nm, k); })) c = COL.sec;
          }
        }
        partCol[i * 4] = Math.round(c[0] * 255); partCol[i * 4 + 1] = Math.round(c[1] * 255); partCol[i * 4 + 2] = Math.round(c[2] * 255); partCol[i * 4 + 3] = a;
      }
      gl.bindTexture(gl.TEXTURE_2D, tPart); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NID, 1, gl.RGBA, gl.UNSIGNED_BYTE, partCol);
    }

    function mat4mul(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
    function nrm3(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
    var L1 = nrm3([-0.5, 0.75, 0.65]), L2 = nrm3([0.8, 0.1, 0.4]);

    /* st: { yaw, pitch, cz, zoom, prop, shadow:[x,y,r] , mode } */
    function draw(st) {
      var cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      // Ansicht = Rx(pitch) * M0 * Rz(yaw); M0: (x,y,z) -> (x,z,-y)
      var r = [cy, sp * sy, -cp * sy, -sy, sp * cy, -cp * cy, 0, cp, sp];
      var c = [st.cx || 0, st.cy == null ? -75 : st.cy, st.cz];
      var t = [-(r[0] * c[0] + r[3] * c[1] + r[6] * c[2]), -(r[1] * c[0] + r[4] * c[1] + r[7] * c[2]), -(r[2] * c[0] + r[5] * c[1] + r[8] * c[2]) - DIST];
      var Vm = new Float32Array([r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, t[0], t[1], t[2], 1]);
      var f = 5.6 * st.zoom, asp = W / H;
      var Pm = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (FR + NR) / (NR - FR), -1, 0, 0, 2 * FR * NR / (NR - FR), 0]);
      var VP = mat4mul(Pm, Vm);
      var idMode = st.mode === 1;

      gl.bindTexture(gl.TEXTURE_2D, tBones); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, rig.NB, gl.RGBA, gl.FLOAT, rig.mat);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H);
      gl.clearColor(idMode ? 0 : BG[0], idMode ? 0 : BG[1], idMode ? 0 : BG[2], 1); gl.clearDepth(1); gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!idMode && st.shadow) {
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
        gl.useProgram(pg.p); gl.bindVertexArray(gvao);
        gl.uniformMatrix4fv(pg.u.uVP, false, VP); gl.uniform4f(pg.u.uG, st.shadow[0], st.shadow[1], h.ground, 900); gl.uniform3fv(pg.u.uBg, BG);
        gl.uniform1f(pg.u.uRad, st.shadow[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.depthMask(true);
      }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.useProgram(pm.p);
      gl.uniformMatrix4fv(pm.u.uVP, false, VP); gl.uniformMatrix3fv(pm.u.uView, false, new Float32Array(r));
      gl.uniform3fv(pm.u.uL1, L1); gl.uniform3fv(pm.u.uL2, L2); gl.uniform1i(pm.u.uMode, idMode ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tBones); gl.uniform1i(pm.u.uBones, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tPart); gl.uniform1i(pm.u.uPart, 1);
      gl.uniform4f(pm.u.uQ, h.min[0], h.min[1], h.min[2], h.scale);
      for (var i = 0; i < chunks.length; i++) { gl.bindVertexArray(chunks[i].vao); gl.drawElements(gl.TRIANGLES, chunks[i].n, gl.UNSIGNED_SHORT, chunks[i].off); }
      if (st.prop && props[st.prop]) {
        gl.uniform4f(pm.u.uQ, 0, 0, 0, 1);
        gl.bindVertexArray(props[st.prop].vao); gl.drawElements(gl.TRIANGLES, props[st.prop].n, gl.UNSIGNED_SHORT, 0);
      }
      if (idMode) { gl.bindVertexArray(null); return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(pq.p); gl.bindVertexArray(qvao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tc); gl.uniform1i(pq.u.uCol, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, td); gl.uniform1i(pq.u.uDep, 1);
      var pxmm = (f / DIST) * (H / 2);
      gl.uniform2f(pq.u.uPx, 1 / W, 1 / H); gl.uniform1f(pq.u.uAo, pxmm); gl.uniform1f(pq.u.uLn, Math.min(1.5 * (st.line || 1), Math.max(1.0, 1.2 * pxmm)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    return { gl: gl, resize: resize, draw: draw, setHighlight: setHighlight, size: function () { return [W, H]; } };
  };
})();
