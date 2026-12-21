/* Skelett und Posen-Löser der Anatomie-Figur (Beta). Die Übungen stehen in fig-ex.js.
   Koordinaten: mm, z oben, Vorderseite -y, anatomisch rechts = -x. */
(function () {
  'use strict';
  var F = (window.Fig3D = window.Fig3D || {});

  // ---------------------------------------------------------------- Vektoren
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function orth(v, a) { return nrm(sub(v, mul(a, dot(v, a)))); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function sstep(e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
  var DEG = Math.PI / 180;

  // ---------------------------------------------------------------- 3x3-Matrizen (spaltenweise)
  var I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function mCols(a, b, c) { return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]]; }
  function mMul(a, b) {
    var o = new Array(9);
    for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
    return o;
  }
  function mVec(m, v) { return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; }
  function mT(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
  function mAxis(k, ang) {
    var c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, x = k[0], y = k[1], z = k[2];
    return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
  }
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  // ---------------------------------------------------------------- Quaternionen [w,x,y,z]
  function qFromM(m) {
    var tr = m[0] + m[4] + m[8], s, q;
    if (tr > 0) { s = Math.sqrt(tr + 1) * 2; q = [s / 4, (m[5] - m[7]) / s, (m[6] - m[2]) / s, (m[1] - m[3]) / s]; }
    else if (m[0] > m[4] && m[0] > m[8]) { s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [(m[5] - m[7]) / s, s / 4, (m[3] + m[1]) / s, (m[6] + m[2]) / s]; }
    else if (m[4] > m[8]) { s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[6] - m[2]) / s, (m[3] + m[1]) / s, s / 4, (m[7] + m[5]) / s]; }
    else { s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[1] - m[3]) / s, (m[6] + m[2]) / s, (m[7] + m[5]) / s, s / 4]; }
    return q;
  }
  function qToM(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
  }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
    if (d < 0) { d = -d; s = -1; }
    var ka, kb;
    if (d > 0.9995) { ka = 1 - t; kb = t; }
    else { var th = Math.acos(d), sn = Math.sin(th); ka = Math.sin((1 - t) * th) / sn; kb = Math.sin(t * th) / sn; }
    kb *= s;
    var q = [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb];
    var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }
  function mSlerp(a, b, t) { return qToM(qSlerp(qFromM(a), qFromM(b), t)); }

  // ---------------------------------------------------------------- Transformationen {R, t}: x' = R x + t
  function piv(R, j0, jw) { return { R: R, t: sub(jw, mVec(R, j0)) }; }
  function app(T, x) { return add(mVec(T.R, x), T.t); }
  function child(Tp, j0, Rl) { var R = mMul(Tp.R, Rl); return piv(R, j0, app(Tp, j0)); }

  // ---------------------------------------------------------------- Rig
  function Rig(h) {
    var J = (this.J = h.joints), self = this;
    this.names = h.bones;
    this.NBody = h.bones.length;
    this.NP = 8; // Geräte: Platz 0 = fest im Raum ("world"), 1..7 = von der Übung je Bild gesetzt ("p1".."p7")
    this.NB = this.NBody + this.NP;
    this.idx = {};
    h.bones.forEach(function (n, i) { self.idx[n] = i; });
    this.idx.world = this.NBody;
    for (var pi = 1; pi < this.NP; pi++) this.idx['p' + pi] = this.NBody + pi;
    this.mat = new Float32Array(16 * this.NB);
    for (pi = 0; pi < this.NP; pi++) this.put(pi === 0 ? 'world' : 'p' + pi, { R: I3, t: [0, 0, 0] });
    this.side = {};
    ['R', 'L'].forEach(function (S) {
      var sx = S === 'R' ? -1 : 1;
      var s = { S: S, sx: sx, sh: J['shoulder' + S], el: J['elbow' + S], wr: J['wrist' + S], sc: J['sc' + S], ac: J['ac' + S], hip: J['hip' + S], knee: J['knee' + S], ankle: J['ankle' + S] };
      s.a0 = nrm(sub(s.el, s.sh)); s.b0 = nrm(sub(s.wr, s.el));
      s.L1 = len(sub(s.el, s.sh)); s.L2 = len(sub(s.wr, s.el));
      s.eAxis = J['elbowAxis' + S];
      var nu = orth(s.eAxis, s.a0), nf = orth(s.eAxis, s.b0);
      s.armFaT = mT(mCols(nu, s.a0, cross(nu, s.a0)));
      s.armFbT = mT(mCols(nf, s.b0, cross(nf, s.b0)));
      s.la0 = nrm(sub(s.knee, s.hip)); s.lb0 = nrm(sub(s.ankle, s.knee));
      s.LL1 = len(sub(s.knee, s.hip)); s.LL2 = len(sub(s.ankle, s.knee));
      var na = orth(X, s.la0), nb = orth(X, s.lb0);
      s.legFaT = mT(mCols(na, s.la0, cross(na, s.la0)));
      s.legFbT = mT(mCols(nb, s.lb0, cross(nb, s.lb0)));
      s.hf = J['handF' + S]; s.hu = J['handU' + S]; s.hp = J['handP' + S];
      s.sigma = dot(cross(s.hu, s.hf), s.hp) > 0 ? 1 : -1;
      s.handF0T = mT(mCols(s.hu, s.hf, s.hp));
      s.curl = J['curlAxis' + S];
      s.fingers = J['fingers' + S]; s.thumb = J['thumb' + S];
      var m = [0, 0, 0];
      for (var i = 0; i < 4; i++) m = add(m, s.fingers[i][1]);
      m = mul(m, 0.25);
      // Griffmitte (Achse einer umfassten Stange) in Ruhelage
      s.grip = add(add(m, mul(s.hp, 24)), mul(s.hf, 6));
      self.side[S] = s;
    });
  }

  Rig.prototype.put = function (name, T) {
    var o = this.idx[name] * 16, m = this.mat, R = T.R, t = T.t;
    m[o] = R[0]; m[o + 1] = R[1]; m[o + 2] = R[2]; m[o + 3] = 0;
    m[o + 4] = R[3]; m[o + 5] = R[4]; m[o + 6] = R[5]; m[o + 7] = 0;
    m[o + 8] = R[6]; m[o + 9] = R[7]; m[o + 10] = R[8]; m[o + 11] = 0;
    m[o + 12] = t[0]; m[o + 13] = t[1]; m[o + 14] = t[2]; m[o + 15] = 1;
  };

  // Geräte-Transformationen p1..p7 setzen (fehlende bleiben unverändert)
  Rig.prototype.setProps = function (list) {
    for (var i = 0; list && i < list.length && i < this.NP - 1; i++) if (list[i]) this.put('p' + (i + 1), list[i]);
  };

  /* Pose P:
     pelvisPos, pelvisRot, spineRot, chestRot, neckRot, headRot (lokal)
     legs[S]: { foot: {R,t} Welt, pole }               (fehlt: Bein folgt dem Becken)
     arms[S]: { girdle: lokale Rotation,
                ik: { wrist | grip, pole, handU, handF }  oder  fk: { upper, elbow, twist, wrist },
                curl: [mcp, pip, dip], thumb: [opp, abd, flex1, flex2] } */
  Rig.prototype.solve = function (P) {
    var J = this.J, self = this, out = {};
    var pel = piv(P.pelvisRot || I3, J.midHip, P.pelvisPos || J.midHip);
    var spine = child(pel, J.spine, P.spineRot || I3);
    var chest = child(spine, J.chest, P.chestRot || I3);
    var neck = child(chest, J.neck, P.neckRot || I3);
    var head = child(neck, J.head, P.headRot || I3);
    this.put('pelvis', pel); this.put('spine', spine); this.put('chest', chest); this.put('neck', neck); this.put('head', head);
    out.chest = chest; out.pelvis = pel;

    ['R', 'L'].forEach(function (S) {
      var s = self.side[S];
      // ------------------------------------------------ Bein
      var leg = P.legs && P.legs[S];
      if (!leg) {
        ['hp1', 'hp2', 'thigh', 'kn1', 'kn2', 'shin', 'foot'].forEach(function (b) { self.put(b + S, pel); });
        out['hip' + S] = app(pel, s.hip); out['knee' + S] = app(pel, s.knee); out['ankle' + S] = app(pel, s.ankle); out['foot' + S] = pel; out['shin' + S] = pel;
      } else {
        var Hw = app(pel, s.hip), foot = leg.foot, Aw = app(foot, s.ankle);
        var d = sub(Aw, Hw), dl = len(d), dh = mul(d, 1 / dl);
        dl = Math.min(dl, (s.LL1 + s.LL2) * 0.9995);
        var n = nrm(cross(leg.pole, d)), perp = cross(dh, n);
        var a = (s.LL1 * s.LL1 - s.LL2 * s.LL2 + dl * dl) / (2 * dl), hh = Math.sqrt(Math.max(s.LL1 * s.LL1 - a * a, 0));
        var Kw = add(Hw, add(mul(dh, a), mul(perp, hh)));
        var av = nrm(sub(Kw, Hw)), bv = nrm(sub(Aw, Kw));
        var Rt = mMul(mCols(n, av, cross(n, av)), s.legFaT), Rs = mMul(mCols(n, bv, cross(n, bv)), s.legFbT);
        self.put('hp1' + S, piv(mSlerp(pel.R, Rt, 1 / 3), s.hip, Hw));
        self.put('hp2' + S, piv(mSlerp(pel.R, Rt, 2 / 3), s.hip, Hw));
        self.put('thigh' + S, piv(Rt, s.hip, Hw));
        self.put('kn1' + S, piv(mSlerp(Rt, Rs, 1 / 3), s.knee, Kw));
        self.put('kn2' + S, piv(mSlerp(Rt, Rs, 2 / 3), s.knee, Kw));
        self.put('shin' + S, piv(Rs, s.knee, Kw));
        self.put('foot' + S, foot);
        out['hip' + S] = Hw; out['knee' + S] = Kw; out['ankle' + S] = Aw; out['foot' + S] = foot; out['shin' + S] = piv(Rs, s.knee, Kw);
      }
      // ------------------------------------------------ Arm
      var arm = (P.arms && P.arms[S]) || {};
      var clav = child(chest, s.sc, arm.clav || I3);
      var gir = child(clav, s.ac, arm.scap || I3);
      var Sw = app(gir, s.sh), Ru, Rf, Ew, Ww, Rh;
      if (arm.ik) {
        var ik = arm.ik;
        if (ik.handU) {
          var hu = nrm(ik.handU), hf = orth(ik.handF, hu), hp = s.sigma > 0 ? cross(hu, hf) : cross(hf, hu);
          Rh = mMul(mCols(hu, hf, hp), s.handF0T);
        }
        Ww = ik.wrist ? ik.wrist : sub(ik.grip, mVec(Rh, sub(s.grip, s.wr)));
        var d2 = sub(Ww, Sw), dl2 = len(d2), dh2 = mul(d2, 1 / dl2);
        var maxl = (s.L1 + s.L2) * 0.999;
        if (dl2 > maxl) { dl2 = maxl; Ww = add(Sw, mul(dh2, dl2)); }
        var n2 = nrm(cross(ik.pole, d2)), perp2 = cross(dh2, n2);
        var a2 = (s.L1 * s.L1 - s.L2 * s.L2 + dl2 * dl2) / (2 * dl2), h2 = Math.sqrt(Math.max(s.L1 * s.L1 - a2 * a2, 0));
        Ew = add(Sw, add(mul(dh2, a2), mul(perp2, h2)));
        var au = nrm(sub(Ew, Sw)), bu = nrm(sub(Ww, Ew));
        Ru = mMul(mCols(n2, au, cross(n2, au)), s.armFaT);
        Rf = mMul(mCols(n2, bu, cross(n2, bu)), s.armFbT);
        if (!Rh) Rh = mMul(mMul(Rf, mAxis(s.b0, ik.twist || 0)), ik.wristRot || I3);
      } else {
        var fk = arm.fk || {};
        Ru = mMul(gir.R, fk.upper || I3);
        Ew = add(Sw, mVec(Ru, sub(s.el, s.sh)));
        Rf = mMul(Ru, mAxis(s.eAxis, fk.elbow || 0));
        Ww = add(Ew, mVec(Rf, sub(s.wr, s.el)));
        Rh = mMul(mMul(Rf, mAxis(s.b0, fk.twist || 0)), fk.wrist || I3);
      }
      // Verdrehung des Unterarms aus der Handstellung ableiten
      var q = qFromM(mMul(mT(Rf), Rh)), pr = q[1] * s.b0[0] + q[2] * s.b0[1] + q[3] * s.b0[2];
      var tau = 2 * Math.atan2(pr, q[0]);
      if (tau > Math.PI) tau -= 2 * Math.PI;
      if (tau < -Math.PI) tau += 2 * Math.PI;
      self.put('clav' + S, clav);
      self.put('scap' + S, gir);
      // Oberarm: Schwenk und Verdrehung trennen (Schultermuskeln folgen nur dem Schwenk)
      var qr = qFromM(mMul(mT(gir.R), Ru)), pu = qr[1] * s.a0[0] + qr[2] * s.a0[1] + qr[3] * s.a0[2];
      var tw = 2 * Math.atan2(pu, qr[0]);
      if (tw > Math.PI) tw -= 2 * Math.PI;
      if (tw < -Math.PI) tw += 2 * Math.PI;
      var R0 = mMul(Ru, mAxis(s.a0, -tw));
      self.put('sh1' + S, piv(mSlerp(gir.R, R0, 1 / 3), s.sh, Sw));
      self.put('sh2' + S, piv(mSlerp(gir.R, R0, 2 / 3), s.sh, Sw));
      self.put('ua0' + S, piv(R0, s.sh, Sw));
      self.put('ua1' + S, piv(mMul(R0, mAxis(s.a0, tw / 2)), s.sh, Sw));
      self.put('uarm' + S, piv(Ru, s.sh, Sw));
      self.put('el1' + S, piv(mSlerp(Ru, Rf, 1 / 3), s.el, Ew));
      self.put('el2' + S, piv(mSlerp(Ru, Rf, 2 / 3), s.el, Ew));
      self.put('farm' + S, piv(Rf, s.el, Ew));
      for (var k = 1; k <= 3; k++) self.put('fa' + k + S, piv(mMul(Rf, mAxis(s.b0, tau * k / 3)), s.el, Ew));
      var hand = piv(Rh, s.wr, Ww);
      self.put('hand' + S, hand);
      out['hand' + S] = hand;
      out['shoulder' + S] = Sw; out['elbow' + S] = Ew; out['wrist' + S] = Ww; out['grip' + S] = app(hand, s.grip);
      // Finger
      var c = arm.curl || [0, 0, 0], names = 'abc';
      for (var i = 0; i < 4; i++) {
        var T = hand;
        for (var j = 0; j < 3; j++) {
          T = child(T, s.fingers[i][j + 1], mAxis(s.curl, c[j] * (arm.spread ? arm.spread[i] : 1)));
          self.put('f' + i + names[j] + S, T);
        }
      }
      var th = arm.thumb || [0, 0, 0, 0], tp = s.thumb;
      // Daumen: im Grundgelenk von der Handfläche abspreizen, dann gegenläufig zu den Fingern über den Griff beugen
      var Ta = child(hand, tp[0], mMul(mAxis(s.hp, s.sigma * th[0]), mAxis(s.curl, th[1])));
      var Tb = child(Ta, tp[1], mAxis(s.curl, -th[2]));
      var Tc = child(Tb, tp[2], mAxis(s.curl, -th[3]));
      self.put('tha' + S, Ta); self.put('thb' + S, Tb); self.put('thc' + S, Tc);
    });
    return out;
  };

  F.Rig = Rig;
  F.math = { add: add, sub: sub, mul: mul, dot: dot, cross: cross, nrm: nrm, len: len, lerp: lerp, orth: orth, mix: mix, mAxis: mAxis, mMul: mMul, mVec: mVec, mT: mT, mCols: mCols,
    I3: I3, X: X, Y: Y, Z: Z, app: app, piv: piv, child: child, sstep: sstep, DEG: DEG };
})();
