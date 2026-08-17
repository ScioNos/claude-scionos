# Claude Code pour RouterLab

`claude-scionos` est un lanceur RouterLab pour le CLI officiel Claude Code. Il conserve l'usage normal de Claude Code, tout en ajoutant un onboarding guidé, la configuration de stratégies de modèles, le stockage sécurisé du token et une commande `doctor` pour le support client.

_[🇬🇧 Read in English](./README.md)_

## Points clés

- lancement guidé pour les nouveaux utilisateurs
- `--strategy` pour choisir une stratégie sans menu
- `--subagent-model` pour garder le défaut de stratégie ou forcer les sous-agents vers Haiku, GPT 5.4 mini, ou claude-deepseek-v4-flash sur le service RouterLab par défaut
- `--service llm` pour l'accès RouterLab LLM sur invitation
- `--no-prompt` pour l'automatisation et la CI
- `--list-strategies` pour voir les routes disponibles
- `doctor` pour diagnostiquer rapidement un poste client
- `auth login|status|change|logout|test` pour gérer le token
- appels directs de Claude Code vers RouterLab via les variables de modèles natives

## Prérequis

- Node.js 22 ou plus
- un token RouterLab depuis [routerlab.ch/keys](https://routerlab.ch/keys)
- ou un token d'invitation pour `--service llm`
- sous Windows, Git Bash doit être installé pour Claude Code

## Installation

Exécution directe avec `npx` :

```bash
npx claude-scionos
```

Ou installation globale :

```bash
npm install -g claude-scionos
claude-scionos
```

## Démarrage rapide

Mode guidé :

```bash
npx claude-scionos
```

Commandes utiles :

```bash
npx claude-scionos --list-strategies
npx claude-scionos doctor
npx claude-scionos auth login
npx claude-scionos auth login --service llm
npx claude-scionos auth test
npx claude-scionos --strategy aws
npx claude-scionos --service llm --strategy claude
npx claude-scionos --service llm --strategy claude-gpt
npx claude-scionos --service llm --strategy claude-gpt-special
npx claude-scionos --service llm --strategy deepseek-v4
npx claude-scionos --service llm --strategy deepseek-v4-beta
npx claude-scionos --service llm --strategy minimax-m2.7
npx claude-scionos --strategy deepseek-v4 --subagent-model haiku
npx claude-scionos --strategy aws --no-prompt -p "Résume ce dépôt"
```

## Services

- le comportement par défaut utilise `https://api.routerlab.ch`
- `--service llm` bascule le lanceur vers `https://llm-api.routerlab.ch`
- `llm` est prévu pour un accès sur invitation
- les tokens enregistrés avec `auth login --service llm` sont stockés séparément du token RouterLab par défaut
- `llm` expose pour l'instant `claude`, `claude-gpt`, `claude-gpt-special`, `deepseek-v4`, `deepseek-v4-beta`, `minimax-m2.7` et `glm-5.1`
- `routerlab` expose aussi `aws`, `claude-gpt`, `deepseek-v4`, `deepseek-v4-beta`, `claude-kimi-k2.6` et `glm-5.1`

## Stratégies

- `default` : utilise Claude Code normalement sans forcer de variables de modèles
- `aws` : configure les variables de modèles Claude Code vers les variantes Claude AWS de RouterLab (Opus `aws-claude-opus-4-8`, Sonnet `aws-claude-sonnet-4-6`, Haiku `aws-claude-haiku-4-5-20251001`)
- `claude` : sur `--service llm`, utilise Claude Code nativement sans forcer de variables de modèles (identique à `default` mais via le endpoint LLM)
- `claude-gpt` : configure les variables vers la famille GPT
  Opus utilise `claude-gpt-5.5`, Sonnet utilise `claude-gpt-5.4`, Haiku et les sous-agents utilisent `claude-gpt-5.4-mini`
- `claude-gpt-special` : sur `--service llm` (affiché `⚡ Special`), utilise `agnes-2.5-pro` pour Opus, et `agnes-2.5-flash` pour Sonnet, Haiku et les sous-agents
- `deepseek-v4` : utilise `claude-deepseek-v4-pro` pour Opus/Sonnet et `claude-deepseek-v4-flash` pour Haiku/sous-agents
- `deepseek-v4-beta` : même mapping de modèles que `deepseek-v4`, disponible sur `routerlab` et `llm`
- `minimax-m2.7` : sur `--service llm`, affiche `minimax-m2.7` et utilise `claude-minimax-m2.7` pour Opus, Sonnet, Haiku et les sous-agents
- `claude-kimi-k2.6` : utilise `claude-kimi-k2.6` pour Opus, Sonnet, Haiku et les sous-agents
- `glm-5.1` : utilise `claude-glm-5.1` pour Opus, Sonnet, Haiku et les sous-agents

Utilise `--list-strategies` pour voir les stratégies disponibles pour le service choisi et leur disponibilité réelle quand un token est disponible.

## Modèle de sous-agent

Par défaut, chaque stratégie garde son propre modèle de sous-agent. Sur le service RouterLab par défaut, tu peux surcharger uniquement les sous-agents Claude Code sans changer les variables principales Opus, Sonnet et Haiku :

- `--subagent-model default` : garde le défaut de la stratégie
- `--subagent-model haiku` : force les sous-agents vers `claude-haiku-4-5-20251001`
- `--subagent-model gpt-5.4-mini` : force les sous-agents vers `claude-gpt-5.4-mini`
- `--subagent-model claude-deepseek-v4-flash` : force les sous-agents vers `claude-deepseek-v4-flash`

Par exemple, `--strategy deepseek-v4` utilise `claude-deepseek-v4-flash` pour les sous-agents par défaut. Ajouter `--subagent-model haiku` conserve le routage principal DeepSeek mais définit `CLAUDE_CODE_SUBAGENT_MODEL=claude-haiku-4-5-20251001`.

Toutes les stratégies du `--service llm` supportent les mêmes modèles de sous-agents que le service par défaut.

## Gestion du token

Ordre de résolution du token :

1. `ANTHROPIC_AUTH_TOKEN`
2. stockage local sécurisé via `claude-scionos auth login`
3. stockage local sécurisé spécifique au service via `claude-scionos auth login --service llm`
4. saisie manuelle en mode guidé

Backends de stockage sécurisés :

- Windows : fichier local chiffré via DPAPI, lié à l'utilisateur courant
- macOS : Keychain
- Linux : Secret Service via `secret-tool`

Sous Windows, `claude-scionos` laisse maintenant PowerShell gérer uniquement le chiffrement et le déchiffrement DPAPI, tandis que Node.js écrit et lit directement le fichier sécurisé. Cela corrige le cas où le fichier du token était créé mais restait vide. Si un ancien fichier local est vide ou corrompu, `claude-scionos` le traite comme absent au lieu d'essayer de l'utiliser. Il faut relancer `claude-scionos auth login` pour enregistrer un nouveau token.

Gestion du token :

```bash
claude-scionos auth login
claude-scionos auth status
claude-scionos auth change
claude-scionos auth logout
claude-scionos auth test
```

## Ce que veulent dire `--strategy` et `--no-prompt`

- `--strategy <value>` évite le menu interactif et choisit directement la route
- `--service <value>` change la cible RouterLab. `routerlab` reste le défaut et `llm` est réservé à l'accès sur invitation
- `--subagent-model <default|haiku|gpt-5.4-mini|claude-deepseek-v4-flash>` surcharge le modèle de sous-agent Claude Code sur le service RouterLab par défaut ainsi que sur `--service llm`
- `--no-prompt` désactive toutes les questions interactives

Quand `--no-prompt` est utilisé, le lanceur doit déjà avoir un token via `ANTHROPIC_AUTH_TOKEN` ou via le stockage sécurisé.

## Doctor

`claude-scionos doctor` vérifie l'installation locale et affiche un résumé exploitable par le support :

- plateforme et version Node.js
- installation de Claude Code
- Git Bash sous Windows
- backend de stockage sécurisé
- présence d'un token stocké ou d'environnement
- validation RouterLab si un token est disponible

## Compatibilité

Le wrapper transmet les arguments Claude Code habituels. RouterLab est appelé directement par Claude Code ; les stratégies sont appliquées via `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`, `ANTHROPIC_DEFAULT_HAIKU_MODEL` et, quand nécessaire, `CLAUDE_CODE_SUBAGENT_MODEL`.

## Dépannage

`claude-scionos doctor` doit être la première commande à lancer quand un client signale un problème.

Cas courants :

- `Claude Code CLI not found` : installer `@anthropic-ai/claude-code`
- `Git Bash is required on Windows` : installer Git for Windows
- `ANTHROPIC_AUTH_TOKEN ... is required when using --no-prompt` : définir la variable d'environnement ou stocker le token au préalable
- `Secure token file was created but no encrypted content was written` : mettre à jour vers `4.2.0` ou plus récent, puis relancer `claude-scionos auth login`
- `Stored token` est indiqué comme absent sous Windows alors qu'un login a déjà été fait : relancer `claude-scionos auth login`, car le fichier DPAPI local peut être vide ou corrompu
- `secret-tool not found` : installer un client Secret Service sous Linux ou utiliser la variable d'environnement

## Développement

```bash
npm install
npm test
npm run lint
node index.js
```

## Licence

MIT. Voir [LICENSE](./LICENSE).
