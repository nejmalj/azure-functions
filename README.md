# TP Azure Functions – Pipeline HTTP → Queue → Table Storage

Application serverless en TypeScript (Azure Functions v4) illustrant un pipeline découplé via des bindings Azure Storage.

---

## Architecture

```
Client HTTP
    │
    │  POST /api/httpTrigger1
    ▼
┌─────────────────────┐
│    httpTrigger1       │  HTTP Trigger
│  (Function 1)        │
└─────────┬───────────┘
          │
          │  output binding
          ▼
   ┌──────────────┐
   │ Queue Storage │  queue : "messages"
   └──────┬───────┘
          │
          │  trigger automatique
          ▼
┌──────────────────────────┐
│   storageQueueTrigger1    │  Queue Trigger
│      (Function 2)         │
└──────────┬───────────────┘
           │
           │  output binding
           ▼
   ┌──────────────┐
   │ Table Storage │  table : "messages"
   └──────────────┘
```

Les deux fonctions sont **indépendantes** : elles ne s'appellent jamais directement. La Queue Storage est le seul point de couplage.

---

## Rôle de chaque fonction

### `httpTrigger1` — [`src/functions/httpTrigger1.ts`](src/functions/httpTrigger1.ts)

| | |
|---|---|
| **Déclencheur** | HTTP POST `/api/httpTrigger1` |
| **Entrée** | Corps de la requête (JSON ou texte brut) |
| **Sortie** | Message publié dans la queue `messages` |
| **Réponse HTTP** | `202 Accepted` + payload reçu |

Extrait le corps de la requête et le publie dans la queue via un output binding. Aucune logique métier, aucun état.

### `storageQueueTrigger1` — [`src/functions/storageQueueTrigger1.ts`](src/functions/storageQueueTrigger1.ts)

| | |
|---|---|
| **Déclencheur** | Nouveau message dans la queue `messages` |
| **Entrée** | Message JSON dépilé automatiquement par Azure |
| **Sortie** | Entité écrite dans la table `messages` |

Lit le message, ajoute un `PartitionKey` (`"messages"`) et un `RowKey` (UUID v4), puis écrit l'entité dans Table Storage via un output binding.

---

## Prérequis

- [Node.js](https://nodejs.org/) v18+
- [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) v4
- [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) (émulateur de stockage local)

```bash
npm install -g azure-functions-core-tools@4
npm install -g azurite
```

---

## Lancer le projet en local

### 1. Installer les dépendances

```bash
npm install
```

### 2. Démarrer Azurite

Azurite émule Blob, Queue et Table Storage en local. Le lancer dans un terminal dédié :

```bash
azurite --location ./azurite-data
```

Azurite démarre sur trois ports :
- `10000` — Blob Storage
- `10001` — Queue Storage
- `10002` — Table Storage

### 3. Démarrer la function app

Dans un autre terminal :

```bash
npm start
```

Ce script compile le TypeScript (`tsc`) puis lance `func start`. Les fonctions disponibles s'affichent :

```
Functions:
    httpTrigger1:          [POST] http://localhost:7071/api/httpTrigger1
    storageQueueTrigger1: queueTrigger
```

### 4. Tester l'enchaînement

Envoyer une requête HTTP :

```bash
curl -X POST http://localhost:7071/api/httpTrigger1 \
  -H "Content-Type: application/json" \
  -d '{"user": "Alice", "action": "signup", "email": "alice@example.com"}'
```

Réponse attendue (`202 Accepted`) :

```json
{
  "status": "queued",
  "payload": {
    "user": "Alice",
    "action": "signup",
    "email": "alice@example.com"
  }
}
```

### 5. Vérifier les logs

Dans le terminal de `func start`, l'enchaînement complet apparaît en ~2 secondes :

```
Executing 'Functions.httpTrigger1'
Message queued: {"user":"Alice","action":"signup","email":"alice@example.com"}
Executed 'Functions.httpTrigger1' (Succeeded)

Executing 'Functions.storageQueueTrigger1'
Reason='New queue message detected on 'messages'.'
Queue trigger fired, raw item: { user: 'Alice', action: 'signup', email: 'alice@example.com' }
Written to Table Storage: {"PartitionKey":"messages","RowKey":"<uuid>","user":"Alice",...}
Executed 'Functions.storageQueueTrigger1' (Succeeded)
```

### 6. Inspecter le stockage (optionnel)

Utiliser [Azure Storage Explorer](https://azure.microsoft.com/products/storage/storage-explorer) et se connecter à l'émulateur local (`http://127.0.0.1:10001`, compte `devstoreaccount1`) pour visualiser :
- la queue `messages` (vide une fois le message consommé)
- la table `messages` avec les entités insérées

---

## Variables d'environnement

Définies dans [`local.settings.json`](local.settings.json) (non versionné en production) :

| Variable | Valeur locale | Rôle |
|---|---|---|
| `AzureWebJobsStorage` | `UseDevelopmentStorage=true` | Connexion vers Azurite |
| `FUNCTIONS_WORKER_RUNTIME` | `node` | Runtime Node.js |

En production, `AzureWebJobsStorage` est remplacé par la connection string du compte Azure Storage réel.
