# 🤖 Kanbot — taskboard multiagente

Trabalho final de Estrutura de Dados. Quadro de tarefas (estilo kanban) em que três agentes
simulados dividem as tarefas do backlog:

| Agente | Marca | Pensamento (inicial) | Ferramentas (iniciais) |
|---|---|---|---|
| **GPTinho** | OpenAI | 🧠 Normal | 💻 Código, 🖼️ Imagem, ✍️ Escrita |
| **Gemininho** | Gemini | ⚡ Rápido | 🔍 Busca, 🖼️ Imagem, 📄 Arquivos |
| **Claudin** | Claude | 🔮 Profundo | 💻 Código, ✍️ Escrita, 📄 Arquivos |

Os logos são ícones simplificados desenhados em SVG para dar identidade visual, e não os arquivos oficiais.
Os agentes são **simulados por regras** (não usam IA nem API), e o foco do trabalho é a estrutura de dados.

- **Linguagem:** JavaScript (HTML + CSS + JS), sem bibliotecas externas
- **Integrantes:** _preencher com os nomes completos do grupo_

## Como executar

**Opção 1 (mais simples):** baixe o projeto e abra o arquivo `index.html` no navegador (duplo clique).
Não precisa instalar nada nem ter internet.

**Opção 2:** acesse a versão online: https://bressaout.github.io/kanbot/

**Testes pelo terminal (opcional, precisa do Node.js):**

```
node js/testes.js
```

Os mesmos testes também rodam dentro do sistema, na seção **🧪 Testes**.

## Como usar

1. Digite uma tarefa e, se quiser, marque em **Precisa de:** as ferramentas que o agente precisa ter. Clique em **Adicionar** (o código é gerado sozinho; o "Código manual" é opcional).
2. **Dar tarefa a um agente:** a primeira tarefa da fila (⏳ *Esperando*) vai para o primeiro agente livre. **Se o agente não tiver alguma ferramenta exigida, a tarefa falha** e vai para a coluna 🏁 *Finalizadas* com o estado 💥 *Falhou*, e o agente continua livre.
3. A tarefa lembra **quem já falhou nela**: ao tentar de novo, ela vai para outro agente. Se só o agente que falhou estiver livre, ela espera na fila (a menos que ele tenha ganhado a ferramenta no ⚙️). Numa tarefa que falhou, depois de configurar as ferramentas do agente, use **🔁 Tentar de novo** (ela volta para o final da fila).
4. **✅ Concluir** libera o agente. **💀 Matar** cancela a tarefa (🛑 *Cancelada*, em vermelho) e também libera o agente. Os três finais (✅ Feito, 🛑 Cancelada e 💥 Falhou) aparecem na mesma coluna *Finalizadas*, na ordem em que terminaram.
5. **Modo automático:** um timer faz os agentes pegarem tarefas da fila sozinhos e concluírem depois de alguns segundos (a barra mostra o progresso). O **nível de pensamento** define o tempo: ⚡ Rápido 2–4 s, 🧠 Normal 3–7 s, 🔮 Profundo 6–10 s. O nível também muda o visual do cartão do agente.
6. **↩️ Desfazer** desfaz o último movimento (pegar, falhar, concluir, matar ou tentar de novo). Ao lado do botão aparece qual seria o movimento desfeito (topo da pilha).
7. Clique na **⚙️** no canto de cada agente para abrir o popup e mudar o nível de pensamento e as ferramentas dele.
8. **🔎 Buscar tarefa pelo código** (no topo da tela): a busca percorre a árvore binária e mostra o caminho. O resultado aparece como cartão da tarefa, com os mesmos botões do quadro (Concluir, Matar, Tentar de novo), então dá para agir na tarefa direto pela busca.
9. Nas seções fechadas embaixo: **🌳 Árvore dos códigos** (desenho com o caminho da última busca), **📚 Pilha do desfazer**, **📜 Histórico** e **🧪 Testes**.

Cores: tarefa esperando é amarela, em andamento fica na cor do agente (azul, roxo ou laranja), concluída é verde,
cancelada é vermelha e falha é cinza.

## Estruturas de dados

| Funcionalidade | Estrutura | Por que essa estrutura |
|---|---|---|
| Colunas do quadro (fazendo, feitas, canceladas, falhadas) e histórico de eventos | **Lista** (`Array`) | Guarda a sequência e permite listar tudo |
| Acessar tarefa pelo código e agente pelo código | **Dicionário** (`Map`) | Liga o código diretamente aos dados |
| Backlog: tarefas atendidas por ordem de chegada | **Fila** (FIFO) | A primeira tarefa criada deve ser a primeira entregue a um agente |
| Desfazer movimentações do quadro | **Pilha** (LIFO) | A última movimentação deve ser a primeira desfeita |
| Buscar tarefa por código; checar código repetido ao criar; localizar a tarefa em Concluir, Matar e Tentar de novo | **Árvore binária de busca** | Cada comparação descarta metade da árvore, sem varrer tudo |

### Operações implementadas (`js/estruturas.js`)

- **Pilha:** `empilhar`, `desempilhar`, `topo` (consulta sem remover)
- **Fila:** `enfileirar` (no final), `desenfileirar` (primeiro), `primeiro` (consulta sem remover).
  Duas operações de apoio, usadas só ao desfazer: `devolverAoInicio` e `remover`
- **Árvore:** `inserir` (devolve o caminho percorrido), `buscar` (devolve o caminho percorrido), `emOrdem`

### Validações

Título obrigatório e com limite de tamanho, código inválido ou acima de 999999, **código repetido (rejeitado com
mensagem)**, ferramenta ou nível inválido, busca por código vazio/inválido/inexistente, concluir ou
cancelar tarefa inexistente ou fora de andamento, tentar de novo uma tarefa que não falhou,
todos os agentes ocupados, fila vazia e pilha vazia.

## Organização do código

```
index.html        telas
css/estilo.css    aparência
js/estruturas.js  Pilha, Fila e Árvore Binária de Busca
js/sistema.js     regras do Kanbot (liga as estruturas)
js/app.js         ligação entre as telas e as regras
js/testes.js      testes automáticos (60 casos)
```

## Uso de IA

Uso de ferramenta de IA (Claude): _descrever aqui em quais partes ajudou e o que o grupo conferiu e adaptou_.
