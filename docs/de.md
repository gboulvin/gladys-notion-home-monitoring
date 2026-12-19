# Notion Home Monitoring

Notion-Sensoren: Öffnung, Leck, Rauch und Temperatur. Die Integration liest Ihr Notion-Konto in der Cloud (es gibt keine lokale API).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Notion Home Monitoring** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container startet: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration**, geben Sie **E-Mail** und **Passwort** Ihres Notion-Kontos ein und speichern Sie. **Verbindung testen** prüft die Angaben. Das Aktualisierungsintervall (mindestens 60 s, standardmäßig 300 s) legt fest, wie oft die Notion-Cloud gelesen wird. Ihre Zugangsdaten gehen nur an die Notion-Cloud.

## Verwendung

Öffnen Sie den Tab **Erkennung**: Jeder Notion-Sensor wird zu einem Gerät, mit einer Funktion pro Messwert: **Leck** (1 = Wasser erkannt), **offen** (1 = offen) für Türen, Fenster, Garagentore und Safes, **Rauch** (1 = Alarm) und **Temperatur** (°C). Die Sensoren sind schreibgeschützt.

## Szenen und Dashboards

- **Auslöser**: _Leck erkannt_, _Rauchalarm_ und _Tür oder Fenster geändert_ (Filter nach Sensor und offen/geschlossen). Variablen: `name`, `state`. Ein Ereignis pro Änderung, nie beim ersten Lesen.
- **Aktion**: _Sensoren aktualisieren_ liest die Notion-Cloud sofort (Ausgaben: gefundene Sensoren, Leck- und Rauchalarme).
- **Widget** _Notion-Überwachung_: Verbindung, Sensoranzahl, Zähler für Leck, Rauch und offen, Live-Temperaturen und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-notion-home-monitoring/issues).
