# Résumé de l'état actuel

Le projet est un CLI Node.js ESM (`claude-scionos`) centré sur un lanceur Claude Code, un proxy local de stratégie et un stockage sécurisé de token. Le niveau apparent de stabilité est correct : le code est compact, les responsabilités principales sont identifiables, `npm run lint` passe sans erreur, et des tests Vitest couvrent une partie des stratégies, du proxy et du stockage Windows.

Les points forts sont la séparation minimale entre CLI (`index.js`), logique RouterLab (`src/routerlab.js`), proxy (`src/proxy.js`) et détection système (`src/detectors/claude-only.js`). Les zones de risque principales concernent la sécurité du token, l'exposition du proxy local, les codes de sortie du processus enfant, la validation incomplète du token stocké par `doctor`, et des incohérences documentation-code autour des stratégies. La dette technique visible reste modérée, mais plusieurs comportements critiques sont implicites et méritent d'être verrouillés par des tests.

# Analyse détaillée — Bugs & Améliorations

## [HAUTE] Le token peut apparaître dans les arguments de processus externes

- **Type d'action :** [FIX]
- **Statut :** Risque potentiel
- **Description du problème / de l'amélioration :** Le stockage Windows encode le token en base64 puis l'insère directement dans la commande PowerShell. Sur macOS, le token est passé à `security` via l'argument `-w`. Ces valeurs peuvent être visibles temporairement dans la liste des processus du système.
- **Preuve observée dans le code :** `storeToken()` construit une commande PowerShell contenant `${encodedToken}` et appelle `security ... -w token`.
- **Emplacement exact :** `src/routerlab.js`, `storeToken`, lignes 546-572
- **Solution technique à implémenter :** Transmettre le secret via `stdin` à PowerShell et éviter toute présence du token dans la ligne de commande. Pour macOS, vérifier une méthode `security` évitant le mot de passe en argument ; si impossible sans dépendance native, documenter explicitement le risque et isoler cette branche derrière une fonction dédiée testable.
- **Vérification préalable nécessaire :** Sur Windows, tester `claude-scionos auth login` puis vérifier que la commande PowerShell ne contient plus le token ni son base64 via un outil d'inspection de processus. Sur macOS, vérifier les capacités exactes de `security add-generic-password`.
- **Effets de bord potentiels :** Risque de casser le stockage multiplateforme si le format d'entrée PowerShell ou macOS change.
- **Dépendances :** Ajouter ou adapter des tests unitaires autour de `runPowerShell` / `storeToken`.

## [HAUTE] Le proxy local n'utilise pas le mécanisme de secret disponible

- **Type d'action :** [FIX]
- **Statut :** Risque potentiel
- **Description du problème / de l'amélioration :** `startProxyServer()` supporte un `proxySecret`, mais l'appel principal ne le fournit jamais. Tout processus local capable d'atteindre `127.0.0.1:<port>` pendant la session peut envoyer une requête `POST /v1/messages` et faire utiliser le token RouterLab par le proxy.
- **Preuve observée dans le code :** `proxySecret` est optionnel dans `startProxyServer()`, l'autorisation est vérifiée seulement s'il existe, et `index.js` appelle `startProxyServer()` sans secret.
- **Emplacement exact :** `src/proxy.js`, `isAuthorizedProxyRequest` et `startProxyServer`, lignes 247-253 et 599-629 ; `index.js`, appel du proxy, lignes 707-713
- **Solution technique à implémenter :** Générer un secret aléatoire par session, l'exiger côté proxy, et vérifier si Claude Code permet d'envoyer l'en-tête `x-scionos-proxy-secret`. Si Claude Code ne permet pas d'ajouter cet en-tête, documenter cette limite et envisager une autre protection locale réaliste.
- **Vérification préalable nécessaire :** Inspecter les options Claude Code disponibles pour injecter un en-tête HTTP personnalisé vers `ANTHROPIC_BASE_URL`.
- **Effets de bord potentiels :** Si Claude Code ne peut pas envoyer l'en-tête, activer le secret bloquerait toutes les requêtes proxifiées.
- **Dépendances :** Clarifier d'abord la capacité d'injection d'en-tête côté Claude Code.

