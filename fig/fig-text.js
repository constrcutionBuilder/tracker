/* Texte zu den Übungen: Name wie im Trainingsplan, Muskeln (Schlüssel = Namen der Anatomie-Teile) und Kurzanleitung. */
(function () {
  'use strict';
  var F = window.Fig3D;
  var PEC = ['pectoralis major'], QUAD = ['rectus femoris', 'vastus'], HAM = ['biceps femoris', 'semitendinosus', 'semimembranosus'], ERECT = ['iliocostalis', 'longissimus', 'spinalis'];
  var T = {
    bench: { name: 'Bankdrücken (Langhantel)', prim: PEC, sec: ['clavicular part of deltoid', 'triceps brachii'], primText: 'Großer Brustmuskel', secText: 'Vorderer Deltamuskel, Trizeps' },
    latpull: { name: 'Latzug (Obergriff)', prim: ['latissimus dorsi'], sec: ['teres major', 'biceps brachii', 'brachialis', 'rhomboid', 'ascending part of trapezius'], primText: 'Breiter Rückenmuskel (Latissimus)', secText: 'Großer Rundmuskel, Bizeps, Rautenmuskeln, unterer Trapezmuskel' },
    incline: { name: 'Schrägbankdrücken KH (30°)', prim: ['clavicular part of pectoralis major', 'sternocostal part of pectoralis major'], sec: ['clavicular part of deltoid', 'triceps brachii'], primText: 'Großer Brustmuskel, vor allem der obere Teil', secText: 'Vorderer Deltamuskel, Trizeps' },
    row: { name: 'Rudern am Kabel, sitzend', prim: ['latissimus dorsi', 'rhomboid', 'transverse part of trapezius'], sec: ['spinal part of deltoid', 'biceps brachii', 'brachialis', 'teres major'].concat(ERECT), primText: 'Breiter Rückenmuskel, Rautenmuskeln, mittlerer Trapezmuskel', secText: 'Hinterer Deltamuskel, Bizeps, Rückenstrecker' },
    lateral: { name: 'Seitheben KH', prim: ['acromial part of deltoid'], sec: ['clavicular part of deltoid', 'supraspinatus', 'descending part of trapezius'], primText: 'Seitlicher Deltamuskel', secText: 'Vorderer Deltamuskel, Obergrätenmuskel, oberer Trapezmuskel' },
    curl: { name: 'Bizeps-Curl KH', prim: ['biceps brachii'], sec: ['brachialis', 'brachioradialis'], primText: 'Bizeps', secText: 'Armbeuger (Brachialis), Oberarmspeichenmuskel' },
    crunch: { name: 'Cable Crunch', prim: ['rectus abdominis'], sec: ['external oblique', 'internal oblique'], primText: 'Gerader Bauchmuskel', secText: 'Schräge Bauchmuskeln' },
    squat: { name: 'Kniebeuge (Langhantel)', prim: QUAD.concat(['gluteus maximus']), sec: HAM.concat(ERECT, ['adductor magnus']), primText: 'Quadrizeps, großer Gesäßmuskel', secText: 'Beinbeuger, Rückenstrecker, großer Adduktor' },
    hack: { name: 'Hackenschmidt', prim: QUAD, sec: ['gluteus maximus', 'adductor magnus'], primText: 'Quadrizeps', secText: 'Großer Gesäßmuskel, großer Adduktor' },
    rdl: { name: 'Rumänisches Kreuzheben', prim: HAM.concat(['gluteus maximus']), sec: ERECT.concat(['adductor magnus']), primText: 'Beinbeuger, großer Gesäßmuskel', secText: 'Rückenstrecker, großer Adduktor' },
    legpress: { name: 'Beinpresse', prim: QUAD.concat(['gluteus maximus']), sec: HAM.concat(['adductor magnus']), primText: 'Quadrizeps, großer Gesäßmuskel', secText: 'Beinbeuger, großer Adduktor' },
    legcurl: { name: 'Beinbeuger sitzend', prim: HAM, sec: ['gastrocnemius', 'gracilis', 'sartorius'], primText: 'Beinbeuger (Oberschenkelrückseite)', secText: 'Zwillingswadenmuskel, Schlankmuskel, Schneidermuskel' },
    calf: { name: 'Wadenheben', prim: ['gastrocnemius', 'soleus'], sec: ['fibularis longus', 'tibialis posterior'], primText: 'Zwillingswadenmuskel, Schollenmuskel', secText: 'Langer Wadenbeinmuskel' },
    wheel: { name: 'Ab-Wheel', prim: ['rectus abdominis'], sec: ['external oblique', 'internal oblique', 'latissimus dorsi', 'long head of triceps brachii'], primText: 'Gerader Bauchmuskel', secText: 'Schräge Bauchmuskeln, breiter Rückenmuskel, Trizeps (langer Kopf)' },
    inclmach: { name: 'Schrägbank-Brustpresse (Maschine)', prim: ['clavicular part of pectoralis major', 'sternocostal part of pectoralis major'], sec: ['clavicular part of deltoid', 'triceps brachii'], primText: 'Großer Brustmuskel, vor allem der obere Teil', secText: 'Vorderer Deltamuskel, Trizeps' },
    fly: { name: 'Kabel-Flys', prim: PEC, sec: ['clavicular part of deltoid', 'serratus anterior'], primText: 'Großer Brustmuskel', secText: 'Vorderer Deltamuskel, vorderer Sägemuskel' },
    lat1: { name: 'Latzug einarmig am Kabel', prim: ['latissimus dorsi'], sec: ['teres major', 'biceps brachii', 'brachialis', 'rhomboid', 'ascending part of trapezius'], primText: 'Breiter Rückenmuskel (Latissimus)', secText: 'Großer Rundmuskel, Bizeps, Rautenmuskeln, unterer Trapezmuskel' },
    revfly: { name: 'Reverse Flys', prim: ['spinal part of deltoid'], sec: ['rhomboid', 'transverse part of trapezius', 'infraspinatus', 'teres minor'], primText: 'Hinterer Deltamuskel', secText: 'Rautenmuskeln, mittlerer Trapezmuskel, Außenrotatoren der Schulter' },
    face: { name: 'Face Pulls', prim: ['spinal part of deltoid', 'transverse part of trapezius', 'rhomboid'], sec: ['infraspinatus', 'teres minor', 'ascending part of trapezius', 'biceps brachii'], primText: 'Hinterer Deltamuskel, mittlerer Trapezmuskel, Rautenmuskeln', secText: 'Außenrotatoren der Schulter, unterer Trapezmuskel, Bizeps' },
    latcable: { name: 'Seitheben Kabel', prim: ['acromial part of deltoid'], sec: ['clavicular part of deltoid', 'supraspinatus', 'descending part of trapezius'], primText: 'Seitlicher Deltamuskel', secText: 'Vorderer Deltamuskel, Obergrätenmuskel, oberer Trapezmuskel' },
    hammer: { name: 'Hammer-Curls', prim: ['brachioradialis', 'brachialis'], sec: ['biceps brachii', 'extensor carpi radialis'], primText: 'Oberarmspeichenmuskel, Armbeuger (Brachialis)', secText: 'Bizeps, Handstrecker' },
    pullup: { name: 'Klimmzüge (ggf. assistiert)', prim: ['latissimus dorsi'], sec: ['teres major', 'biceps brachii', 'brachialis', 'rhomboid', 'ascending part of trapezius'], primText: 'Breiter Rückenmuskel (Latissimus)', secText: 'Großer Rundmuskel, Bizeps, Rautenmuskeln, unterer Trapezmuskel' },
    latclose: { name: 'Latzug eng/neutral', prim: ['latissimus dorsi'], sec: ['teres major', 'biceps brachii', 'brachialis', 'brachioradialis', 'rhomboid'], primText: 'Breiter Rückenmuskel (Latissimus)', secText: 'Großer Rundmuskel, Bizeps, Armbeuger, Rautenmuskeln' },
    chestpress: { name: 'Brustpresse (Maschine)', prim: PEC, sec: ['clavicular part of deltoid', 'triceps brachii'], primText: 'Großer Brustmuskel', secText: 'Vorderer Deltamuskel, Trizeps' },
    chestrow: { name: 'Rudern brustgestützt (Maschine/T-Bar)', prim: ['latissimus dorsi', 'rhomboid', 'transverse part of trapezius'], sec: ['spinal part of deltoid', 'biceps brachii', 'brachialis', 'teres major'], primText: 'Breiter Rückenmuskel, Rautenmuskeln, mittlerer Trapezmuskel', secText: 'Hinterer Deltamuskel, Bizeps, großer Rundmuskel' },
    press: { name: 'Schulterdrücken KH, sitzend', prim: ['deltoid'], sec: ['triceps brachii', 'trapezius'], primText: 'Deltamuskel (Schulter)', secText: 'Trizeps, Trapezmuskel' },
    triceps: { name: 'Trizeps über Kopf am Seil', prim: ['triceps brachii'], sec: ['anconeus'], primText: 'Trizeps, vor allem der lange Kopf', secText: 'Ellbogenhöckermuskel (Anconeus)' },
    cablecurl: { name: 'Bizeps-Curl am Kabel', prim: ['biceps brachii'], sec: ['brachialis', 'brachioradialis'], primText: 'Bizeps', secText: 'Armbeuger (Brachialis), Oberarmspeichenmuskel' },
    kneeraise: { name: 'Hanging Knee Raises', prim: ['rectus abdominis', 'iliacus', 'psoas major'], sec: ['rectus femoris', 'external oblique', 'internal oblique', 'tensor fasciae latae'], primText: 'Gerader Bauchmuskel, Hüftbeuger', secText: 'Gerader Oberschenkelmuskel, schräge Bauchmuskeln' }
  };
  F.EXERCISES.forEach(function (e) {
    var t = T[e.id];
    if (!t) throw new Error('Text fehlt: ' + e.id);
    for (var k in t) e[k] = t[k];
    e.guide = (F.GUIDES && F.GUIDES[e.id]) || null;
  });
})();
