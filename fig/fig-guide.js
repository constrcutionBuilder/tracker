/* Kurzanleitungen: Vorbereitung, worauf es ankommt, was zu vermeiden ist. Kurze Stichpunkte je Übung. */
(function () {
  'use strict';
  function g(prep, focus, avoid) { return { prep: prep, focus: focus, avoid: avoid }; }
  window.Fig3D.GUIDES = {
    bench: g(
      ['Augen unter der Stange, Füße fest auf dem Boden', 'Schulterblätter nach hinten unten ziehen', 'Stange etwas weiter als schulterbreit greifen'],
      ['Stange kontrolliert zur unteren Brust senken', 'Ellbogen etwa 45–60° vom Körper', 'Handgelenke gerade über den Ellbogen', 'Gesäß und Schultern bleiben auf der Bank'],
      ['Stange von der Brust abfedern lassen', 'Gesäß von der Bank heben', 'Ellbogen ganz nach außen auf Schulterhöhe', 'Ohne Sicherung oder Helfer ans Limit gehen']),
    latpull: g(
      ['Oberschenkel fest unter das Polster klemmen', 'Stange etwas weiter als schulterbreit greifen', 'Brust raus, Oberkörper leicht nach hinten'],
      ['Erst die Schulterblätter nach unten ziehen', 'Stange zur oberen Brust führen', 'Ellbogen ziehen nach unten und hinten', 'Langsam zurück, Arme fast strecken'],
      ['Mit Schwung nach hinten lehnen', 'Stange in den Nacken ziehen', 'Schultern zu den Ohren hochziehen']),
    incline: g(
      ['Bank auf etwa 30° stellen, Füße fest am Boden', 'Hanteln über die Oberschenkel in Position bringen', 'Schulterblätter nach hinten unten ziehen'],
      ['Hanteln senkrecht über die Schultern drücken', 'Unten liegen die Hanteln neben der oberen Brust', 'Ellbogen leicht unterhalb der Schulterlinie', 'Langsam ablassen, oben nicht einrasten'],
      ['Hanteln oben zusammenschlagen', 'Ins Hohlkreuz drücken, Gesäß abheben', 'Tiefer absenken, als die Schulter mitmacht']),
    row: g(
      ['Füße gegen die Platte, Knie leicht gebeugt', 'Griff fassen, Rücken gerade aufrichten', 'Arme lang, Schultern unten'],
      ['Griff zum Bauchnabel ziehen', 'Ellbogen eng am Körper nach hinten', 'Am Ende Schulterblätter zusammenziehen', 'Langsam nach vorn, Rücken bleibt gerade'],
      ['Mit dem Oberkörper vor- und zurückschaukeln', 'Rücken rund machen', 'Schultern zu den Ohren hochziehen']),
    lateral: g(
      ['Aufrecht stehen, Hanteln neben den Oberschenkeln', 'Ellbogen leicht gebeugt', 'Bauch anspannen, Schultern unten'],
      ['Arme seitlich bis auf Schulterhöhe heben', 'Ellbogen führen, Hände nicht höher als die Ellbogen', 'Oben kurz halten, langsam senken'],
      ['Schwung aus dem Oberkörper holen', 'Schultern zu den Ohren hochziehen', 'Über Schulterhöhe hinaus heben']),
    curl: g(
      ['Aufrecht stehen, Füße hüftbreit, Knie leicht gebeugt', 'Hanteln an den Oberschenkeln, Handflächen nach vorn', 'Schultern nach hinten unten, Bauch anspannen'],
      ['Ellbogen bleiben dicht am Körper', 'Nur die Unterarme bewegen sich', 'Oben kurz anspannen, langsam ablassen', 'Handgelenke gerade halten'],
      ['Schwung aus Rücken oder Hüfte holen', 'Ellbogen nach vorn wandern lassen', 'Hanteln nach unten fallen lassen']),
    crunch: g(
      ['Vor dem Kabelzug knien, Seil neben dem Kopf halten', 'Hüfte über den Knien, Blick zum Boden', 'Hände bleiben am Kopf'],
      ['Wirbelsäule einrollen, Brust Richtung Becken', 'Die Bewegung kommt aus dem Bauch', 'Unten ausatmen, langsam aufrichten', 'Die Hüfte bleibt ruhig'],
      ['Mit den Armen am Seil ziehen', 'Hüfte nach hinten setzen statt einzurollen', 'Am Nacken reißen']),
    squat: g(
      ['Stange auf den oberen Rücken legen, nicht auf den Nacken', 'Füße etwa schulterbreit, Zehen leicht nach außen', 'Tief einatmen und den Bauch fest anspannen'],
      ['Hüfte nach hinten und unten, als würdest du dich setzen', 'Knie zeigen in Richtung der Zehen', 'Rücken gerade, Brust raus, Blick nach vorn', 'Die ganze Fußsohle bleibt am Boden'],
      ['Knie nach innen fallen lassen', 'Den Rücken rund machen', 'Fersen vom Boden abheben', 'Unten mit Schwung abfedern']),
    hack: g(
      ['Rücken und Schultern fest an die Polster', 'Füße schulterbreit, etwas vorn auf der Platte', 'Sicherung lösen, Bauch anspannen'],
      ['Langsam beugen, bis die Oberschenkel waagerecht sind', 'Knie zeigen in Richtung der Zehen', 'Über die ganze Fußsohle nach oben drücken', 'Der Rücken bleibt am Polster'],
      ['Knie nach innen fallen lassen', 'Knie oben hart durchdrücken', 'Fersen von der Platte heben']),
    rdl: g(
      ['Hüftbreit stehen, Stange im Obergriff vor den Oberschenkeln', 'Knie leicht gebeugt, Brust raus', 'Bauch und Rücken fest anspannen'],
      ['Hüfte weit nach hinten schieben', 'Stange dicht an den Beinen entlangführen', 'Rücken bleibt gerade, Blick schräg nach unten', 'Aus der Hüfte aufrichten, Gesäß anspannen'],
      ['Den Rücken rund machen', 'Knie immer weiter beugen wie bei der Kniebeuge', 'Stange weit vom Körper weghalten']),
    legpress: g(
      ['Rücken und Gesäß fest ins Polster', 'Füße schulterbreit mittig auf die Platte', 'Sicherung lösen, Griffe festhalten'],
      ['Langsam beugen, bis die Knie etwa 90° erreichen', 'Knie zeigen in Richtung der Zehen', 'Über die ganze Fußsohle drücken', 'Der untere Rücken bleibt am Polster'],
      ['Knie oben hart durchstrecken', 'Gesäß vom Polster abrollen lassen', 'Knie nach innen fallen lassen']),
    legcurl: g(
      ['Knie auf Höhe der Drehachse der Maschine', 'Polster liegt knapp über der Ferse', 'Oberschenkelpolster fest schließen'],
      ['Fersen kontrolliert Richtung Gesäß ziehen', 'Unten kurz halten', 'Langsam zurück, Beine fast strecken', 'Der Oberkörper bleibt an der Lehne'],
      ['Gewicht zurückschnellen lassen', 'Gesäß vom Sitz heben', 'Mit Schwung arbeiten']),
    calf: g(
      ['Fußballen auf die Stufe, Fersen frei', 'Aufrecht stehen, Knie fast gestreckt', 'Bei Bedarf leicht festhalten'],
      ['So hoch wie möglich auf die Zehen drücken', 'Oben kurz halten', 'Fersen langsam unter die Stufe absenken', 'Volle Bewegung vor mehr Gewicht'],
      ['Wippen und federn', 'Knie mitbeugen', 'Nur halbe Bewegungen machen']),
    wheel: g(
      ['Auf einer Matte knien, Rad unter den Schultern', 'Bauch und Gesäß anspannen', 'Rücken leicht rund, Becken eingerollt'],
      ['Langsam nach vorn rollen, Arme bleiben lang', 'Nur so weit, wie der Rücken stabil bleibt', 'Mit dem Bauch zurückziehen', 'Hüfte und Schultern bewegen sich gemeinsam'],
      ['Ins Hohlkreuz durchhängen', 'Zu weit hinausrollen', 'Mit der Hüfte zuerst zurückziehen']),
    inclmach: g(
      ['Sitzhöhe: Griffe auf Höhe der oberen Brust', 'Rücken und Kopf an die Lehne', 'Schulterblätter nach hinten unten ziehen'],
      ['Griffe schräg nach oben drücken', 'Arme fast strecken, nicht einrasten', 'Langsam zurück, bis die Brust gedehnt ist', 'Handgelenke bleiben gerade'],
      ['Schultern nach vorn rollen', 'Rücken von der Lehne lösen', 'Gewicht unten aufsetzen lassen']),
    fly: g(
      ['Rollen oben einstellen, mittig einen Schritt nach vorn', 'Oberkörper leicht vorneigen, Bauch fest', 'Ellbogen leicht gebeugt'],
      ['Hände im weiten Bogen vor der Brust zusammenführen', 'Der Ellbogenwinkel bleibt gleich', 'Brust zusammendrücken, kurz halten', 'Langsam öffnen, bis die Brust gedehnt ist'],
      ['Arme beugen und drücken statt führen', 'Zu weit nach hinten öffnen', 'Schultern nach vorn fallen lassen']),
    lat1: g(
      ['Sitzen oder knien, Griff mit einem Arm fassen', 'Die freie Hand stützt auf dem Oberschenkel', 'Arm lang, die Schulter darf nach oben gedehnt sein'],
      ['Zuerst die Schulter nach unten ziehen', 'Ellbogen seitlich Richtung Hüfte führen', 'Der Oberkörper bleibt aufrecht', 'Langsam zurück in die Dehnung'],
      ['Oberkörper zur Seite kippen', 'Nur aus dem Bizeps ziehen', 'Mit Schwung arbeiten']),
    revfly: g(
      ['Brust ans Polster, Griffe auf Schulterhöhe', 'Arme fast gestreckt nach vorn', 'Schultern unten, Bauch fest'],
      ['Arme im Bogen nach außen und hinten führen', 'Bis die Arme etwa auf Schulterlinie sind', 'Ellbogen bleiben leicht gebeugt', 'Langsam zurück'],
      ['Schultern zu den Ohren hochziehen', 'Mit Schwung nach hinten reißen', 'Zu viel Gewicht nehmen']),
    face: g(
      ['Rolle auf Kopfhöhe, Seil mit beiden Händen fassen', 'Einen Schritt zurück, stabil stehen', 'Arme lang, Schultern unten'],
      ['Seil zur Stirn ziehen, Hände auseinander', 'Ellbogen hoch und nach außen', 'Am Ende Schulterblätter zusammenziehen', 'Langsam zurück'],
      ['Nach hinten lehnen und reißen', 'Ellbogen nach unten fallen lassen', 'Ins Hohlkreuz gehen']),
    latcable: g(
      ['Seitlich zum Kabelzug stehen, Rolle ganz unten', 'Griff mit der äußeren Hand, Seil läuft vor dem Körper', 'Aufrecht stehen, Bauch fest'],
      ['Arm seitlich bis auf Schulterhöhe heben', 'Ellbogen leicht gebeugt, er führt die Bewegung', 'Langsam senken, Spannung halten'],
      ['Oberkörper zur Seite neigen', 'Schulter hochziehen', 'Über Schulterhöhe hinaus heben']),
    hammer: g(
      ['Aufrecht stehen, Hanteln neben den Oberschenkeln', 'Handflächen zeigen zueinander', 'Schultern unten, Bauch anspannen'],
      ['Daumen zeigen die ganze Zeit nach oben', 'Ellbogen bleiben dicht am Körper', 'Nur die Unterarme bewegen sich', 'Langsam ablassen'],
      ['Schwung aus Rücken oder Hüfte holen', 'Ellbogen nach vorn wandern lassen', 'Handgelenke eindrehen']),
    pullup: g(
      ['Stange etwas weiter als schulterbreit im Obergriff', 'Arme lang, Schultern aktiv nach unten', 'Bauch und Gesäß anspannen, Beine ruhig'],
      ['Brust Richtung Stange ziehen', 'Ellbogen nach unten und hinten führen', 'Kinn über die Stange', 'Langsam ablassen, bis die Arme fast gestreckt sind'],
      ['Mit den Beinen Schwung holen', 'Halbe Wiederholungen machen', 'Unten in die Schultern fallen lassen']),
    latclose: g(
      ['Oberschenkel fest unter das Polster klemmen', 'Engen Griff fassen, Handflächen zueinander', 'Brust raus, leicht nach hinten lehnen'],
      ['Griff zur oberen Brust ziehen', 'Ellbogen eng am Körper nach unten', 'Schulterblätter nach hinten unten ziehen', 'Langsam zurück, Arme fast strecken'],
      ['Mit Schwung nach hinten lehnen', 'Den Rücken rund machen', 'Schultern zu den Ohren hochziehen']),
    chestpress: g(
      ['Sitzhöhe: Griffe auf Höhe der Brustmitte', 'Rücken und Kopf an die Lehne', 'Schulterblätter nach hinten unten ziehen'],
      ['Griffe gerade nach vorn drücken', 'Arme fast strecken, nicht einrasten', 'Langsam zurück, bis die Brust gedehnt ist', 'Ellbogen leicht unter Schulterhöhe'],
      ['Schultern nach vorn rollen', 'Rücken von der Lehne lösen', 'Gewicht unten aufsetzen lassen']),
    chestrow: g(
      ['Brust fest ans Polster, Füße stabil', 'Griffe fassen, Arme lang', 'Rücken gerade, Nacken in Verlängerung'],
      ['Ellbogen nach hinten oben ziehen', 'Am Ende Schulterblätter zusammenziehen', 'Die Brust bleibt am Polster', 'Langsam ablassen'],
      ['Brust vom Polster abheben', 'Mit Schwung reißen', 'Kopf in den Nacken legen']),
    press: g(
      ['Aufrecht sitzen, Rücken an der Lehne', 'Hanteln seitlich neben dem Kopf, Ellbogen unter den Handgelenken', 'Füße fest am Boden, Bauch anspannen'],
      ['Hanteln senkrecht nach oben drücken', 'Oben fast strecken, Ellbogen nicht einrasten', 'Langsam absenken, bis die Hanteln auf Ohrhöhe sind', 'Der Rumpf bleibt ruhig, Blick nach vorn'],
      ['Ins Hohlkreuz fallen', 'Schultern zu den Ohren hochziehen', 'Hanteln vor oder hinter den Kopf wandern lassen']),
    triceps: g(
      ['Mit dem Rücken zum Kabelzug, Seil hinter dem Kopf fassen', 'Leicht nach vorn neigen, stabil stehen', 'Ellbogen zeigen nach vorn oben'],
      ['Arme über dem Kopf strecken', 'Oberarme bleiben ruhig neben dem Kopf', 'Oben die Seilenden leicht auseinanderziehen', 'Langsam hinter den Kopf zurück'],
      ['Ellbogen weit nach außen wandern lassen', 'Ins Hohlkreuz fallen', 'Oberarme mitbewegen']),
    cablecurl: g(
      ['Vor dem Kabelzug stehen, Rolle ganz unten', 'Stange schulterbreit im Untergriff', 'Aufrecht stehen, Ellbogen am Körper'],
      ['Stange im Bogen Richtung Schultern ziehen', 'Ellbogen bleiben am Körper', 'Oben kurz anspannen', 'Langsam ablassen, Spannung halten'],
      ['Nach hinten lehnen', 'Ellbogen nach vorn schieben', 'Gewicht unten ablegen']),
    kneeraise: g(
      ['An die Stange hängen, Griff schulterbreit', 'Schultern aktiv, nicht durchhängen', 'Beine geschlossen, Körper ruhig'],
      ['Knie Richtung Brust ziehen', 'Becken dabei nach oben einrollen', 'Oben kurz halten', 'Langsam ablassen, ohne zu pendeln'],
      ['Schwung holen und pendeln', 'Nur die Beine heben, ohne das Becken einzurollen', 'Beine fallen lassen'])
  };
})();