## [HAUTE] Les codes de sortie du processus Claude peuvent être masqués

- **Type d'action :** [FIX]
- **Statut :** Bug avéré
- **Description du problème / de l'amélioration :** Quand le processus enfant sort avec un signal et `code === null`, le wrapper quitte avec `0`. Le gestionnaire `SIGTERM` tue aussi l'enfant puis quitte avec `0`. Cela peut faire passer une interruption ou un échec pour un succès en CI ou en automatisation.
- **Preuve observée dans le code :** `process.exit(code ?? 0)` et `process.exit(0)` dans le handler `SIGTERM`.
- **Emplacement exact :** `index.js`, gestion du processus enfant, lignes 750-775
- **Solution technique à implémenter :** Gérer explicitement `(code, signal)` dans `child.on('exit')`; retourner le code enfant si présent, sinon un code non nul conventionnel pour signal. Pour `SIGTERM`, propager le signal puis sortir non-zéro si l'enfant ne fournit pas de code.
- **Vérification préalable nécessaire :** Ajouter un test de processus enfant simulé ou un test d'intégration minimal sur signal.
- **Effets de bord potentiels :** Les scripts existants qui interprétaient une interruption comme succès changeront de comportement.
- **Dépendances :** Aucune.

## [MOYENNE] `doctor` ne valide jamais le token stocké

- **Type d'action :** [FIX]
- **Statut :** Bug avéré
- **Description du problème / de l'amélioration :** `runDoctor()` détecte la présence d'un token stocké, mais ne le récupère pas pour validation. Si aucun token d'environnement n'est présent, la validation est toujours ignorée, même sur macOS/Linux. Le message mentionne Windows uniquement.
- **Preuve observée dans le code :** `candidate.token` est défini à `null` quand seul `storedStatus.stored` est vrai.
- **Emplacement exact :** `index.js`, `runDoctor`, lignes 565-583
- **Solution technique à implémenter :** Réutiliser `getAvailableTokenCandidate(serviceConfig.value)` ou récupérer explicitement le token stocké quand le backend le permet, puis afficher un message exact si la validation est volontairement évitée.
- **Vérification préalable nécessaire :** Tester `claude-scionos doctor` avec token stocké sans `ANTHROPIC_AUTH_TOKEN`.
- **Effets de bord potentiels :** Sur certains systèmes, `doctor` pourrait déclencher une demande d'accès Keychain/Secret Service.
- **Dépendances :** Décider si `doctor` doit être non intrusif ou réellement valider le token stocké.

## [MOYENNE] Le timer de validation réseau n'est pas nettoyé en cas d'erreur rapide

- **Type d'action :** [FIX]
- **Statut :** Risque potentiel
- **Description du problème / de l'amélioration :** `fetchModels()` nettoie le `timeoutId` seulement après une réponse réussie de `fetch`. En cas d'erreur réseau avant le timeout, le timer reste actif jusqu'à expiration.
- **Preuve observée dans le code :** `clearTimeout(timeoutId)` est placé après `await fetch(...)`, dans le flux nominal uniquement.
- **Emplacement exact :** `src/routerlab.js`, `fetchModels`, lignes 153-195
- **Solution technique à implémenter :** Encadrer le `fetch` par `try/finally` et appeler `clearTimeout(timeoutId)` dans `finally`.
- **Vérification préalable nécessaire :** Ajouter un test simulant un rejet immédiat de `fetch`.
- **Effets de bord potentiels :** Aucun attendu.
- **Dépendances :** Aucune.

## [MOYENNE] Le proxy bloque toute route autre que `POST /v1/messages`

