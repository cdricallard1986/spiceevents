-- Appliquée le 26/12/2026, avec la mise en production de la 1.2.3.
-- Base Supabase partagée avec Nuvio (zqhgkchviwvwaqvwxgmy), seul schéma `spice` du site.
--
-- Journal : les 60 liens posés sur « éclairage », « sonorisation », « technique »… menaient
-- à la page À propos (19 articles). Ils mènent à la page Son & lumière.
-- Retour arrière : les anciennes versions sont dans le journal d'audit (déclencheur articles_audit).
update spice.articles
set contenu = replace(contenu::text, '"href": "/a-propos"', '"href": "/son-et-lumiere"')::jsonb
where contenu::text like '%"href": "/a-propos"%';
