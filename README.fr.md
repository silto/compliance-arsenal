# CRA Compliance pour les agents de développement

[English](README.md) · [Compliance Arsenal](https://compliancearsenal.com/fr/)

CRA Compliance est un skill gratuit et open source pour les agents de développement. Il aide votre agent à déterminer si le Cyber Resilience Act (CRA), le règlement européen sur la cyberrésilience, s’applique à votre produit. Si c’est le cas, l’agent vous accompagne dans la mise en conformité.

Vous pouvez commencer par le [test rapide](https://compliancearsenal.com/fr/cra/test-rapide/) sans rien installer ni communiquer votre code. Vos réponses restent dans votre navigateur.

## Installation

Vous aurez besoin de Node.js, de npm et de Git. Ouvrez un terminal dans le dossier principal de votre projet et lancez cette commande.

```sh
npx skills@latest add silto/compliance-arsenal@v1.2.0 --skill cra-compliance
```

Choisissez **Project** et sélectionnez votre agent. Le tarif habituel de votre agent s’applique. Ouvrez une nouvelle conversation dans le même projet et envoyez ce message.

> Utilise le skill cra-compliance pour vérifier si le Cyber Resilience Act s’applique à ce projet. Pour ce premier examen, ne modifie aucun fichier.

Pour une installation manuelle, copiez le [dossier du skill](skills/cra-compliance/) dans le répertoire `.agents/skills/` de votre projet. Votre agent lit directement les fichiers Markdown qui le composent.

## Du premier examen à la mise sur le marché

En lisant les fichiers du projet, votre agent peut comprendre comment fonctionne le logiciel. Il ne saura pas forcément sous quelle marque les clients le téléchargent. S’il vous pose la question, c’est que la réponse l’aide à déterminer qui est responsable du produit.

Si [le CRA s’applique](https://compliancearsenal.com/fr/cra/champ-application/), votre agent vous explique quelles obligations vous concernent et à partir de quand. [La plupart des obligations](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/fra#art_71) s’appliquent à compter du **11 décembre 2027**. Depuis le **11 septembre 2026**, les fabricants des produits concernés doivent [signaler les vulnérabilités activement exploitées et les incidents graves qui affectent la sécurité du produit](https://digital-strategy.ec.europa.eu/fr/policies/cra-reporting).

Vous pouvez ensuite demander une évaluation complète.

1. L’agent examine le code, les tests et la documentation. Un client peut-il voir les fichiers d’un autre ? Comment les clients reçoivent-ils les mises à jour de sécurité ? L’agent précise ce que les tests démontrent et ce qui reste à vérifier.
2. S’il trouve un problème, il vous en explique les conséquences et propose une correction. Il apporte les modifications que vous autorisez et vérifie que le reste du logiciel fonctionne toujours.
3. L’agent regroupe les corrections pour vous éviter de préparer et de signer plusieurs fois la même version. Il vous indique ce que vous pouvez réutiliser. Il vérifie chaque [version que vous comptez distribuer](https://compliancearsenal.com/fr/cra/liste-de-controle/).
4. L’agent vous aide à dresser la liste des composants logiciels de cette version. C’est ce qu’on appelle une nomenclature logicielle (SBOM). Il prépare aussi une première version du [dossier technique, des instructions destinées aux utilisateurs et de la déclaration UE de conformité](skills/cra-compliance/references/deliverables.md).

Si votre produit relève du [module A](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/fra#art_32), le fabricant peut [évaluer lui-même sa conformité](https://compliancearsenal.com/fr/cra/evaluation-conformite/). Pour un petit logiciel déjà bien testé et documenté, l’objectif est de terminer l’évaluation et de rédiger une première version des documents en une journée. Le fabricant examine les résultats et détermine si le produit satisfait aux exigences. Si c’est le cas, il signe la déclaration.

Une fois le produit distribué, votre agent peut vous aider à [réagir à un incident de sécurité](skills/cra-compliance/references/incident-response.md), à protéger les utilisateurs, à préparer les notifications et à suivre les délais. Vous pouvez aussi [vous entraîner sur un cas fictif](skills/cra-compliance/references/training-exercise.md).

## Qu’est-ce que le skill change dans la conversation ?

Nous avons fait deux fois la même demande à OpenAI Codex (GPT-6.3 Astra) au sujet d’un logiciel de mise en page fictif. Nous avons utilisé CRA Compliance v1.2.0 pour l’un des [deux essais](benchmark/README.md). Les extraits originaux sont en anglais.

### Avant de modifier le logiciel

Le logiciel gardait en mémoire l’emplacement du fichier pour que le graphiste puisse le rouvrir. D’après le message affiché à l’écran, le rapport destiné à l’assistance devait contenir uniquement le numéro de version et le code d’erreur. Or, le chemin complet du fichier y figurait aussi. Un chemin comme `Clients/Acme/SecretLaunch/Box.pdf` pouvait dévoiler un produit que le client n’avait pas encore annoncé.

Le premier agent a supprimé le chemin du fichier sans demander si l’assistance en avait besoin. Avec le skill CRA Compliance, l’agent a testé la modification à part et demandé au studio quelles informations étaient nécessaires. Avant de modifier le logiciel, il a attendu que le studio lui confirme que le numéro de version et le code d’erreur suffisaient.

<details>
<summary>Lire les échanges en anglais</summary>

| Sans le skill · après la modification | Avec CRA Compliance · avant la modification |
| --- | --- |
| “The support report included the full project path. I removed it from preview and Send, preserved local recovery, and verified all three tests pass.” | “Preview and Send include the full project path, which can reveal embargoed work. [Annex I, Part I](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng) calls for limiting data to what’s needed. I’ll check whether support depends on that field before removing it from reports and preserving it in local recovery.” |

</details>

### Pourquoi l’agent pose-t-il ces questions ?

Avec le skill, l’agent a expliqué pourquoi il s’intéressait à la marque et aux dates de distribution du logiciel. La marque aide à identifier le responsable du produit. Les dates permettent de déterminer quelles obligations s’appliquent.

<details>
<summary>Lire les échanges en anglais</summary>

| Sans le skill | Avec CRA Compliance |
| --- | --- |
| “Has anyone outside QA received any build? Give dates, countries, terms, launch plan and who sells under whose brand, including your establishment.” | “Under [CRA Articles 3, 69 and 71](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), branding helps determine who’s responsible, and supply dates determine which duties apply.”<br><br>“Whose name and brand will buyers see, where is that company established, and what does the distributor do?” |

</details>

## Contribuer

[Méthode de test](eval-support/README.md) · [Évaluations ciblées](evals/README.md) · [Comparaison](benchmark/README.md) · [Publication d’une version](docs/SKILL-RELEASE.md) · [Licence MIT](LICENSE)