- **Type d'action :** [FIX]
- **Statut :** Risque potentiel
- **Description du problème / de l'amélioration :** Le proxy retourne `404` pour toute route autre que `POST /v1/messages`. Si Claude Code appelle `/v1/messages/count_tokens`, `/v1/models` ou une autre route Anthropic-compatible pendant l'exécution, la stratégie proxifiée échouera.
- **Preuve observée dans le code :** `isAllowedProxyRoute()` exige strictement `req.method === 'POST' && pathname === '/v1/messages'`.
- **Emplacement exact :** `src/proxy.js`, `isAllowedProxyRoute`, lignes 255-257 ; `startProxyServer`, lignes 616-618
- **Solution technique à implémenter :** Vérifier les routes réellement utilisées par Claude Code avec `ANTHROPIC_BASE_URL` proxifié, puis autoriser explicitement les routes nécessaires en conservant les règles de sécurité.
- **Vérification préalable nécessaire :** Lancer en debug une session proxifiée et journaliser les chemins demandés.
- **Effets de bord potentiels :** Autoriser plus de routes augmente la surface locale du proxy.
- **Dépendances :** Clarification des routes Claude Code réellement utilisées.

## [MOYENNE] Les options CLI sans valeur ne sont pas rejetées clairement

- **Type d'action :** [FIX]
- **Statut :** Bug avéré
- **Description du problème / de l'amélioration :** `--service` sans valeur retombe silencieusement sur le service par défaut, et `--strategy` sans valeur peut ouvrir le menu ou choisir `default` en mode `--no-prompt`. Cela masque une erreur utilisateur.
- **Preuve observée dans le code :** `normalizeServiceValue(undefined)` retourne `DEFAULT_SERVICE`; `normalizeStrategyValue(undefined)` retourne `null`.
- **Emplacement exact :** `index.js`, `parseWrapperArgs`, lignes 226-235
- **Solution technique à implémenter :** Ajouter une validation explicite : si `--service` ou `--strategy` n'a pas de valeur ou si la valeur suivante commence par `--`, lever une erreur d'usage.
- **Vérification préalable nécessaire :** Ajouter des tests pour `--service`, `--strategy`, `--service --strategy aws`, et `--strategy --no-prompt`.
- **Effets de bord potentiels :** Certains usages ambigus actuellement tolérés deviendront invalides.
- **Dépendances :** Exporter ou tester indirectement `parseWrapperArgs` si nécessaire.

## [MOYENNE] Aucun séparateur `--` ne permet de transmettre certains flags à Claude Code

- **Type d'action :** [FIX]
- **Statut :** Amélioration
- **Description du problème / de l'amélioration :** Le parseur consomme globalement `--help`, `--version`, `doctor`, `auth`, `--strategy`, `--service`, etc. Il n'existe pas de convention `--` pour arrêter le parsing wrapper et transmettre le reste à Claude Code.
- **Preuve observée dans le code :** La boucle `parseWrapperArgs()` ne traite jamais `--` comme séparateur.
- **Emplacement exact :** `index.js`, `parseWrapperArgs`, lignes 187-267
- **Solution technique à implémenter :** Implémenter `--` comme fin des options wrapper et pousser tous les arguments suivants dans `claudeArgs`.
- **Vérification préalable nécessaire :** Ajouter un test couvrant `claude-scionos -- --help` et `claude-scionos --strategy aws -- -p "..."`.
- **Effets de bord potentiels :** Faible ; comportement standard attendu pour un wrapper CLI.
- **Dépendances :** Peut être traité avec la validation des options sans valeur.

## [MOYENNE] La validation de token accepte tout `2xx` même si la réponse modèles est inexploitable

