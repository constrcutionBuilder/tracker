# Übungs-Figur: Herkunft und Lizenz

## Anatomie-Daten

Das Modell `figur-v1.bin` und die daraus gezeichneten Vorschaubilder in `thumbs/` beruhen auf **BodyParts3D**.

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

- Lizenz: Creative Commons Namensnennung 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Lizenzangabe des Herausgebers: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (Stand der Angabe dort: 27.02.2025)
- Bezogen über: https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (Fassung 3.0 vom 15.09.2011, als STL-Dateien).
  Die Beschreibung dieses Repositorys nennt noch die frühere Lizenz CC BY-SA 2.1 Japan; maßgeblich ist die Angabe
  des Herausgebers oben.
- Veröffentlichung dazu: Mitsuhashi N. u. a., BodyParts3D: 3D structure database for anatomical concepts,
  Nucleic Acids Research 2009, https://doi.org/10.1093/nar/gkn613

Der Hinweis oben muss dort sichtbar bleiben, wo die Figur gezeigt wird (in der App: unter dem Training und in den
Einstellungen, siehe `FIG_CREDIT` in `figur.js`).

### Änderungen gegenüber dem Original

- Auswahl der Teile: Muskeln und Skelett, dazu Haut an Kopf, Händen und Füßen; Organe und Gefäße sind nicht enthalten
- Dreiecksnetze stark vereinfacht; von außen nie sichtbare Flächen entfernt
- Sehnenplatten der schrägen Bauchmuskeln vor dem geraden Bauchmuskel ausgeschnitten, damit dieser sichtbar ist
- Arme kräftiger gemacht; zwei fehlerhafte Dreiecke entfernt
- Skelett mit Gewichten ergänzt, damit sich die Figur bewegen lässt; eigenes Dateiformat

## Alles Übrige

Posen, Bewegungen, Geräte, Texte der Kurzanleitungen und der Programmcode (`fig-*.js`, `../figur.js`) sind für diese
App entstanden und stammen nicht aus BodyParts3D.
