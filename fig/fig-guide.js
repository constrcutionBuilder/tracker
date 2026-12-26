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
      ['Schwung holen und pendeln', 'Nur die Beine heben, ohne das Becken einzurollen', 'Beine fallen lassen']),
    benchdb: g(
      ['Bank flach, Füße fest auf dem Boden', 'Hanteln über die Oberschenkel in Position bringen', 'Schulterblätter nach hinten unten ziehen'],
      ['Hanteln neben der Brust ablassen', 'Ellbogen etwa 45–60° vom Körper', 'Handgelenke gerade über den Ellbogen', 'Oben über den Schultern zusammenführen'],
      ['Hanteln oben zusammenschlagen', 'Tiefer absenken, als die Schulter mitmacht', 'Gesäß von der Bank heben']),
    inclbar: g(
      ['Bank auf etwa 30° stellen, Füße fest am Boden', 'Schulterblätter nach hinten unten ziehen', 'Stange etwas weiter als schulterbreit greifen'],
      ['Stange zur oberen Brust senken', 'Ellbogen etwa 45–60° vom Körper', 'Senkrecht über die Schultern drücken'],
      ['Stange von der Brust abfedern lassen', 'Gesäß abheben, ins Hohlkreuz drücken', 'Ohne Sicherung oder Helfer ans Limit gehen']),
    pecdeck: g(
      ['Sitz so einstellen, dass die Griffe auf Brusthöhe sind', 'Rücken und Kopf an die Lehne', 'Schulterblätter nach hinten unten ziehen'],
      ['Arme im Bogen vor der Brust zusammenführen', 'Ellbogen bleiben leicht gebeugt', 'Vorn kurz halten, langsam öffnen'],
      ['Weiter öffnen, als die Schulter mitmacht', 'Schultern nach vorn rollen', 'Gewicht hinten aufschlagen lassen']),
    dips: g(
      ['Im Stütz starten, Arme gestreckt', 'Schultern tief, weg von den Ohren', 'Oberkörper leicht nach vorn neigen'],
      ['Langsam senken, bis die Oberarme etwa waagerecht sind', 'Ellbogen zeigen nach hinten, leicht außen', 'Kontrolliert hochdrücken'],
      ['Tiefer gehen, als die Schulter mitmacht', 'Mit den Beinen Schwung holen', 'Schultern zu den Ohren hochziehen']),
    pushup: g(
      ['Hände etwas weiter als schulterbreit aufsetzen', 'Körper von Kopf bis Ferse in einer Linie', 'Bauch und Gesäß anspannen'],
      ['Brust bis knapp über den Boden senken', 'Ellbogen etwa 45–60° vom Körper', 'Hände bleiben unter den Schultern'],
      ['Hüfte durchhängen lassen', 'Gesäß nach oben schieben', 'Kopf nach unten fallen lassen']),
    bentrow: g(
      ['Füße hüftbreit, Knie leicht gebeugt', 'Oberkörper aus der Hüfte weit nach vorn neigen', 'Rücken gerade, Bauch anspannen'],
      ['Stange zum unteren Bauch ziehen', 'Ellbogen nach hinten oben führen', 'Oben Schulterblätter zusammenziehen', 'Langsam ablassen, Oberkörper bleibt ruhig'],
      ['Rücken rund machen', 'Mit dem Oberkörper Schwung holen', 'Kopf in den Nacken legen']),
    onerow: g(
      ['Knie und Hand einer Seite auf der Bank abstützen', 'Rücken gerade, fast waagerecht', 'Hantel hängt senkrecht unter der Schulter'],
      ['Hantel Richtung Hüfte ziehen', 'Ellbogen eng am Körper nach oben führen', 'Langsam ablassen, Arm fast strecken'],
      ['Oberkörper mit aufdrehen', 'Hantel hochreißen', 'Rücken rund machen']),
    deadlift: g(
      ['Stange über der Fußmitte, Füße hüftbreit', 'Stange außerhalb der Knie greifen', 'Rücken gerade, Brust raus, Bauch fest anspannen'],
      ['Boden mit den Beinen wegdrücken', 'Stange dicht am Körper führen', 'Hüfte und Schultern gleichzeitig heben', 'Oben aufrecht stehen, kontrolliert absetzen'],
      ['Mit rundem Rücken heben', 'Stange vom Boden reißen', 'Sich oben nach hinten lehnen', 'Stange vom Körper weg führen']),
    pullover: g(
      ['Seilzug hoch einstellen, einen Schritt zurück', 'Oberkörper leicht nach vorn neigen', 'Arme fast gestreckt, Ellbogen leicht gebeugt'],
      ['Stange im Bogen zu den Oberschenkeln ziehen', 'Bewegung kommt aus der Schulter', 'Unten kurz halten, langsam zurück'],
      ['Ellbogen beugen und strecken', 'Mit dem Oberkörper wippen', 'Schultern zu den Ohren hochziehen']),
    hyper: g(
      ['Polster knapp unter der Hüfte einstellen', 'Füße fest gegen die Platte, Beine gestreckt', 'Arme vor der Brust kreuzen'],
      ['Langsam aus der Hüfte nach unten beugen', 'Hochkommen, bis der Körper eine Linie bildet', 'Gesäß oben anspannen'],
      ['Oben ins Hohlkreuz überstrecken', 'Mit Schwung nach oben kommen', 'Sich unten fallen lassen']),
    shmach: g(
      ['Sitz so einstellen, dass die Griffe auf Schulterhöhe sind', 'Rücken an die Lehne, Füße fest am Boden', 'Bauch anspannen'],
      ['Griffe gerade nach oben drücken', 'Arme fast strecken, nicht einrasten', 'Langsam bis auf Schulterhöhe senken'],
      ['Ins Hohlkreuz drücken', 'Schultern zu den Ohren hochziehen', 'Gewicht unten aufschlagen lassen']),
    shbar: g(
      ['Stange auf Höhe des Schlüsselbeins, etwas weiter als schulterbreit', 'Füße hüftbreit, Bauch und Gesäß anspannen', 'Unterarme senkrecht unter der Stange'],
      ['Stange dicht am Gesicht vorbei nach oben drücken', 'Oben steht die Stange über den Schultern', 'Kontrolliert zum Schlüsselbein senken'],
      ['Ins Hohlkreuz gehen', 'Aus den Beinen Schwung holen', 'Stange vor dem Körper weit nach vorn drücken']),
    latmach: g(
      ['Sitz so einstellen, dass die Schultern auf Höhe der Drehachse sind', 'Polster liegen außen an den Oberarmen', 'Rücken an die Lehne, Schultern unten'],
      ['Mit den Ellbogen nach außen drücken', 'Bis etwa Schulterhöhe heben', 'Oben kurz halten, langsam senken'],
      ['Schultern zu den Ohren hochziehen', 'Mit Schwung nach oben reißen', 'Gewicht unten aufschlagen lassen']),
    revpec: g(
      ['Brust an das Polster, Griffe auf Schulterhöhe', 'Ellbogen leicht gebeugt', 'Schultern unten halten'],
      ['Arme im Bogen nach außen hinten führen', 'Bewegung kommt aus der hinteren Schulter', 'Hinten kurz halten, langsam zurück'],
      ['Brust vom Polster lösen', 'Schultern zu den Ohren hochziehen', 'Mit Schwung arbeiten']),
    szcurl: g(
      ['Aufrecht stehen, Füße hüftbreit', 'SZ-Stange an den schrägen Griffflächen fassen', 'Ellbogen seitlich am Körper'],
      ['Nur die Unterarme bewegen sich', 'Oben den Bizeps kurz anspannen', 'Langsam ablassen, Arme fast strecken'],
      ['Mit dem Oberkörper Schwung holen', 'Ellbogen weit nach vorn schieben', 'Handgelenke abknicken']),
    scott: g(
      ['Sitz so einstellen, dass die Achseln am Polster anliegen', 'Oberarme liegen ganz auf dem Polster', 'Griffe im Untergriff fassen'],
      ['Unterarme ruhig nach oben beugen', 'Oberarme bleiben auf dem Polster', 'Langsam ablassen, Arme fast strecken'],
      ['Arme unten ruckartig durchstrecken', 'Schultern hochziehen', 'Gesäß vom Sitz heben']),
    inclcurl: g(
      ['Bank auf etwa 50–60° stellen', 'Rücken und Kopf anlehnen', 'Arme hängen senkrecht nach unten'],
      ['Oberarme bleiben senkrecht', 'Hanteln zur Schulter beugen', 'Langsam bis in die Dehnung ablassen'],
      ['Ellbogen nach vorn mitnehmen', 'Schultern nach vorn rollen', 'Mit Schwung starten']),
    pushrope: g(
      ['Seilzug hoch einstellen, leicht nach vorn neigen', 'Ellbogen eng am Körper', 'Seil mit neutralem Griff fassen'],
      ['Seil nach unten drücken und unten leicht auseinanderziehen', 'Nur die Unterarme bewegen sich', 'Arme ganz strecken, langsam zurück'],
      ['Ellbogen nach vorn wandern lassen', 'Mit dem Körpergewicht drücken', 'Schultern hochziehen']),
    pushbar: g(
      ['Seilzug hoch einstellen, leicht nach vorn neigen', 'Stange etwa schulterbreit im Obergriff fassen', 'Ellbogen eng am Körper'],
      ['Stange bis zu den Oberschenkeln drücken', 'Ellbogen bleiben an ihrem Platz', 'Langsam bis etwa Brusthöhe zurück'],
      ['Ellbogen nach außen spreizen', 'Mit dem Körpergewicht drücken', 'Handgelenke abknicken']),
    french: g(
      ['Flach auf die Bank legen, Füße fest am Boden', 'SZ-Stange eng an den schrägen Griffflächen fassen', 'Arme über den Schultern strecken'],
      ['Stange langsam Richtung Stirn oder dahinter senken', 'Oberarme bleiben ruhig', 'Ellbogen zeigen nach oben, nicht nach außen'],
      ['Stange schnell Richtung Gesicht fallen lassen', 'Ellbogen weit nach außen spreizen', 'Ohne Helfer ans Limit gehen']),
    closebench: g(
      ['Stange etwa schulterbreit greifen', 'Schulterblätter nach hinten unten ziehen', 'Füße fest auf dem Boden'],
      ['Stange zur unteren Brust senken', 'Ellbogen eng am Körper führen', 'Oben die Arme strecken'],
      ['Sehr eng greifen, das belastet die Handgelenke', 'Stange von der Brust abfedern lassen', 'Ohne Sicherung oder Helfer ans Limit gehen']),
    legext: g(
      ['Kniegelenk auf Höhe der Drehachse einstellen', 'Polster liegt knapp über dem Fußgelenk', 'Rücken an die Lehne, Griffe festhalten'],
      ['Beine ruhig nach oben strecken', 'Oben kurz halten', 'Langsam ablassen'],
      ['Gewicht mit Schwung hochreißen', 'Gesäß vom Sitz heben', 'Gewicht unten aufschlagen lassen']),
    bulgarian: g(
      ['Hinteren Fuß auf der Bank ablegen', 'Vorderen Fuß weit genug nach vorn stellen', 'Hanteln seitlich hängen lassen'],
      ['Senkrecht nach unten gehen', 'Vorderes Knie zeigt in Richtung der Zehen', 'Über den ganzen vorderen Fuß hochdrücken'],
      ['Vorderes Knie nach innen fallen lassen', 'Mit dem hinteren Bein abdrücken', 'Vordere Ferse abheben']),
    lunge: g(
      ['Aufrecht stehen, Hanteln seitlich', 'Bauch anspannen', 'Genug Platz nach vorn lassen'],
      ['Großen Schritt nach vorn machen', 'Hinteres Knie bis knapp über den Boden senken', 'Vorderes Knie zeigt in Richtung der Zehen', 'Über die vordere Ferse zurückdrücken'],
      ['Vorderes Knie nach innen fallen lassen', 'Hinteres Knie auf den Boden schlagen', 'Oberkörper nach vorn fallen lassen']),
    goblet: g(
      ['Hantel senkrecht vor der Brust halten', 'Füße etwa schulterbreit, Zehen leicht nach außen', 'Ellbogen zeigen nach unten'],
      ['Zwischen die Beine nach unten setzen', 'Knie folgen den Zehen', 'Oberkörper bleibt aufrecht', 'Über den ganzen Fuß hochdrücken'],
      ['Knie nach innen fallen lassen', 'Fersen abheben', 'Rücken rund machen']),
    frontsquat: g(
      ['Stange liegt vorn auf den Schultern, nicht in den Händen', 'Ellbogen hoch nach vorn', 'Füße etwa schulterbreit, Zehen leicht nach außen'],
      ['Oberkörper möglichst aufrecht halten', 'Ellbogen bleiben die ganze Zeit oben', 'Knie folgen den Zehen', 'Über den ganzen Fuß hochdrücken'],
      ['Ellbogen fallen lassen', 'Rücken rund machen', 'Fersen abheben', 'Ohne Sicherung ans Limit gehen']),
    lyingcurl: g(
      ['Kniegelenk auf Höhe der Drehachse einstellen', 'Polster liegt knapp über der Ferse', 'Hüfte flach auf die Bank drücken'],
      ['Fersen Richtung Gesäß ziehen', 'Hüfte bleibt auf dem Polster', 'Langsam ablassen, Beine fast strecken'],
      ['Gesäß anheben', 'Mit Schwung ziehen', 'Gewicht unten aufschlagen lassen']),
    rdldb: g(
      ['Füße hüftbreit, Knie leicht gebeugt', 'Hanteln vor den Oberschenkeln halten', 'Rücken gerade, Schultern hinten'],
      ['Gesäß weit nach hinten schieben', 'Hanteln dicht an den Beinen führen', 'Senken, bis die Rückseite spannt', 'Über die Hüfte wieder aufrichten'],
      ['Rücken rund machen', 'Knie immer weiter beugen', 'Hanteln vom Körper weg führen']),
    hipthrust: g(
      ['Schulterblätter auf der Bankkante ablegen', 'Stange mit Polster in der Hüftbeuge', 'Füße so, dass oben die Schienbeine senkrecht stehen'],
      ['Hüfte nach oben drücken, bis der Rumpf waagerecht ist', 'Oben Gesäß fest anspannen', 'Kinn leicht zur Brust, Blick nach vorn'],
      ['Oben ins Hohlkreuz überstrecken', 'Über die Zehen drücken', 'Stange ohne Polster auf die Hüfte legen']),
    abduct: g(
      ['Rücken an die Lehne, Griffe festhalten', 'Polster liegen außen an den Knien', 'Füße auf den Stützen'],
      ['Knie ruhig nach außen drücken', 'Außen kurz halten', 'Langsam zurück, Spannung halten'],
      ['Mit Schwung arbeiten', 'Gewicht zurückknallen lassen', 'Oberkörper mitbewegen']),
    adduct: g(
      ['Rücken an die Lehne, Griffe festhalten', 'Polster liegen innen an den Knien', 'Startweite nur so weit, wie es bequem geht'],
      ['Knie ruhig zusammendrücken', 'Innen kurz halten', 'Langsam öffnen, Spannung halten'],
      ['Mit Schwung arbeiten', 'Zu weit aufreißen lassen', 'Oberkörper mitbewegen']),
    kickback: g(
      ['Schlaufe am Fußgelenk, Seilzug ganz unten', 'Am Gerät festhalten, leicht nach vorn neigen', 'Standbein leicht gebeugt'],
      ['Bein aus der Hüfte nach hinten strecken', 'Hinten Gesäß kurz anspannen', 'Langsam nach vorn zurück'],
      ['Ins Hohlkreuz gehen', 'Becken aufdrehen', 'Bein mit Schwung nach hinten werfen']),
    seatcalf: g(
      ['Fußballen auf die Kante, Fersen frei', 'Polster liegt knapp hinter den Knien auf den Oberschenkeln', 'Aufrecht sitzen'],
      ['Fersen so hoch wie möglich drücken', 'Oben kurz halten', 'Fersen langsam bis in die Dehnung senken'],
      ['Unten wippen', 'Nur kleine Bewegungen machen', 'Mit den Armen am Polster mitziehen']),
    presscalf: g(
      ['Fußballen auf den unteren Rand der Platte', 'Beine fast gestreckt, Knie nicht einrasten', 'Sicherung der Beinpresse eingerastet lassen, wenn möglich'],
      ['Platte nur mit den Fußballen wegdrücken', 'Vorn kurz halten', 'Langsam bis in die Dehnung zurück'],
      ['Knie ganz durchdrücken', 'Mit den Füßen abrutschen: nur trockene, feste Schuhe', 'Unten wippen']),
    crunchmach: g(
      ['Sitz so einstellen, dass die Drehachse auf Bauchhöhe liegt', 'Griffe locker neben dem Kopf fassen', 'Füße fest abstellen'],
      ['Brustkorb Richtung Becken einrollen', 'Ausatmen beim Einrollen', 'Langsam zurück, Spannung halten'],
      ['Mit den Armen ziehen', 'Nur aus der Hüfte beugen', 'Mit Schwung arbeiten']),
    legraise: g(
      ['Flach auf den Rücken legen, Arme neben dem Körper', 'Unteren Rücken auf die Matte drücken', 'Beine fast gestreckt'],
      ['Beine langsam nach oben heben', 'Unterer Rücken bleibt am Boden', 'Nur so tief senken, wie der Rücken unten bleibt'],
      ['Ins Hohlkreuz fallen', 'Beine fallen lassen', 'Mit Schwung arbeiten'])
  };
})();
