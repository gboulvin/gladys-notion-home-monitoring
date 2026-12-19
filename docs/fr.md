# Notion Home Monitoring

Capteurs Notion : ouverture, fuite, fumée et température. L'intégration lit votre compte Notion dans le cloud (il n'existe pas d'API locale).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Notion Home Monitoring** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration**, saisissez l'**email** et le **mot de passe** de votre compte Notion puis enregistrez. **Tester la connexion** les vérifie. L'intervalle de rafraîchissement (60 s minimum, 300 s par défaut) fixe la fréquence de lecture du cloud Notion. Vos identifiants ne sont envoyés qu'au cloud Notion.

## Utilisation

Ouvrez l'onglet **Découverte** : chaque capteur Notion devient un appareil, avec une fonctionnalité par mesure : **fuite** (1 = eau détectée), **ouvert** (1 = ouvert) pour portes, fenêtres, garages et coffres, **fumée** (1 = alarme) et **température** (°C). Les capteurs sont en lecture seule.

## Scènes et tableaux de bord

- **Déclencheurs** : _Fuite détectée_, _Alarme fumée_ et _Ouverture ou fermeture_ (filtre par capteur et ouvert/fermé). Variables : `name`, `state`. Un événement par changement, jamais à la première lecture.
- **Action** : _Rafraîchir les capteurs_ lit le cloud Notion tout de suite (sorties : capteurs trouvés, alertes fuite et fumée).
- **Widget** _Surveillance Notion_ : connexion, nombre de capteurs, compteurs fuite, fumée et ouvert, températures en direct et bouton de rafraîchissement.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-notion-home-monitoring/issues).