- **Type d'action :** [FIX]
- **Statut :** Risque potentiel
- **Description du problème / de l'amélioration :** `fetchModels()` retourne `valid: true` dès que `/v1/models` répond `ok`, même si le JSON est invalide ou ne contient aucun modèle exploitable. Les stratégies passent ensuite en disponibilité inconnue, ce qui peut autoriser un lancement qui échouera plus tard.
- **Preuve observée dans le code :** En cas de réponse `ok`, `models` vaut `null` si le JSON ne se parse pas, mais `valid` reste `true`.
- **Emplacement exact :** `src/routerlab.js`, `fetchModels`, lignes 165-176 ; `canProceedWithValidation`, lignes 223-225
- **Solution technique à implémenter :** Distinguer authentification valide et capacité exploitable : conserver `valid: true` seulement si c'est voulu, mais ajouter un statut `modelsVerified` ou une alerte bloquante pour les stratégies qui nécessitent des modèles connus.
- **Vérification préalable nécessaire :** Simuler `/v1/models` avec `200` non JSON et avec `{ data: [] }`.
- **Effets de bord potentiels :** Des serveurs compatibles mais ne listant pas les modèles pourraient être bloqués.
- **Dépendances :** Décision produit sur le niveau de tolérance à une liste de modèles vide.

## [BASSE] Les erreurs JSON du proxy n'indiquent pas `Content-Type: application/json`

- **Type d'action :** [FIX]
- **Statut :** Amélioration
- **Description du problème / de l'amélioration :** `writeJsonError()` écrit un corps JSON mais n'envoie pas d'en-tête `content-type`. Certains clients peuvent traiter la réponse comme texte brut.
- **Preuve observée dans le code :** `res.writeHead(statusCode)` sans en-têtes.
- **Emplacement exact :** `src/proxy.js`, `writeJsonError`, lignes 234-240
- **Solution technique à implémenter :** Ajouter `content-type: application/json; charset=utf-8` et un `content-length` cohérent.
- **Vérification préalable nécessaire :** Ajouter un test HTTP sur une route interdite ou une requête trop grande.
- **Effets de bord potentiels :** Aucun attendu.
- **Dépendances :** Aucune.

## [BASSE] Documentation et stratégies exposées ne sont pas totalement cohérentes

- **Type d'action :** [UPDATE]
- **Statut :** Amélioration
- **Description du problème / de l'amélioration :** La documentation liste `claude-qwen3.6-plus`, mais aucun service ne l'expose dans `strategyValues`. La documentation décrit aussi le mapping `claude-gpt` avec des flèches inversées ou ambiguës par rapport au code.
- **Preuve observée dans le code :** `STRATEGIES` contient `claude-qwen3.6-plus`, mais `SERVICES.routerlab.strategyValues` et `SERVICES.llm.strategyValues` ne l'incluent pas. Le code mappe `opus -> claude-gpt-5.5`, alors que README écrit `claude-gpt-5.5 ==> claude-opus-4.7`.
- **Emplacement exact :** `src/routerlab.js`, `SERVICES` lignes 6-33 et `STRATEGIES` lignes 97-126 ; `README.md` lignes 78-82 ; `README.fr.md` lignes 78-82
- **Solution technique à implémenter :** Soit exposer réellement `claude-qwen3.6-plus` dans le service approprié, soit le retirer de la documentation. Réécrire le mapping `claude-gpt` dans le sens exact utilisé par le proxy.
- **Vérification préalable nécessaire :** Confirmer auprès de RouterLab si `claude-qwen3.6-plus` doit être disponible.
- **Effets de bord potentiels :** Une mise à jour documentaire peut révéler que des tests de stratégie manquent.
- **Dépendances :** Décision sur l'exposition réelle de Qwen.

## [BASSE] Des artefacts temporaires sont suivis par Git malgré les intentions d'ignore

