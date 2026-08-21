# Claude Code pour RouterLab

`claude-scionos` est un lanceur RouterLab pour le CLI officiel Claude Code. Il conserve l'usage normal de Claude Code, tout en ajoutant un onboarding guidé, la configuration de stratégies de modèles, le stockage sécurisé du token et une commande `doctor` pour le support client.

_[🇬🇧 Read in English](./README.md)_

## Points clés

- lancement guidé pour les nouveaux utilisateurs
- `--strategy` pour choisir une stratégie sans menu
- `--subagent-model` pour garder le défaut de stratégie ou sélectionner un modèle de sous-agent spécifique
- `--service llm` pour l'accès RouterLab LLM sur invitation
- `--no-prompt` pour l'automatisation et la CI
- `--list-strategies` pour voir les routes disponibles
- `doctor` pour diagnostiquer rapidement un poste client
- `auth login|status|change|logout|test` pour gérer le token
- proxy local sécurisé transférant les requêtes de Claude Code vers RouterLab avec validation de modèle et isolation des identifiants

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
npx claude-scionos --service llm --strategy qwen3.8-max
npx claude-scionos --service llm --strategy deepseek
npx claude-scionos --strategy deepseek --subagent-model haiku
npx claude-scionos --strategy aws --no-prompt -p "Résume ce dépôt"
```

## Services

- le comportement par défaut utilise `https://api.routerlab.ch`
- `--service llm` bascule le lanceur vers `https://llm-api.routerlab.ch`
- `llm` est prévu pour un accès sur invitation
- les tokens enregistrés avec `auth login --service llm` sont stockés séparément du token RouterLab par défaut
- `llm` expose pour l'instant `claude`, `claude-gpt`, `qwen3.8-max`, `minimax-m3`, `grok-4.6`, `glm-5.2`, `kimi-k3` et `deepseek`
- `routerlab` expose `default`, `aws`, `claude-gpt`, `deepseek`, `kimi-k3`, `glm-5.2` et `minimax-m3`

## Stratégies

### RouterLab (Par défaut)
- `default` : Claude Native (Custom : `claude-fable-5`, Opus : `claude-opus-5`, Sonnet : `claude-sonnet-5`, Haiku : `claude-haiku-4-5`)
- `aws` : Claude via AWS (-50%) (`aws-claude-opus-5`, `aws-claude-sonnet-5`, `aws-claude-haiku-4-5`)
- `claude-gpt` : OpenAI GPT (`gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`)
- `deepseek` : DeepSeek V4 (`deepseek-v4-pro-0813`, `deepseek-v4-flash-0731`)
- `kimi-k3` : Kimi K3 (`kimi-k3`)
- `glm-5.2` : GLM 5.2 (`glm-5.2`)
- `minimax-m3` : MiniMax M3 (`minimax-m3`)

### RouterLab LLM (`--service llm`)
- `claude` : Claude LLM (`claude-fable-5`, `claude-opus-5`, `claude-sonnet-5`)
- `claude-gpt` : OpenAI GPT (`gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`)
- `qwen3.8-max` : Qwen 3.8 Max (`qwen3.8-max`)
- `minimax-m3` : MiniMax M3 (`minimax-m3`)
- `grok-4.6` : Grok 4.6 (`grok-4.6`)
- `glm-5.2` : GLM 5.2 (`glm-5.2`)
- `kimi-k3` : Kimi K3 (`kimi-k3`)
- `deepseek` : DeepSeek V4 (`deepseek-v4-pro-0813`, `deepseek-v4-flash-0731`)

Utilise `--list-strategies` pour voir les stratégies disponibles pour le service choisi et leur disponibilité réelle quand un token est disponible.

## Modèle de sous-agent

Par défaut, chaque stratégie configure son propre modèle de sous-agent par défaut. Tu peux surcharger uniquement les sous-agents Claude Code sans changer les variables principales Opus, Sonnet et Haiku :

- `--subagent-model default` : garde le défaut de la stratégie
- `--subagent-model claude-haiku-4-5` (ou alias `haiku`) : force les sous-agents vers `claude-haiku-4-5`
- `--subagent-model aws-claude-haiku-4-5` (RouterLab uniquement) : force les sous-agents vers `aws-claude-haiku-4-5`
- `--subagent-model deepseek-v4-flash-0731` (ou alias `flash`) : force les sous-agents vers `deepseek-v4-flash-0731`
- `--subagent-model gpt-5.6-luna` (ou alias `luna`) : force les sous-agents vers `gpt-5.6-luna`

## Gestion du token

Ordre de résolution du token :

1. Variables d'environnement du service (`ROUTERLAB_API_KEY`, `ROUTERLAB_LLM_API_KEY`, `ANTHROPIC_AUTH_TOKEN`)
2. Stockage local sécurisé via `claude-scionos auth login`
3. Stockage local sécurisé spécifique au service via `claude-scionos auth login --service llm`
4. Saisie manuelle en mode guidé

Backends de stockage sécurisés :

- Windows : fichier local chiffré via DPAPI, lié à l'utilisateur courant
- macOS : Keychain
- Linux : Secret Service via `secret-tool`

Gestion du token :

```bash
claude-scionos auth login
claude-scionos auth status
claude-scionos auth change
claude-scionos auth logout
claude-scionos auth test
```

## Options et Flags

- `--strategy <valeur>` : évite le menu interactif et choisit directement la route
- `--service <routerlab|llm>` : change la cible RouterLab (`routerlab` est le défaut, `llm` est sur invitation)
- `--subagent-model <modèle>` : surcharge le modèle de sous-agent Claude Code
- `--no-prompt` : désactive toutes les questions interactives
- `--list-strategies` : affiche les stratégies disponibles et leur état
- `--scionos-debug` : active les logs de diagnostic

## Doctor

`claude-scionos doctor` vérifie l'installation locale et affiche un résumé exploitable par le support :

- plateforme et version Node.js
- installation de Claude Code
- Git Bash sous Windows
- backend de stockage sécurisé
- présence d'un token stocké ou d'environnement
- validation de l'authentification auprès du service RouterLab ciblé
