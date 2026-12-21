/* Übungen der Anatomie-Figur: Haltungen, Geräte und Reihenfolge. Die Texte stehen in fig-text.js.
   Koordinaten: mm, z oben, vorn = -y, anatomisch rechts = -x. u läuft je Wiederholung von 0 (Start) nach 1 (Umkehrpunkt) und zurück. */
(function () {
  'use strict';
  var F = window.Fig3D, M = F.math;
  var add = M.add, sub = M.sub, mul = M.mul, cross = M.cross, nrm = M.nrm, lerp = M.lerp, mix = M.mix;
  var mAxis = M.mAxis, mMul = M.mMul, mVec = M.mVec, mCols = M.mCols, I3 = M.I3, X = M.X, Y = M.Y, Z = M.Z, app = M.app, piv = M.piv, child = M.child, DEG = M.DEG;
  function rx(d) { return mAxis(X, d * DEG); }   // + = Oberkörper nach vorn neigen
  function ry(d) { return mAxis(Y, d * DEG); }
  function rz(d) { return mAxis(Z, d * DEG); }
  function dirLerp(a, b, t) { return nrm(lerp(nrm(a), nrm(b), t)); }
  var SIDES = ['R', 'L'];
  var GRIP = { curl: [62 * DEG, 78 * DEG, 42 * DEG], thumb: [28 * DEG, 42 * DEG, 22 * DEG, 30 * DEG] };
  var OPEN = { curl: [16 * DEG, 20 * DEG, 12 * DEG], thumb: [10 * DEG, 8 * DEG, 6 * DEG, 6 * DEG] };
  var LAST = {}; // Rumpf-Transformationen der zuletzt berechneten Pose (für die Geräte desselben Bildes)

  // ---------------------------------------------------------------- Bausteine für Haltungen
  function trunk(rig, P) {
    var J = rig.J, pel = piv(P.pelvisRot || I3, J.midHip, P.pelvisPos || J.midHip);
    var spine = child(pel, J.spine, P.spineRot || I3), chest = child(spine, J.chest, P.chestRot || I3);
    return (LAST.T = { pel: pel, spine: spine, chest: chest });
  }
  // Schultergürtel hebt und dreht sich mit dem Arm (e: 0 = Arm unten, 1 = Arm über Kopf)
  function girdle(sx, e) {
    return { clav: mMul(mAxis(Y, -sx * (5 + 17 * e) * DEG), mAxis(Z, sx * 3 * DEG)), scap: mAxis(nrm([sx * 0.64, 0.77, 0]), -sx * (6 + 18 * e) * DEG) };
  }
  function shoulderW(rig, T, S, g) {
    var s = rig.side[S];
    return app(child(child(T.chest, s.sc, (g && g.clav) || I3), s.ac, (g && g.scap) || I3), s.sh);
  }
  function reach(s) { return s.L1 + s.L2; }
  // Handstellung aus Fingerrichtung (Handrücken in Verlängerung des Unterarms) und Richtung, in die die Handfläche zeigt
  function hand(S, fingers, palm) { return { handU: S === 'R' ? cross(fingers, palm) : cross(palm, fingers), handF: fingers }; }
  function ikArm(g, ik, open) { return { clav: g && g.clav, scap: g && g.scap, ik: ik, curl: open ? OPEN.curl : GRIP.curl, thumb: open ? OPEN.thumb : GRIP.thumb }; }
  function fkArm(g, fk, open) { return { clav: g && g.clav, scap: g && g.scap, fk: fk, curl: open ? OPEN.curl : GRIP.curl, thumb: open ? OPEN.thumb : GRIP.thumb }; }
  function ext(o, a, b) { var k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  // Fuß flach auf dem Boden (lift: Höhe über dem Boden)
  function plant(rig, S, x, y, toe, lift, pole) {
    var s = rig.side[S];
    return { foot: piv(rz(s.sx * (toe || 0)), s.ankle, [x, y, s.ankle[2] + (lift || 0)]), pole: pole || [s.sx * 0.12, -1, 0.1] };
  }
  function standLegs(rig, P, stance, toe) {
    P.legs = {};
    SIDES.forEach(function (S) { var s = rig.side[S]; P.legs[S] = plant(rig, S, s.ankle[0] + s.sx * (stance || 0), s.ankle[1], toe || 0); });
  }
  // Bein frei im Raum: Hüftbeugung, Kniebeugung, Abspreizen, Fußgelenk (Grad, relativ zum Becken)
  function legFK(rig, T, S, flex, knee, abd, ankle) {
    var s = rig.side[S], R1 = mMul(T.pel.R, mMul(ry(-s.sx * (abd || 0)), rx(-flex)));
    var Hw = app(T.pel, s.hip), Kw = add(Hw, mVec(R1, sub(s.knee, s.hip)));
    var R2 = mMul(R1, rx(knee)), Aw = add(Kw, mVec(R2, sub(s.ankle, s.knee)));
    return { foot: piv(mMul(R2, rx(ankle || 0)), s.ankle, Aw), pole: add(sub(Kw, lerp(Hw, Aw, 0.5)), mul(mVec(R1, [0, -1, 0]), 30)) };
  }
  // Sitzen: Sitzfläche in Höhe seatZ, Füße flach vor dem Sitz. lean > 0 = nach hinten gelehnt
  function sit(rig, P, o) {
    var J = rig.J, hz = o.seatZ + 85, y = o.y == null ? J.midHip[1] : o.y;
    P.pelvisPos = [0, y, hz];
    P.pelvisRot = rx(-(o.lean || 0));
    P.legs = {};
    SIDES.forEach(function (S) {
      var s = rig.side[S], kz = s.ankle[2] + s.LL2 * 0.995, dz = hz - kz, run = Math.sqrt(Math.max(s.LL1 * s.LL1 - dz * dz, 0));
      var ky = y + (s.hip[1] - J.midHip[1]) - run;
      P.legs[S] = plant(rig, S, s.ankle[0] + s.sx * (o.spread == null ? 30 : o.spread), ky + (s.ankle[1] - s.knee[1]) - (o.fwd || 0), o.toe == null ? 8 : o.toe, 0, [s.sx * 0.1, -0.3, 1]);
    });
  }
  // Hängen: Becken so setzen, dass die Schultern unter dem Griff hängen (stretch: Anteil der Armlänge)
  function hangFrom(rig, P, grip, g, stretch) {
    var J = rig.J;
    P.pelvisPos = J.midHip.slice();
    var T = trunk(rig, P), s = rig.side.R, Sw = shoulderW(rig, T, 'R', g), d = reach(s) * stretch;
    var dx = grip[0] - Sw[0], h = Math.sqrt(Math.max(d * d - dx * dx, 0));
    P.pelvisPos = add(J.midHip, [0, grip[1] + 6 - Sw[1], grip[2] - 74 - h - Sw[2]]);
  }

  // ---------------------------------------------------------------- Bausteine für Geräte
  function segT(a, b) { // spannt eine Strecke der Länge 1 (entlang z) von a nach b
    var d = sub(b, a), z = nrm(d), e1 = nrm(cross(z, Math.abs(z[2]) < 0.9 ? Z : X));
    return { R: mCols(e1, cross(z, e1), d), t: a };
  }
  function barT(out) { // Stange durch beide Griffe; Ursprung in der Mitte, x entlang der Stange
    var x = nrm(sub(out.gripL, out.gripR)), z = M.orth(Z, x);
    return { R: mCols(x, cross(z, x), z), t: lerp(out.gripR, out.gripL, 0.5) };
  }
  function mid(out) { return lerp(out.gripR, out.gripL, 0.5); }
  var G = 0; // Bodenhöhe, wird beim ersten Aufbau aus dem Modell gesetzt
  F.setGround = function (z) { G = z; };

  function dumbbells(B, rig, sides) {
    (sides || SIDES).forEach(function (S) {
      var s = rig.side[S], hb = 'hand' + S;
      B.lathe(s.grip, s.hu, [[-66, 13.5], [66, 13.5]], 16, 'steel', hb);
      [-1, 1].forEach(function (sg) { B.lathe(s.grip, mul(s.hu, sg), [[62, 0], [62, 18], [66, 18], [68, 44], [74, 50], [112, 50], [118, 44], [118, 0]], 24, 'plate', hb); });
    });
  }
  // kurze Griffstange in der Hand (Maschinen- und Kabelgriffe)
  function handles(B, rig, half, sides) {
    (sides || SIDES).forEach(function (S) { var s = rig.side[S]; B.lathe(s.grip, s.hu, [[-half, 0], [-half, 12.5], [half, 12.5], [half, 0]], 14, 'steel', 'hand' + S); });
  }
  function barbell(B, bone, half, pr, c) {
    c = c || [0, 0, 0];
    B.lathe(c, X, [[-half, 0], [-half, 24], [-half + 250, 24], [-half + 250, 36], [-half + 262, 36], [-half + 262, 14.5],
      [half - 262, 14.5], [half - 262, 36], [half - 250, 36], [half - 250, 24], [half, 24], [half, 0]], 20, 'steel', bone);
    [-1, 1].forEach(function (sg) {
      var p = [c[0] + sg * (half - 250), c[1], c[2]];
      B.lathe(p, [sg, 0, 0], [[2, 0], [2, 60], [4, pr - 9], [10, pr], [36, pr], [42, pr - 9], [44, 60], [46, 0]], 40, 'plate', bone);
      B.lathe(p, [sg, 0, 0], [[48, 0], [48, 60], [50, pr - 55], [56, pr - 47], [76, pr - 47], [82, pr - 55], [84, 60], [86, 0]], 36, 'plate', bone);
      B.lathe(p, [sg, 0, 0], [[86, 34], [112, 34], [112, 24]], 20, 'steel', bone);
    });
  }
  // Polster am Rücken (bewegt sich mit dem Becken): von Höhe z0 bis z1 der Ruhehaltung
  function backPad(B, z0, z1, w) { B.box([0, 50, (z0 + z1) / 2], [w || 140, 30, (z1 - z0) / 2], null, 'pad', 'pelvis'); }
  // Sitzpolster mit Fuß, fest im Raum; y = Hüfte
  function seat(B, y, seatZ, len) {
    var l = len || 190;
    B.box([0, y - l + 80, seatZ - 28], [170, l, 28], null, 'pad', 'world');
    B.box([0, y - l + 80, (seatZ - 56 + G) / 2], [45, 45, (seatZ - 56 - G) / 2], null, 'steel', 'world');
    B.box([0, y - l + 80, G + 10], [190, 60, 10], null, 'steel', 'world');
  }
  function post(B, x, y, top, w) { B.box([x, y, (top + G) / 2], [w || 38, w || 38, (top - G) / 2], null, 'steel', 'world'); }
  function mat(B, y, len) { B.box([0, y, G + 9], [230, len, 9], null, 'pad', 'world'); }

  // ---------------------------------------------------------------- Haltungen
  var BAR = { c: [0, 10, 1374], grip: 340, half: 730 };
  function poseSquat(u, rig) {
    var J = rig.J, P = { legs: {}, arms: {} };
    var toe = 13 * DEG, stance = 52;
    P.pelvisPos = add(J.midHip, [0, 205 * u, -3 - 395 * u]);
    P.pelvisRot = rx(35 * u); P.spineRot = rx(3 * u); P.chestRot = rx(3 * u); P.neckRot = rx(-13 * u); P.headRot = rx(-12 * u);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx;
      P.legs[S] = { foot: piv(mAxis(Z, sx * toe), s.ankle, add(s.ankle, [sx * stance, 0, 0])), pole: [sx * Math.sin(toe + 8 * DEG), -Math.cos(toe + 8 * DEG), 0] };
      P.arms[S] = {
        clav: mMul(mAxis(Z, sx * 6 * DEG), mAxis(Y, -sx * 4 * DEG)),
        ik: { grip: app(T.chest, [sx * BAR.grip, BAR.c[1], BAR.c[2]]), pole: mVec(T.chest.R, [sx * 0.25, 0.75, -1]), handU: mVec(T.chest.R, [-sx, 0, 0]), handF: mVec(T.chest.R, [0, -0.15, 1]) },
        curl: GRIP.curl, thumb: GRIP.thumb
      };
    });
    return P;
  }

  function curlArms(P, rig, u, hammer) {
    P.arms = {};
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx;
      var upper = hammer ? mMul(mAxis(s.eAxis, (-3 + 10 * u) * DEG), ry(sx * 4))
        : mMul(mMul(mAxis(s.eAxis, (-3 + 12 * u) * DEG), ry(sx * 5)), mAxis(s.a0, sx * 14 * DEG));
      P.arms[S] = fkArm(null, { upper: upper, elbow: (3 + 124 * u) * DEG, twist: hammer ? sx * 88 * DEG : 0, wrist: hammer ? I3 : mAxis(s.curl, (6 + 8 * u) * DEG) });
    });
  }
  function poseCurl(u, rig) { var P = {}; curlArms(P, rig, u, false); trunk(rig, P); return P; }
  function poseHammer(u, rig) { var P = {}; curlArms(P, rig, u, true); trunk(rig, P); return P; }

  // Kurzhanteldrücken über Kopf; Ziele in der Ruhehaltung berechnet und mit dem Becken mitgeführt (stehend oder sitzend)
  function pressArms(P, rig, u) {
    var T = trunk(rig, P), rest = { pel: { R: I3, t: [0, 0, 0] } };
    rest.chest = child(child(rest.pel, rig.J.spine, P.spineRot || I3), rig.J.chest, P.chestRot || I3);
    u *= 0.93; // obere Endlage leicht verkürzt: Ellbogen bleiben minimal gebeugt
    P.arms = {};
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, g = girdle(sx, u);
      var Sw = shoulderW(rig, rest, S, g);
      var w0 = [sx * 345, -118, 1392], w1 = add(Sw, mul(nrm([sx * 0.19, -0.06, 1]), reach(s) * 0.972));
      var w = lerp(w0, w1, u);
      w[0] += sx * 38 * Math.sin(Math.PI * u); // leichter Bogen nach außen
      P.arms[S] = ikArm(g, { wrist: app(T.pel, w), pole: mVec(T.pel.R, [sx * 1, mix(-0.45, -0.2, u), mix(-0.75, -0.2, u)]),
        handU: mVec(T.pel.R, [-sx, 0, 0]), handF: mVec(T.pel.R, [sx * mix(-0.12, 0.05, u), mix(-0.1, 0, u), 1]) });
    });
  }
  function posePressSeat(u, rig) {
    var P = { chestRot: rx(-2) };
    sit(rig, P, { seatZ: 460, lean: 5 });
    pressArms(P, rig, u);
    return P;
  }

  var BENCH_Z = 430;
  function poseBench(u, rig) {
    var P = { legs: {}, arms: {} };
    P.pelvisRot = rx(-90); P.pelvisPos = [0, 0, BENCH_Z + 113];
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null);
      P.legs[S] = plant(rig, S, sx * 160, -425, 14, 0, [sx * 0.3, -0.3, 1]);
      var top = [sx * 290, Sw[1] - 45, Sw[2] + 487], bot = [sx * 290, Sw[1] - 175, BENCH_Z + 113 + 72];
      P.arms[S] = ikArm(null, ext({ wrist: lerp(top, bot, u), pole: [sx * 0.7, -0.25, -1] }, hand(S, [0, 0, 1], [0, -1, 0])));
    });
    return P;
  }

  function poseIncline(u, rig) {
    var P = { legs: {}, arms: {} };
    P.pelvisRot = rx(-60); P.pelvisPos = [0, 60, 500];
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null);
      P.legs[S] = plant(rig, S, sx * 150, -345, 12, 0, [sx * 0.25, -0.3, 1]);
      var top = [Sw[0] + sx * 35, Sw[1] - 35, Sw[2] + 492], bot = [Sw[0] + sx * 212, Sw[1] - 62, Sw[2] + 92];
      P.arms[S] = ikArm(null, ext({ wrist: lerp(top, bot, u), pole: [sx, -0.35, -0.85] }, hand(S, [0, 0, 1], [0, -0.87, -0.5])));
    });
    return P;
  }

  // Latzug: weit im Obergriff (Stange) oder eng mit neutralem Griff
  function poseLat(u, rig, close) {
    var P = { arms: {} };
    sit(rig, P, { seatZ: 470, lean: 5 + 9 * u });
    P.neckRot = rx(-8 * (1 - u));
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, g = girdle(sx, mix(1, 0.2, u)), Sw = shoulderW(rig, T, S, g), R = reach(s);
      var top = add(Sw, mul(nrm(close ? [-sx * 0.2, -0.16, 1] : [sx * 0.4, -0.14, 1]), R * 0.975));
      var S1 = shoulderW(rig, T, S, girdle(sx, 0.2));
      var bot = close ? [sx * 72, S1[1] - 205, S1[2] - 95] : [top[0], S1[1] - 160, S1[2] - 78];
      var h = close ? { handU: [0, 1, 0], handF: [0, 0, 1] } : hand(S, [0, 0, 1], [0, -1, 0]);
      P.arms[S] = ikArm(g, ext({ wrist: lerp(top, bot, u), pole: close ? [sx * 0.55, 0.15, -1] : [sx * 0.35, 0.4, -1] }, h));
    });
    return P;
  }
  var PULLEY_TOP = [0, -150, 2400];

  function poseLat1(u, rig) {
    var P = { arms: {} };
    sit(rig, P, { seatZ: 470, lean: 4 });
    var T = trunk(rig, P), s = rig.side.R, g = girdle(-1, mix(1, 0.15, u)), Sw = shoulderW(rig, T, 'R', g), S1 = shoulderW(rig, T, 'R', girdle(-1, 0.15));
    var top = add(Sw, mul(nrm([-0.12, -0.22, 1]), reach(s) * 0.975)), bot = [S1[0] - 98, S1[1] - 118, S1[2] - 8];
    P.arms.R = ikArm(g, { wrist: lerp(top, bot, u), pole: [-0.5, 0.45, -1], handU: [0, 1, 0], handF: [0, 0, 1] });
    P.arms.L = ikArm(null, ext({ grip: [112, P.pelvisPos[1] - 250, P.pelvisPos[2] + 82], pole: [1, 0.7, -0.2] }, hand('L', [-0.25, -1, -0.12], [0, 0, -1])), true);
    return P;
  }

  function poseRow(u, rig) {
    var P = { legs: {}, arms: {} };
    P.pelvisPos = [0, 0, 465]; P.pelvisRot = rx(9 - 13 * u);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null);
      P.legs[S] = { foot: piv(mMul(rx(-80), rz(sx * 8)), s.ankle, [sx * 105, -705, 285]), pole: [0, 0, 1] };
      var f0 = nrm([-sx * 0.16, -1, -0.36]), f1 = nrm([-sx * 0.45, -0.89, 0]);
      var w0 = add(Sw, mul(f0, reach(s) * 0.965)), w1 = sub([sx * 62, -150, 668], mul(f1, 72));
      P.arms[S] = ikArm(null, { wrist: lerp(w0, w1, u), pole: [sx * 0.35, 1, -0.25], handU: [0, 0, 1], handF: dirLerp(f0, f1, u) });
    });
    return P;
  }
  var ROW_PULLEY = [0, -1380, 640];

  function poseLateral(u, rig, cable) {
    var P = { arms: {} };
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx;
      if (cable && S === 'L') { P.arms[S] = fkArm(null, { upper: ry(-sx * 5), elbow: 9 * DEG, twist: sx * 80 * DEG }, true); return; }
      P.arms[S] = fkArm(girdle(sx, 0.35 * u), { upper: mMul(rz(-sx * 14 * u), ry(-sx * (7 + 57 * u))), elbow: (11 + 5 * u) * DEG, twist: sx * 88 * DEG });
    });
    trunk(rig, P);
    return P;
  }
  var LAT_PULLEY = [470, -110, 110];

  var KNEEL_Z = 58; // Kniegelenk über dem Boden beim Knien
  function kneelLegs(rig, P, yk) {
    P.legs = {};
    SIDES.forEach(function (S) {
      var s = rig.side[S];
      P.legs[S] = { foot: piv(rx(180), s.ankle, [s.sx * 78, yk + s.LL2 * 0.995, G + 52]), pole: [0, -0.25, -1] };
    });
  }
  function poseCrunch(u, rig) {
    var P = { arms: {} }, s0 = rig.side.R, yk = 60, hy = yk + 55 + 25 * u;
    P.pelvisPos = [0, hy, G + KNEEL_Z + Math.sqrt(s0.LL1 * s0.LL1 - (hy - yk) * (hy - yk))];
    P.pelvisRot = rx(16 + 12 * u); P.spineRot = rx(6 + 24 * u); P.chestRot = rx(6 + 22 * u); P.neckRot = rx(8 * u);
    kneelLegs(rig, P, yk);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var sx = rig.side[S].sx;
      P.arms[S] = ikArm(girdle(sx, 0.3), ext({ grip: app(T.chest, [sx * 108, -178, 1562]), pole: mVec(T.chest.R, [sx * 0.4, -1, -0.55]) },
        hand(S, mVec(T.chest.R, [0, 0, 1]), mVec(T.chest.R, [-sx, 0, 0]))));
    });
    return P;
  }
  var CRUNCH_PULLEY = [0, -330, 2250];

  var HACK = (function () {
    var R = rx(-30);
    return { R: R, d: mVec(R, [0, 0, 1]), e: mVec(R, [0, -1, 0]), rot: function (p) { var O = [0, -62, G]; return add(O, mVec(R, sub(p, O))); } };
  })();
  function poseHack(u, rig) {
    var J = rig.J, P = { legs: {}, arms: {} };
    P.pelvisRot = HACK.R; P.pelvisPos = add(HACK.rot(J.midHip), mul(HACK.d, -(25 + 330 * u)));
    trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx;
      P.legs[S] = { foot: piv(mMul(HACK.R, rz(sx * 12)), s.ankle, add(HACK.rot(add(s.ankle, [sx * 45, 0, 0])), mul(HACK.e, 210))), pole: mVec(HACK.R, [sx * 0.22, -1, 0]) };
      P.arms[S] = fkArm(null, { upper: mMul(ry(-sx * 24), rx(-22)), elbow: 138 * DEG, twist: sx * 60 * DEG });
    });
    return P;
  }

  function poseRdl(u, rig) {
    var J = rig.J, P = { arms: {} };
    P.pelvisPos = add(J.midHip, [0, 228 * u, -42 * u]); P.pelvisRot = rx(62 * u);
    P.spineRot = rx(-3 * u); P.chestRot = rx(-4 * u); P.neckRot = rx(-24 * u); P.headRot = rx(-14 * u);
    standLegs(rig, P, 12, 7);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null), r = reach(s) * 0.975;
      var wx = sx * 210, wy = mix(-178, -205, u), dx = wx - Sw[0], dy = wy - Sw[1];
      P.arms[S] = ikArm(null, ext({ wrist: [wx, wy, Sw[2] - Math.sqrt(Math.max(r * r - dx * dx - dy * dy, 0))], pole: [sx * 0.4, 1, 0.2] }, hand(S, [0, 0, -1], [0, 1, 0])));
    });
    return P;
  }

  var PRESS45 = [0, -0.7071, 0.7071], LP_Z = 262; // Beinpresse: Schlittenrichtung und Höhe der Hüfte
  function poseLegPress(u, rig) {
    var P = { legs: {}, arms: {} };
    P.pelvisRot = rx(-55); P.pelvisPos = [0, 220, LP_Z];
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Hw = app(T.pel, s.hip);
      P.legs[S] = { foot: piv(mMul(rx(-135), rz(sx * 10)), s.ankle, add(add(Hw, mul(PRESS45, mix(705, 440, u))), [sx * 30, 0, 0])), pole: [sx * 0.3, 0.7, 0.7] };
      P.arms[S] = fkArm(null, { upper: ry(-sx * 9), elbow: 28 * DEG, twist: sx * 82 * DEG });
    });
    return P;
  }

  function poseLegCurl(u, rig) {
    var P = { legs: {}, arms: {} };
    P.pelvisPos = [0, 0, 650]; P.pelvisRot = rx(-15);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var sx = rig.side[S].sx;
      P.legs[S] = legFK(rig, T, S, 75, mix(12, 108, u), 3, 0);
      P.arms[S] = fkArm(null, { upper: ry(-sx * 9), elbow: 26 * DEG, twist: sx * 82 * DEG });
    });
    return P;
  }

  var STEP = 110;
  function poseCalf(u, rig) {
    var J = rig.J, P = { legs: {}, arms: {} }, dy = 0, dz = 0;
    SIDES.forEach(function (S) {
      var s = rig.side[S], ball = [s.ankle[0], -178, G], Tf = piv(rx(mix(-12, 30, u)), ball, add(ball, [0, 0, STEP])), Aw = app(Tf, s.ankle);
      P.legs[S] = { foot: Tf, pole: [0, -1, 0] };
      dy += (Aw[1] - s.ankle[1]) / 2; dz += (Aw[2] - s.ankle[2]) / 2;
      P.arms[S] = fkArm(null, { upper: ry(-s.sx * 4), elbow: 9 * DEG, twist: s.sx * 78 * DEG }, true);
    });
    P.pelvisPos = add(J.midHip, [0, dy, dz - 2]);
    trunk(rig, P);
    return P;
  }

  function poseWheel(u, rig) {
    var P = { arms: {} }, s0 = rig.side.R, yk = 250, psi = mix(8, 58, u) * DEG, th = mix(70, 84, u), hz = G + 95;
    P.pelvisPos = [0, yk - s0.LL1 * Math.sin(psi), G + KNEEL_Z + s0.LL1 * Math.cos(psi)];
    P.pelvisRot = rx(th - 13); P.spineRot = rx(7); P.chestRot = rx(6); P.neckRot = rx(-14);
    kneelLegs(rig, P, yk);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, g = girdle(sx, mix(0.35, 0.95, u)), Sw = shoulderW(rig, T, S, g), r = reach(s) * 0.965 + 72;
      var gx = sx * 118, dx = gx - Sw[0], dz = hz - Sw[2], grip = [gx, Sw[1] - Math.sqrt(Math.max(r * r - dx * dx - dz * dz, 0)), hz];
      P.arms[S] = ikArm(g, ext({ grip: grip, pole: [sx * 0.6, 0.2, 1] }, hand(S, nrm(sub(grip, Sw)), [0, 0.3, -1])));
    });
    return P;
  }

  // Brustpresse an der Maschine: aufrecht oder schräg (Rückenlehne nach hinten geneigt)
  function poseMachinePress(u, rig, incl) {
    var P = { arms: {} };
    sit(rig, P, { seatZ: 460, lean: incl ? 28 : 6 });
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var sx = rig.side[S].sx;
      var c0 = [sx * 238, -168, incl ? 1262 : 1248], c1 = [sx * 188, -548, incl ? 1335 : 1262];
      P.arms[S] = ikArm(null, ext({ wrist: app(T.chest, lerp(c0, c1, u)), pole: mVec(T.chest.R, [sx, 0.35, -0.45]) },
        hand(S, mVec(T.chest.R, [0, -1, incl ? 0.14 : 0]), mVec(T.chest.R, [0, 0, -1]))));
    });
    return P;
  }

  function poseFly(u, rig) {
    var J = rig.J, P = { arms: {} };
    P.pelvisRot = rx(12); P.pelvisPos = add(J.midHip, [0, 24, -7]); P.neckRot = rx(-8);
    standLegs(rig, P, 30, 8);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, g = girdle(sx, 0.25 * (1 - u)), Sw = shoulderW(rig, T, S, g);
      var d = dirLerp([sx, 0.1, -0.1], [-sx * 0.27, -0.83, -0.5], u);
      P.arms[S] = ikArm(g, ext({ wrist: add(Sw, mul(d, reach(s) * 0.93)), pole: [sx * 0.45, 1, 0.4] }, hand(S, d, dirLerp([0, -1, 0], [-sx, -0.1, 0], u))));
    });
    return P;
  }
  function flyPulley(sx) { return [sx * 1020, 190, 1900]; }

  function poseRevFly(u, rig) {
    var P = { arms: {} };
    sit(rig, P, { seatZ: 470, lean: -3 });
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null);
      var d = dirLerp([-sx * 0.1, -1, -0.03], [sx, 0.27, -0.03], u);
      P.arms[S] = ikArm(null, { wrist: add(Sw, mul(d, reach(s) * 0.94)), pole: [sx * 0.25, 0.45, -1], handU: [0, 0, 1], handF: d });
    });
    return P;
  }

  function poseFace(u, rig) {
    var P = { arms: {} };
    P.pelvisRot = rx(-3);
    standLegs(rig, P, 25, 8);
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, g = girdle(sx, 0.3), Sw = shoulderW(rig, T, S, g);
      var w0 = add(Sw, mul(nrm([-sx * 0.2, -1, 0.24]), reach(s) * 0.95)), w1 = [Sw[0] + sx * 45, Sw[1] - 55, Sw[2] + 168];
      P.arms[S] = ikArm(g, { wrist: lerp(w0, w1, u), pole: dirLerp([sx * 0.8, 0.2, -0.6], [sx, 0.15, 0.2], u),
        handU: dirLerp([0, 0, 1], [0, 0.85, 0.5], u), handF: dirLerp([-sx * 0.1, -1, 0.1], [-sx * 0.35, -0.45, 0.82], u) });
    });
    return P;
  }
  var FACE_PULLEY = [0, -1500, 1640];

  var PULL_BAR = [0, -75, 2300];
  // Klimmzug (knees = false) oder Knieheben im Hang (knees = true)
  function poseHang(u, rig, knees) {
    var P = { legs: {}, arms: {} }, gx = knees ? 235 : 300, grip = [-gx, PULL_BAR[1], PULL_BAR[2]];
    if (knees) {
      P.pelvisRot = rx(-20 * u); P.spineRot = rx(12 * u); P.chestRot = rx(9 * u);
      hangFrom(rig, P, grip, girdle(-1, 1), 0.985);
    } else {
      hangFrom(rig, P, grip, girdle(-1, 1), 0.985);
      P.pelvisPos = add(P.pelvisPos, [0, 22 * u, 448 * u]);
      P.pelvisRot = rx(-5 * u); P.neckRot = rx(-10 * u);
    }
    var T = trunk(rig, P);
    SIDES.forEach(function (S) {
      var sx = rig.side[S].sx, g = girdle(sx, knees ? 1 : mix(1, 0.3, u));
      P.legs[S] = knees ? legFK(rig, T, S, mix(4, 100, u), mix(8, 106, u), 2, 0) : legFK(rig, T, S, 2, 34, 2, 12);
      P.arms[S] = ikArm(g, ext({ grip: [sx * gx, PULL_BAR[1], PULL_BAR[2]], pole: [sx, -0.2, -0.55] }, hand(S, [0, 0, 1], [0, -1, 0])));
    });
    return P;
  }

  function poseChestRow(u, rig) {
    var P = { arms: {} };
    P.pelvisRot = rx(45); P.pelvisPos = [0, 60, 752]; P.neckRot = rx(-22); P.headRot = rx(-12);
    P.legs = {};
    var T = trunk(rig, P), up = mVec(T.chest.R, [0, 0, 1]);
    SIDES.forEach(function (S) {
      var s = rig.side[S], sx = s.sx, Sw = shoulderW(rig, T, S, null);
      P.legs[S] = plant(rig, S, s.ankle[0] + sx * 25, 345, 6, 0, [sx * 0.1, -1, 0]);
      var w0 = add(Sw, mul(nrm([sx * 0.06, -0.12, -1]), reach(s) * 0.965)), w1 = add(Sw, [sx * 48, 78, -168]);
      P.arms[S] = ikArm(null, { wrist: lerp(w0, w1, u), pole: [sx * 0.4, 0.75, 0.7], handU: up, handF: dirLerp([0, -0.1, -1], [0, -0.55, -0.85], u) });
    });
    return P;
  }
  function rowPivot(sx) { return [sx * 105, -905, G + 120]; }

  function poseTri(u, rig) {
    var J = rig.J, P = { arms: {} };
    P.pelvisRot = rx(18); P.pelvisPos = add(J.midHip, [0, 36, -10]); P.neckRot = rx(-10);
    standLegs(rig, P, 25, 8);
    trunk(rig, P);
    SIDES.forEach(function (S) {
      var sx = rig.side[S].sx;
      P.arms[S] = fkArm(girdle(sx, 0.9), { upper: mMul(ry(sx * 5), rx(-160)), elbow: mix(128, 14, u) * DEG, twist: sx * 88 * DEG });
    });
    return P;
  }
  var TRI_PULLEY = [0, 840, 930];

  // ---------------------------------------------------------------- Übungen
  function ropes(out, knot, pulley) { return [segT(out.gripR, knot), segT(out.gripL, knot), segT(knot, pulley)]; }
  function ropeProps(B) { B.seg(10, 'plate', 'p1'); B.seg(10, 'plate', 'p2'); B.seg(4, 'steel', 'p3'); }
  function latSeat(B, rig) {
    var y = rig.J.midHip[1];
    seat(B, y, 470);
    B.tube([-235, y - 265, 678], [235, y - 265, 678], 46, 'pad', 'world', 18);
    post(B, 0, y - 400, 640, 30);
  }

  var EX = [
    { id: 'bench', unit: 0, pose: poseBench, yaw: -0.8, pitch: 0.3, cam: { cy: 250, cz: 520, zoom: 0.82 }, shadow: [0, 250, 380],
      props: function (B) {
        backPad(B, 735, 1690, 150);
        [-70, 760].forEach(function (y) { B.box([0, y, (BENCH_Z - 62 + G) / 2], [28, 28, (BENCH_Z - 62 - G) / 2], null, 'steel', 'world'); B.box([0, y, G + 11], [210, 28, 11], null, 'steel', 'world'); });
        barbell(B, 'p1', 730, 205);
      },
      dyn: function (out) { return [barT(out)]; } },
    { id: 'latpull', unit: 0, pose: function (u, rig) { return poseLat(u, rig, false); }, yaw: 2.55, cam: { cz: 900, zoom: 0.96 },
      props: function (B, rig) { latSeat(B, rig); B.tube([-640, 0, 0], [640, 0, 0], 14, 'steel', 'p1', 16); B.seg(4, 'steel', 'p2'); },
      dyn: function (out) { var T = barT(out); return [T, segT(T.t, PULLEY_TOP)]; } },
    { id: 'incline', unit: 0, pose: poseIncline, yaw: -0.8, pitch: 0.2, cam: { cy: 230, cz: 640, zoom: 0.85 }, shadow: [0, 230, 360],
      props: function (B, rig) {
        backPad(B, 800, 1660, 140); dumbbells(B, rig);
        B.box([0, -25, 388], [150, 150, 26], null, 'pad', 'world');
        B.box([0, -60, (362 + G) / 2], [28, 28, (362 - G) / 2], null, 'steel', 'world');
        B.box([0, 690, (600 + G) / 2], [28, 28, (600 - G) / 2], null, 'steel', 'world');
        B.box([0, 320, G + 11], [30, 470, 11], null, 'steel', 'world');
      } },
    { id: 'row', unit: 0, pose: poseRow, yaw: -2.0, cam: { cy: -560, cz: 560, zoom: 0.78 }, shadow: [0, -350, 420],
      props: function (B, rig) {
        B.box([0, -30, 352], [170, 200, 28], null, 'pad', 'world');
        B.box([0, -30, (324 + G) / 2], [60, 150, (324 - G) / 2], null, 'steel', 'world');
        SIDES.forEach(function (S) {
          var s = rig.side[S], Tf = piv(mMul(rx(-80), rz(s.sx * 8)), s.ankle, [s.sx * 105, -705, 285]);
          B.box(app(Tf, [s.ankle[0], -105, G - 13]), [62, 135, 12], Tf.R, 'steel', 'world');
        });
        post(B, 0, ROW_PULLEY[1] - 40, 760);
        handles(B, rig, 62); B.seg(4, 'steel', 'p1');
      },
      dyn: function (out) { return [segT(mid(out), ROW_PULLEY)]; } },
    { id: 'lateral', unit: 0, pose: function (u, rig) { return poseLateral(u, rig, false); }, yaw: -0.95, cam: { cz: 820, zoom: 0.84 },
      props: function (B, rig) { dumbbells(B, rig); } },
    { id: 'curl', unit: 0, pose: poseCurl, cam: { cz: 812, zoom: 1.05 }, props: function (B, rig) { dumbbells(B, rig); } },
    { id: 'crunch', unit: 0, pose: poseCrunch, yaw: -1.25, cam: { cy: -20, cz: 620, zoom: 0.92 }, shadow: [0, 150, 330],
      props: function (B) { mat(B, 250, 330); ropeProps(B); },
      dyn: function (out) { return ropes(out, add(mid(out), [0, -60, 190]), CRUNCH_PULLEY); } },

    { id: 'squat', unit: 1, pose: poseSquat, cam: { cz: 812, zoom: 1.0 }, shadow: [0, -50, 300],
      props: function (B) { barbell(B, 'chest', BAR.half, 205, BAR.c); } },
    { id: 'hack', unit: 1, alt: true, pose: poseHack, yaw: -1.15, cam: { cy: 180, cz: 760, zoom: 0.84 }, shadow: [0, 150, 400],
      props: function (B, rig) {
        backPad(B, 800, 1650, 150);
        SIDES.forEach(function (S) { var s = rig.side[S]; B.box([s.sx * 150, -40, 1412], [62, 75, 24], null, 'pad', 'pelvis'); });
        handles(B, rig, 60);
        B.box(add(add(HACK.rot([0, -110, G]), mul(HACK.e, 210)), mul(HACK.d, -14)), [330, 240, 14], HACK.R, 'steel', 'world');
        SIDES.forEach(function (S) { var sx = rig.side[S].sx; B.tube(HACK.rot([sx * 235, 120, 150]), HACK.rot([sx * 235, 120, 1950]), 22, 'steel', 'world', 14); });
      } },
    { id: 'rdl', unit: 1, pose: poseRdl, yaw: -2.1, cam: { cy: -150, cz: 760, zoom: 0.92 }, shadow: [0, -40, 320],
      props: function (B) { barbell(B, 'p1', 730, 205); }, dyn: function (out) { return [barT(out)]; } },
    { id: 'legpress', unit: 1, pose: poseLegPress, yaw: -1.2, cam: { cy: -60, cz: 520, zoom: 0.86 }, shadow: [0, 0, 450],
      props: function (B, rig) {
        backPad(B, 800, 1660, 150);
        B.box([0, -55, 722], [165, 115, 26], null, 'pad', 'pelvis');
        handles(B, rig, 60);
        B.box([0, -50, -88], [310, 205, 14], null, 'steel', 'p1');
        var n = [0, -0.7071, -0.7071];
        SIDES.forEach(function (S) {
          var base = add([rig.side[S].sx * 345, 220, LP_Z], mul(n, 255));
          B.tube(add(base, mul(PRESS45, 235)), add(base, mul(PRESS45, 1180)), 24, 'steel', 'world', 14);
          post(B, rig.side[S].sx * 345, base[1] - 0.7071 * 1150, base[2] + 0.7071 * 1150, 26);
        });
        B.box([0, 330, (G + 150) / 2], [150, 260, (150 - G) / 2], null, 'steel', 'world');
      },
      dyn: function (out) { return [{ R: rx(-135), t: lerp(out.ankleR, out.ankleL, 0.5) }]; } },
    { id: 'legcurl', unit: 1, pose: poseLegCurl, yaw: -1.25, cam: { cy: -230, cz: 660, zoom: 0.95 }, shadow: [0, -150, 330],
      props: function (B, rig) {
        var s = rig.side.R;
        backPad(B, 800, 1500, 145); handles(B, rig, 60);
        B.box([0, -150, 558], [180, 195, 28], null, 'pad', 'world');
        B.box([0, -90, (530 + G) / 2], [70, 150, (530 - G) / 2], null, 'steel', 'world');
        B.tube([-190, s.ankle[1] + 64, s.ankle[2] + 58], [190, s.ankle[1] + 64, s.ankle[2] + 58], 42, 'pad', 'shinR', 18);
        B.tube([-205, -335, 752], [205, -335, 752], 38, 'pad', 'world', 18);
      } },
    { id: 'calf', unit: 1, pose: poseCalf, yaw: 2.35, cam: { cz: 800, zoom: 0.98 },
      props: function (B) { B.box([0, -253, G + STEP / 2], [270, 105, STEP / 2], null, 'steel', 'world'); } },
    { id: 'wheel', unit: 1, pose: poseWheel, yaw: -1.0, pitch: 0.02, cam: { cy: -330, cz: 330, zoom: 0.8 }, shadow: [0, -250, 520],
      props: function (B) {
        mat(B, 420, 320);
        B.lathe([0, 0, 0], X, [[-22, 0], [-22, 80], [-15, 93], [15, 93], [22, 80], [22, 0]], 36, 'plate', 'p1');
        B.tube([-190, 0, 0], [190, 0, 0], 13.5, 'steel', 'p1', 14);
      },
      dyn: function (out) { return [{ R: I3, t: mid(out) }]; } },

    { id: 'inclmach', unit: 2, pose: function (u, rig) { return poseMachinePress(u, rig, true); }, yaw: -0.95, cam: { cy: -180, cz: 780, zoom: 0.9 },
      props: function (B, rig) { seat(B, rig.J.midHip[1], 460); backPad(B, 800, 1560, 145); handles(B, rig, 70); B.seg(13, 'steel', 'p1'); B.seg(13, 'steel', 'p2'); },
      dyn: function (out) { var T = LAST.T; return [segT(out.gripR, app(T.chest, [-300, -40, 1840])), segT(out.gripL, app(T.chest, [300, -40, 1840]))]; } },
    { id: 'fly', unit: 2, alt: true, pose: poseFly, yaw: -0.3, cam: { cy: -100, cz: 950, zoom: 0.66 }, shadow: [0, -60, 300],
      props: function (B, rig) { handles(B, rig, 55); B.seg(4, 'steel', 'p1'); B.seg(4, 'steel', 'p2'); post(B, -1060, 190, 1960); post(B, 1060, 190, 1960); },
      dyn: function (out) { return [segT(out.gripR, flyPulley(-1)), segT(out.gripL, flyPulley(1))]; } },
    { id: 'lat1', unit: 2, pose: poseLat1, yaw: 2.65, cam: { cz: 900, zoom: 0.96 },
      props: function (B, rig) { latSeat(B, rig); handles(B, rig, 55, ['R']); B.seg(4, 'steel', 'p1'); },
      dyn: function (out) { return [segT(out.gripR, [-230, -230, 2400])]; } },
    { id: 'revfly', unit: 2, pose: poseRevFly, yaw: 2.55, cam: { cz: 880, zoom: 0.95 },
      props: function (B, rig) {
        var y = rig.J.midHip[1];
        seat(B, y, 470); handles(B, rig, 70);
        B.box([0, -258, 960], [105, 28, 155], null, 'pad', 'world'); post(B, 0, -330, 1000, 32);
      } },
    { id: 'face', unit: 2, alt: true, pose: poseFace, yaw: -2.15, cam: { cy: -560, cz: 950, zoom: 0.72 }, shadow: [0, -60, 300],
      props: function (B) { ropeProps(B); post(B, 0, FACE_PULLEY[1] - 45, 1950); },
      dyn: function (out) { var m = mid(out); return ropes(out, [0, m[1] - 150, m[2] - 12], FACE_PULLEY); } },
    { id: 'latcable', unit: 2, pose: function (u, rig) { return poseLateral(u, rig, true); }, yaw: -0.9, cam: { cz: 820, zoom: 0.86 },
      props: function (B, rig) { handles(B, rig, 55, ['R']); B.seg(4, 'steel', 'p1'); B.box([LAT_PULLEY[0] + 40, LAT_PULLEY[1], G + 60], [60, 60, 60], null, 'steel', 'world'); },
      dyn: function (out) { return [segT(out.gripR, LAT_PULLEY)]; } },
    { id: 'hammer', unit: 2, pose: poseHammer, cam: { cz: 812, zoom: 1.05 }, props: function (B, rig) { dumbbells(B, rig); } },

    { id: 'pullup', unit: 3, pose: function (u, rig) { return poseHang(u, rig, false); }, yaw: 2.6, cam: { cz: 1250, zoom: 0.64 }, shadow: [0, -60, 260],
      props: pullBar },
    { id: 'latclose', unit: 3, alt: true, pose: function (u, rig) { return poseLat(u, rig, true); }, yaw: 2.5, cam: { cz: 900, zoom: 0.96 },
      props: function (B, rig) { latSeat(B, rig); handles(B, rig, 60); B.seg(4, 'steel', 'p1'); },
      dyn: function (out) { return [segT(mid(out), PULLEY_TOP)]; } },
    { id: 'chestpress', unit: 3, pose: function (u, rig) { return poseMachinePress(u, rig, false); }, yaw: -0.95, cam: { cy: -200, cz: 760, zoom: 0.92 },
      props: function (B, rig) { seat(B, rig.J.midHip[1], 460); backPad(B, 800, 1560, 145); handles(B, rig, 70); B.seg(13, 'steel', 'p1'); B.seg(13, 'steel', 'p2'); },
      dyn: function (out) { var T = LAST.T; return [segT(out.gripR, app(T.chest, [-300, -60, 1820])), segT(out.gripL, app(T.chest, [300, -60, 1820]))]; } },
    { id: 'chestrow', unit: 3, pose: poseChestRow, yaw: -1.95, cam: { cy: -200, cz: 700, zoom: 0.9 }, shadow: [0, 100, 380],
      props: function (B, rig) {
        B.box([0, -252, 1120], [120, 30, 270], null, 'pad', 'chest');
        B.box([0, -330, 880], [30, 30, 420], null, 'steel', 'chest');
        handles(B, rig, 60); B.seg(13, 'steel', 'p1'); B.seg(13, 'steel', 'p2');
      },
      dyn: function (out) { return [segT(out.gripR, rowPivot(-1)), segT(out.gripL, rowPivot(1))]; } },
    { id: 'press', unit: 3, pose: posePressSeat, yaw: -0.6, cam: { cz: 850, zoom: 0.92 },
      props: function (B, rig) { seat(B, rig.J.midHip[1], 460, 170); backPad(B, 800, 1420, 140); dumbbells(B, rig); } },
    { id: 'triceps', unit: 3, pose: poseTri, yaw: -1.25, cam: { cy: 120, cz: 1000, zoom: 0.78 }, shadow: [0, -40, 300],
      props: function (B) { ropeProps(B); post(B, 0, TRI_PULLEY[1] + 45, 1300); },
      dyn: function (out) { var m = mid(out); return ropes(out, add(m, mul(nrm(sub(TRI_PULLEY, m)), 150)), TRI_PULLEY); } },
    { id: 'cablecurl', unit: 3, pose: poseCurl, yaw: -0.7, cam: { cy: -200, cz: 812, zoom: 1.0 },
      props: function (B) { B.tube([-330, 0, 0], [330, 0, 0], 13, 'steel', 'p1', 14); B.seg(4, 'steel', 'p2'); B.box([0, -600, G + 45], [70, 70, 45], null, 'steel', 'world'); },
      dyn: function (out) { var T = barT(out); return [T, segT(T.t, [0, -600, G + 95])]; } },
    { id: 'kneeraise', unit: 3, pose: function (u, rig) { return poseHang(u, rig, true); }, yaw: -1.0, cam: { cz: 1250, zoom: 0.64 }, shadow: [0, -60, 260],
      props: pullBar }
  ];
  function pullBar(B) {
    B.tube([-600, PULL_BAR[1], PULL_BAR[2]], [600, PULL_BAR[1], PULL_BAR[2]], 16, 'steel', 'world', 16);
    [-1, 1].forEach(function (sg) { B.tube([sg * 590, PULL_BAR[1], PULL_BAR[2]], [sg * 590, PULL_BAR[1] + 260, PULL_BAR[2] + 150], 16, 'steel', 'world', 14); });
  }

  F.UNITS = ['Oberkörper A', 'Unterkörper + Bauch', 'Oberkörper C', 'Oberkörper B'];
  F.EXERCISES = EX;
})();