- **Type d'action :** [UPDATE]
- **Statut :** Amélioration
- **Description du problème / de l'amélioration :** Des fichiers de cache/test sont versionnés (`.npm-install-cache`, `.tmp-global`, fichiers `dpapi*.txt`) alors que `.gitignore` ignore plusieurs répertoires temporaires. Cela brouille l'audit, augmente le bruit et peut favoriser la réintroduction d'artefacts locaux.
- **Preuve observée dans le code :** `git ls-files` liste `.npm-install-cache/_logs/...`, `.tmp-global/package*.json`, `dpapi-empty-test.txt`, `dpapi-test.txt`, `dpapi-windowsps-test.txt`, `stdin-dpapi-test.txt`.
- **Emplacement exact :** `.gitignore` lignes 8-12 ; fichiers suivis listés par Git
- **Solution technique à implémenter :** Vérifier si ces fichiers ont une valeur de test/documentation. Si non, les retirer du suivi Git dans une phase dédiée et compléter `.gitignore` avec `.npm-install-cache/` et `.tmp-global/` si l'intention est de les exclure.
- **Vérification préalable nécessaire :** `git ls-files .tmp-global .npm-install-cache dpapi-empty-test.txt dpapi-test.txt dpapi-windowsps-test.txt stdin-dpapi-test.txt`
- **Effets de bord potentiels :** Si ces fichiers servent à reproduire un bug DPAPI, il faut les déplacer vers `tests/fixtures` avec noms explicites.
- **Dépendances :** Décider si ces artefacts sont des fixtures ou du bruit local.

# Incohérences architecturales majeures

- **Problème :** Le proxy possède une option de sécurité (`proxySecret`) qui n'est pas intégrée au flux principal.
- **Emplacement :** `src/proxy.js` lignes 247-253 et 599-607 ; `index.js` lignes 707-713
- **Impact :** Surface locale ouverte à d'autres processus pendant la session proxifiée.
- **Correction recommandée :** Décider d'un protocole d'authentification locale compatible Claude Code, puis l'appliquer ou retirer l'option morte pour éviter un faux sentiment de sécurité.
- **Priorité :** [HAUTE]

- **Problème :** Le CLI, l'installation automatique, l'authentification, la sélection de stratégie, le lancement du proxy et le cycle de vie du processus enfant sont concentrés dans `index.js`.
- **Emplacement :** `index.js`, ensemble du module, notamment lignes 187-777
- **Impact :** Tests plus difficiles sur parsing, signaux et lancement ; risques de régression lors de changements CLI.
- **Correction recommandée :** Extraire progressivement le parsing et la gestion du processus enfant dans des fonctions exportées testables, sans refonte globale.
- **Priorité :** [MOYENNE]

- **Problème :** Les stratégies sont déclarées globalement, puis filtrées par service, mais la documentation liste au moins une stratégie non exposée.
- **Emplacement :** `src/routerlab.js` lignes 6-142 ; `README.md` lignes 73-86 ; `README.fr.md` lignes 73-84
- **Impact :** Confusion utilisateur et risque de divergence durable entre produit, docs et tests.
- **Correction recommandée :** Faire des `strategyValues` par service la source de vérité utilisée aussi pour générer ou valider la documentation.
- **Priorité :** [BASSE]

# Ordre recommandé de traitement

1. [HAUTE] Le token peut apparaître dans les arguments de processus externes ; à traiter en premier car cela touche la confidentialité du secret utilisateur ; dépend de la vérification des capacités PowerShell/macOS.
2. [HAUTE] Le proxy local n'utilise pas le mécanisme de secret disponible ; à traiter après clarification de la compatibilité Claude Code avec des en-têtes personnalisés ; dépend de cette vérification.
3. [HAUTE] Les codes de sortie du processus Claude peuvent être masqués ; indépendant et important pour la fiabilité CI.
4. [MOYENNE] Les options CLI sans valeur ne sont pas rejetées clairement ; base nécessaire avant d'ajouter des cas CLI plus fins.
5. [MOYENNE] Aucun séparateur `--` ne permet de transmettre certains flags à Claude Code ; se traite naturellement avec le parsing CLI.
6. [MOYENNE] `doctor` ne valide jamais le token stocké ; dépend d'une décision sur le caractère intrusif ou non du diagnostic.
7. [MOYENNE] Le timer de validation réseau n'est pas nettoyé en cas d'erreur rapide ; correction isolée, faible risque.
8. [MOYENNE] La validation de token accepte tout `2xx` même si la réponse modèles est inexploitable ; dépend d'une décision produit sur la tolérance aux listes de modèles vides.
9. [MOYENNE] Le proxy bloque toute route autre que `POST /v1/messages`; dépend d'une observation des routes réellement utilisées par Claude Code.
10. [BASSE] Documentation et stratégies exposées ne sont pas totalement cohérentes ; dépend de la décision sur `claude-qwen3.6-plus`.
11. [BASSE] Les erreurs JSON du proxy n'indiquent pas `Content-Type: application/json` ; correction simple sans dépendance.
12. [BASSE] Des artefacts temporaires sont suivis par Git malgré les intentions d'ignore ; à traiter en dernier car cela relève de l'hygiène de dépôt.

# Points à vérifier avant la phase de Planning

- **Question ouverte :** Claude Code permet-il d'ajouter un en-tête personnalisé vers `ANTHROPIC_BASE_URL` ?
- **Pourquoi c'est important :** C'est la condition pour activer `proxySecret` sans bloquer les requêtes du proxy.
- **Commande ou méthode de vérification recommandée :** Inspecter la documentation Claude Code locale/officielle ou lancer une session debug avec proxy capturant les en-têtes entrants.

- **Question ouverte :** Quelles routes Claude Code appelle-t-il réellement pendant une session proxifiée ?
- **Pourquoi c'est important :** Le proxy autorise uniquement `POST /v1/messages`; toute autre route nécessaire échouerait.
- **Commande ou méthode de vérification recommandée :** Lancer `claude-scionos --strategy aws --scionos-debug` avec un proxy instrumenté ou des logs de chemins HTTP.

- **Question ouverte :** `claude-qwen3.6-plus` doit-il être une stratégie utilisable ou seulement une entrée historique ?
- **Pourquoi c'est important :** La documentation l'annonce, mais aucun service ne l'expose.
- **Commande ou méthode de vérification recommandée :** Vérifier la liste `/v1/models` RouterLab et confirmer la stratégie attendue côté produit.

- **Question ouverte :** `doctor` doit-il valider un token stocké même si cela déclenche Keychain/Secret Service ?
- **Pourquoi c'est important :** Cela détermine si le diagnostic doit être non intrusif ou réellement complet.
- **Commande ou méthode de vérification recommandée :** Tester `claude-scionos doctor` sur Windows, macOS et Linux avec uniquement un token stocké.

- **Question ouverte :** Les fichiers `dpapi*.txt`, `.tmp-global/*` et `.npm-install-cache/*` sont-ils des fixtures intentionnelles ?
- **Pourquoi c'est important :** Ils sont suivis par Git et peuvent être soit du bruit, soit des preuves de reproduction à déplacer proprement.
- **Commande ou méthode de vérification recommandée :** `git ls-files .tmp-global .npm-install-cache dpapi-empty-test.txt dpapi-test.txt dpapi-windowsps-test.txt stdin-dpapi-test.txt`

# Conclusion

Les risques les plus importants concernent la confidentialité du token lors des appels à PowerShell/macOS, l'absence d'authentification effective du proxy local, et les codes de sortie masqués lors des interruptions du processus Claude Code. Les premières corrections à traiter sont donc la transmission sécurisée du token, la décision sur la protection du proxy, puis la propagation correcte des codes de sortie et signaux.

Le niveau de confiance global de l'audit est élevé pour les constats directement visibles dans le code et confirmé par le lint. Il reste moyen pour les risques dépendants du comportement réel de Claude Code, notamment les en-têtes personnalisés et les routes HTTP effectivement appelées pendant une session proxifiée.
