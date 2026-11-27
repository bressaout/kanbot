/*
 * testes.js
 * Testes automáticos. Rodam na aba "Testes" do sistema ou no terminal:
 *     node js/testes.js
 */

function _dependenciasTestes() {
  if (typeof module !== "undefined" && module.exports) {
    return { ...require("./estruturas.js"), ...require("./sistema.js") };
  }
  return { ErroValidacao, Pilha, Fila, ArvoreBinariaBusca, Sistema, STATUS };
}

function executarTestes() {
  const { ErroValidacao, Pilha, Fila, ArvoreBinariaBusca, Sistema, STATUS } = _dependenciasTestes();
  const resultados = [];

  function teste(nome, funcao) {
    try {
      const detalhe = funcao();
      resultados.push({ nome, ok: true, detalhe: detalhe || "" });
    } catch (e) {
      resultados.push({ nome, ok: false, detalhe: e.message });
    }
  }
  function igual(obtido, esperado, descricao) {
    const a = JSON.stringify(obtido);
    const b = JSON.stringify(esperado);
    if (a !== b) throw new Error(`${descricao}: esperado ${b}, obtido ${a}`);
  }
  function deveFalhar(funcao, trecho) {
    try {
      funcao();
    } catch (e) {
      if (!(e instanceof ErroValidacao)) throw e;
      if (trecho && !e.message.includes(trecho)) {
        throw new Error(`Mensagem inesperada: "${e.message}"`);
      }
      return e.message;
    }
    throw new Error("Era esperado um erro, mas nada aconteceu.");
  }

  /* ---------- Pilha (LIFO) ---------- */
  teste("Pilha: empilhar 1,2,3 e retirar sai 3,2,1 (LIFO)", () => {
    const p = new Pilha();
    p.empilhar(1); p.empilhar(2); p.empilhar(3);
    const saida = [p.desempilhar(), p.desempilhar(), p.desempilhar()];
    igual(saida, [3, 2, 1], "ordem de saída");
    return "Saída: 3, 2, 1";
  });
  teste("Pilha: topo() consulta sem remover", () => {
    const p = new Pilha();
    p.empilhar("A"); p.empilhar("B");
    igual(p.topo(), "B", "topo");
    igual(p.tamanho(), 2, "tamanho após consultar");
    return "Topo = B, tamanho continua 2";
  });
  teste("Pilha vazia: desempilhar mostra mensagem clara", () =>
    deveFalhar(() => new Pilha().desempilhar(), "vazia"));
  teste("Pilha vazia: topo mostra mensagem clara", () =>
    deveFalhar(() => new Pilha().topo(), "vazia"));

  /* ---------- Fila (FIFO) ---------- */
  teste("Fila: enfileirar 1,2,3 e retirar sai 1,2,3 (FIFO)", () => {
    const f = new Fila();
    f.enfileirar(1); f.enfileirar(2); f.enfileirar(3);
    const saida = [f.desenfileirar(), f.desenfileirar(), f.desenfileirar()];
    igual(saida, [1, 2, 3], "ordem de saída");
    return "Saída: 1, 2, 3";
  });
  teste("Fila: primeiro() consulta sem remover", () => {
    const f = new Fila();
    f.enfileirar("A"); f.enfileirar("B");
    igual(f.primeiro(), "A", "primeiro");
    igual(f.tamanho(), 2, "tamanho após consultar");
    return "Próximo = A, tamanho continua 2";
  });
  teste("Fila: esvaziar e reutilizar funciona", () => {
    const f = new Fila();
    f.enfileirar(1); f.desenfileirar(); f.enfileirar(2);
    igual(f.primeiro(), 2, "primeiro");
    return "Fila reaproveitada corretamente";
  });
  teste("Fila: devolverAoInicio recoloca o elemento na frente", () => {
    const f = new Fila();
    f.enfileirar(1); f.enfileirar(2);
    const saiu = f.desenfileirar();
    f.devolverAoInicio(saiu);
    igual(f.paraLista(), [1, 2], "ordem após devolver");
    const vazia = new Fila();
    vazia.devolverAoInicio(9);
    igual(vazia.paraLista(), [9], "fila vazia + devolver");
    return "Fila voltou a ser 1, 2";
  });
  teste("Fila vazia: desenfileirar mostra mensagem clara", () =>
    deveFalhar(() => new Fila().desenfileirar(), "vazia"));
  teste("Fila vazia: primeiro mostra mensagem clara", () =>
    deveFalhar(() => new Fila().primeiro(), "vazia"));

  /* ---------- Árvore binária de busca ---------- */
  function arvoreExemplo() {
    const t = new ArvoreBinariaBusca();
    [50, 30, 70, 20, 40, 60, 80].forEach((c) => t.inserir(c));
    return t;
  }
  teste("Árvore: inserir 45 percorre 50 → 30 → 40 → 45", () => {
    const t = arvoreExemplo();
    const caminho = t.inserir(45);
    igual(caminho, [50, 30, 40, 45], "caminho da inserção");
    return "45 < 50 (esq), 45 > 30 (dir), 45 > 40 (dir): vira filho direito de 40";
  });
  teste("Árvore: buscar 60 existente percorre 50 → 70 → 60", () => {
    const r = arvoreExemplo().buscar(60);
    igual(r, { encontrado: true, caminho: [50, 70, 60] }, "busca");
    return "Caminho: 50 → 70 → 60 (3 comparações em vez de varrer tudo)";
  });
  teste("Árvore: buscar 55 inexistente termina sem achar", () => {
    const r = arvoreExemplo().buscar(55);
    igual(r, { encontrado: false, caminho: [50, 70, 60] }, "busca");
    return "Caminho: 50 → 70 → 60 → (vazio)";
  });
  teste("Árvore: código repetido é rejeitado", () =>
    deveFalhar(() => arvoreExemplo().inserir(30), "já existe"));
  teste("Árvore: em-ordem devolve códigos crescentes", () => {
    const t = arvoreExemplo();
    igual(t.emOrdem(), [20, 30, 40, 50, 60, 70, 80], "em-ordem");
    return "20, 30, 40, 50, 60, 70, 80";
  });
  teste("Árvore vazia: buscar não acha e não quebra", () => {
    const r = new ArvoreBinariaBusca().buscar(1);
    igual(r, { encontrado: false, caminho: [] }, "busca");
  });

  /* ---------- Sistema: tarefas ---------- */
  teste("Sistema: tarefa criada vai para dicionário, árvore e fim da fila", () => {
    const s = new Sistema();
    const { tarefa } = s.criarTarefa("Pesquisar tema");
    igual(tarefa.status, STATUS.FILA, "status");
    igual(s.tarefas.has(tarefa.codigo), true, "dicionário");
    igual(s.arvoreCodigos.tamanho(), 1, "árvore");
    igual(s.backlog.paraLista(), [tarefa.codigo], "fila");
    return `Tarefa #${tarefa.codigo} criada`;
  });
  teste("Sistema: título vazio ou só com espaços é rejeitado", () => {
    const s = new Sistema();
    deveFalhar(() => s.criarTarefa(""), "obrigatório");
    deveFalhar(() => s.criarTarefa("    "), "obrigatório");
  });
  teste("Sistema: título longo demais é rejeitado", () =>
    deveFalhar(() => new Sistema().criarTarefa("x".repeat(61)), "no máximo"));
  teste("Sistema: código repetido é rejeitado", () => {
    const s = new Sistema();
    s.criarTarefa("A", "500");
    return deveFalhar(() => s.criarTarefa("B", "500"), "já está em uso");
  });
  teste("Sistema: código inválido (texto/negativo/zero) é rejeitado", () => {
    const s = new Sistema();
    deveFalhar(() => s.criarTarefa("A", "abc"), "inteiro positivo");
    deveFalhar(() => s.criarTarefa("A", "-5"), "inteiro positivo");
    deveFalhar(() => s.criarTarefa("A", "0"), "inteiro positivo");
  });
  teste("Sistema: código acima de 999999 é rejeitado e 999999 é aceito", () => {
    const s = new Sistema();
    deveFalhar(() => s.criarTarefa("A", "1000000"), "até 999999");
    deveFalhar(() => s.criarTarefa("A", "99999999999999999999"), "até 999999");
    igual(s.criarTarefa("B", "999999").tarefa.codigo, 999999, "código no limite");
  });
  teste("Sistema: códigos automáticos não colidem com os digitados", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101");
    const { tarefa } = s.criarTarefa("B");
    igual(tarefa.codigo, 102, "código automático");
  });

  /* ---------- Sistema: fila e agentes ---------- */
  function sistemaComQuatroTarefas() {
    const s = new Sistema();
    ["T1", "T2", "T3", "T4"].forEach((t, i) => s.criarTarefa(t, String(101 + i)));
    return s;
  }
  teste("Fila: tarefas vão para os agentes na ordem de chegada (FIFO)", () => {
    const s = sistemaComQuatroTarefas();
    igual(s.proximaDoBacklog().codigo, 101, "próxima sem remover");
    igual(s.backlog.tamanho(), 4, "tamanho após consultar");
    const a = s.proximoPasso(), b = s.proximoPasso(), c = s.proximoPasso();
    igual([a.tarefa.codigo, b.tarefa.codigo, c.tarefa.codigo], [101, 102, 103], "ordem das tarefas");
    igual([a.agente.nome, b.agente.nome, c.agente.nome], ["GPTinho", "Gemininho", "Claudin"], "agentes");
    return "#101→GPTinho, #102→Gemininho, #103→Claudin";
  });
  teste("Sistema: com todos os agentes ocupados a tarefa continua na fila", () => {
    const s = sistemaComQuatroTarefas();
    s.proximoPasso(); s.proximoPasso(); s.proximoPasso();
    deveFalhar(() => s.proximoPasso(), "ocupados");
    igual(s.backlog.paraLista(), [104], "fila");
  });
  teste("Sistema: fila vazia mostra mensagem clara ao rodar o próximo passo", () =>
    deveFalhar(() => new Sistema().proximoPasso(), "vazia"));
  teste("Sistema: concluir libera o agente e ele pega a próxima da fila", () => {
    const s = sistemaComQuatroTarefas();
    s.proximoPasso(); s.proximoPasso(); s.proximoPasso();
    s.concluirTarefa(101);
    const { tarefa, agente } = s.proximoPasso();
    igual(tarefa.codigo, 104, "tarefa");
    igual(agente.nome, "GPTinho", "agente");
    igual(s.agentes.get("A1").concluidas, 1, "concluídas do GPTinho");
    return "GPTinho concluiu #101 e pegou #104";
  });
  teste("Sistema: concluir tarefa inexistente ou fora de andamento é rejeitado", () => {
    const s = sistemaComQuatroTarefas();
    deveFalhar(() => s.concluirTarefa(999), "não existe");
    deveFalhar(() => s.concluirTarefa(101), "não está em andamento");
    s.proximoPasso(); s.concluirTarefa(101);
    deveFalhar(() => s.concluirTarefa(101), "não está em andamento");
  });

  /* ---------- Fila: remover elemento (usado ao desfazer) ---------- */
  teste("Fila: remover tira um elemento do meio, do fim e do início", () => {
    const f = new Fila();
    [1, 2, 3, 4].forEach((x) => f.enfileirar(x));
    igual(f.remover(3), true, "remover do meio");
    igual(f.remover(4), true, "remover do fim");
    igual(f.remover(1), true, "remover do início");
    igual(f.remover(99), false, "remover inexistente");
    igual(f.paraLista(), [2], "fila final");
    f.enfileirar(5);
    igual(f.paraLista(), [2, 5], "enfileirar após remover o fim");
  });

  /* ---------- Sistema: ferramentas, níveis e requisitos ---------- */
  teste("Requisitos: agente com todas as ferramentas executa a tarefa", () => {
    const s = new Sistema();
    s.criarTarefa("Gerar código", "101", ["codigo"]); // GPTinho tem 💻
    const r = s.proximoPasso();
    igual(r.falhou, false, "falhou");
    igual(r.tarefa.status, STATUS.FAZENDO, "status");
  });
  teste("Requisitos: agente sem a ferramenta faz a tarefa FALHAR e continua livre", () => {
    const s = new Sistema();
    s.criarTarefa("Pesquisar na web", "101", ["busca"]); // GPTinho não tem 🔍
    const r = s.proximoPasso();
    igual(r.falhou, true, "falhou");
    igual(r.faltando, ["busca"], "faltando");
    igual(r.tarefa.status, STATUS.FALHOU, "status");
    igual(s.falhadas, [101], "lista de falhadas");
    igual(s.agentes.get("A1").tarefa, null, "GPTinho continua livre");
    igual(s.fazendo, [], "ninguém fazendo");
    return "GPTinho não tem 🔍 Busca: tarefa #101 falhou";
  });
  teste("Requisitos: falta só uma entre várias ferramentas já falha", () => {
    const s = new Sistema();
    s.criarTarefa("Mista", "101", ["codigo", "busca"]); // GPTinho tem 💻 mas não 🔍
    igual(s.proximoPasso().faltando, ["busca"], "faltando");
  });
  teste("Requisitos: ferramenta desconhecida na tarefa é rejeitada", () =>
    deveFalhar(() => new Sistema().criarTarefa("X", "", ["voar"]), "desconhecida"));
  teste("Configurar: dar a ferramenta ao agente faz a tarefa passar", () => {
    const s = new Sistema();
    s.configurarAgente("A1", "normal", ["codigo", "busca"]);
    s.criarTarefa("Pesquisar", "101", ["busca"]);
    igual(s.proximoPasso().falhou, false, "falhou");
  });
  teste("Configurar: nível, agente e ferramenta inválidos são rejeitados", () => {
    const s = new Sistema();
    deveFalhar(() => s.configurarAgente("A9", "normal", []), "não existe");
    deveFalhar(() => s.configurarAgente("A1", "genial", []), "inválido");
    deveFalhar(() => s.configurarAgente("A1", "normal", ["voar"]), "desconhecida");
  });
  teste("Níveis: quanto mais fundo o pensamento, maior a faixa de duração", () => {
    const s = new Sistema();
    s.configurarAgente("A1", "rapido", []);
    s.configurarAgente("A2", "profundo", []);
    for (let i = 0; i < 50; i++) {
      const rapido = s.sortearDuracao("A1");
      const fundo = s.sortearDuracao("A2");
      if (rapido < 2 || rapido > 4) throw new Error(`Rápido fora da faixa: ${rapido}`);
      if (fundo < 6 || fundo > 10) throw new Error(`Profundo fora da faixa: ${fundo}`);
    }
    return "Rápido: 2–4 s · Profundo: 6–10 s";
  });
  teste("Falhou: desfazer devolve a tarefa ao início da fila", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101", ["busca"]); s.criarTarefa("B", "102");
    s.proximoPasso(); // #101 falha
    const d = s.desfazer();
    igual(d.acao.tipo, "falhar", "ação desfeita");
    igual(s.backlog.paraLista(), [101, 102], "fila");
    igual(s.tarefas.get(101).status, STATUS.FILA, "status");
    igual(s.falhadas, [], "lista de falhadas");
  });
  teste("Falhou: tentar de novo vai para o final da fila e desfazer volta a Falhou", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101", ["busca"]); s.criarTarefa("B", "102");
    s.proximoPasso(); // #101 falha
    s.tentarDeNovo(101);
    igual(s.backlog.paraLista(), [102, 101], "fila após tentar de novo");
    igual(s.falhadas, [], "falhadas");
    s.criarTarefa("C", "103"); // chega depois, antes de desfazer
    const d = s.desfazer();
    igual(d.acao.tipo, "reenfileirar", "ação desfeita");
    igual(s.backlog.paraLista(), [102, 103], "101 saiu da fila, 103 ficou");
    igual(s.tarefas.get(101).status, STATUS.FALHOU, "status");
    igual(s.tarefas.get(101).faltando, ["busca"], "faltando restaurado");
    igual(s.falhadas, [101], "falhadas");
  });
  teste("Falhou: só dá para tentar de novo tarefa que falhou", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101");
    deveFalhar(() => s.tentarDeNovo(101), "falhou");
    deveFalhar(() => s.tentarDeNovo(999), "não existe");
  });
  teste("Falhou: tarefa que falhou não pode ser concluída nem cancelada", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101", ["busca"]); s.proximoPasso();
    deveFalhar(() => s.concluirTarefa(101), "não está em andamento");
    deveFalhar(() => s.cancelarTarefa(101), "em andamento");
  });

  teste("Finalizadas: reúne feitas, canceladas e falhadas na ordem em que terminaram", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101", ["busca"]); // vai falhar no GPTinho
    s.criarTarefa("B", "102");
    s.criarTarefa("C", "103");
    s.proximoPasso(); // #101 falha (1º a finalizar)
    s.proximoPasso(); // GPTinho pega #102
    s.proximoPasso(); // Gemininho pega #103
    s.cancelarTarefa(103); // #103 cancelada (2ª)
    s.concluirTarefa(102); // #102 feita (3ª)
    igual(s.finalizadas().map((t) => t.codigo + ":" + t.status),
      ["101:Falhou", "103:Cancelada", "102:Feito"], "ordem e estados");
    return "Falhou → Cancelada → Feito";
  });

  /* ---------- Tentar de novo: a tarefa não repete o agente que falhou ---------- */
  teste("Tentar de novo: a tarefa vai para outro agente, não repete o que falhou", () => {
    const s = new Sistema();
    s.criarTarefa("Pesquisar", "101", ["busca"]);
    const primeira = s.proximoPasso(); // GPTinho (não tem busca) falha
    igual(primeira.agente.nome + ":" + primeira.falhou, "GPTinho:true", "1ª tentativa");
    s.tentarDeNovo(101);
    const segunda = s.proximoPasso(); // GPTinho continua livre, mas é pulado
    igual(segunda.agente.nome, "Gemininho", "2ª tentativa");
    igual(segunda.falhou, false, "falhou");
    return "GPTinho falhou, depois o Gemininho (que tem 🔍) fez";
  });
  function sistemaComSoOAgenteQueFalhouLivre() {
    const s = new Sistema();
    s.criarTarefa("A", "102"); s.criarTarefa("B", "103");
    s.criarTarefa("Pesquisar", "101", ["busca"]);
    s.proximoPasso(); // 102 -> GPTinho
    s.proximoPasso(); // 103 -> Gemininho
    s.proximoPasso(); // 101 -> Claudin (não tem busca): falha
    s.tentarDeNovo(101);
    return s; // só o Claudin está livre, e ele já falhou na 101
  }
  teste("Tentar de novo: se só o agente que falhou está livre, a tarefa espera", () => {
    const s = sistemaComSoOAgenteQueFalhouLivre();
    igual(s.podeDarProximoPasso(), false, "pode dar passo");
    deveFalhar(() => s.proximoPasso(), "já falharam");
    igual(s.backlog.paraLista(), [101], "a tarefa continua na fila");
    s.concluirTarefa(103); // o Gemininho (tem busca) fica livre
    igual(s.podeDarProximoPasso(), true, "pode dar passo");
    const r = s.proximoPasso();
    igual(r.agente.nome + ":" + r.falhou, "Gemininho:false", "quem pegou");
    return "Esperou o Gemininho ficar livre";
  });
  teste("Tentar de novo: agente que falhou volta a ser elegível depois de ganhar a ferramenta", () => {
    const s = sistemaComSoOAgenteQueFalhouLivre();
    igual(s.podeDarProximoPasso(), false, "antes de configurar");
    s.configurarAgente("A3", "profundo", ["codigo", "escrita", "arquivos", "busca"]);
    igual(s.podeDarProximoPasso(), true, "depois de configurar");
    const r = s.proximoPasso();
    igual(r.agente.nome + ":" + r.falhou, "Claudin:false", "quem pegou");
  });
  teste("Tentar de novo: desfazer uma falha tira o agente da lista de quem falhou", () => {
    const s = new Sistema();
    s.criarTarefa("Pesquisar", "101", ["busca"]);
    s.proximoPasso(); // GPTinho falha
    igual(s.tarefas.get(101).falharam, ["A1"], "depois de falhar");
    s.desfazer();
    igual(s.tarefas.get(101).falharam, [], "depois de desfazer");
    igual(s.proximoPasso().agente.nome, "GPTinho", "volta a ser o primeiro livre");
  });

  /* ---------- A árvore participa das funcionalidades (não é só desenho) ---------- */
  function sistemaComEspiaNaArvore() {
    const s = new Sistema();
    const espiao = { buscas: 0 };
    const original = s.arvoreCodigos.buscar.bind(s.arvoreCodigos);
    s.arvoreCodigos.buscar = (codigo) => { espiao.buscas++; return original(codigo); };
    return { s, espiao };
  }
  teste("Árvore: criar tarefa consulta a árvore para validar o código", () => {
    const { s, espiao } = sistemaComEspiaNaArvore();
    s.criarTarefa("A", "101");
    igual(espiao.buscas > 0, true, "a árvore foi consultada");
    deveFalhar(() => s.criarTarefa("B", "101"), "já está em uso");
    return "Código repetido detectado pela busca na árvore";
  });
  teste("Árvore: concluir, cancelar e tentar de novo localizam a tarefa pela árvore", () => {
    const { s, espiao } = sistemaComEspiaNaArvore();
    s.criarTarefa("A", "101"); s.criarTarefa("B", "102", ["codigo"]); s.criarTarefa("C", "103");
    s.proximoPasso(); // #101 com o GPTinho
    s.proximoPasso(); // #102 falha (o Gemininho, primeiro livre, não tem código)
    s.proximoPasso(); // #103 com o Gemininho
    let antes = espiao.buscas;
    s.concluirTarefa(101);
    igual(espiao.buscas > antes, true, "concluir consultou a árvore");
    antes = espiao.buscas;
    s.cancelarTarefa(103);
    igual(espiao.buscas > antes, true, "cancelar consultou a árvore");
    antes = espiao.buscas;
    s.tentarDeNovo(102);
    igual(espiao.buscas > antes, true, "tentar de novo consultou a árvore");
  });
  teste("Árvore: código que não está na árvore não é localizado pelas ações", () => {
    const s = new Sistema();
    deveFalhar(() => s.concluirTarefa(555), "não existe");
    deveFalhar(() => s.cancelarTarefa("abc"), "não existe");
    deveFalhar(() => s.tentarDeNovo(1), "não existe");
  });

  /* ---------- Sistema: cancelar ---------- */
  teste("Cancelar: tarefa em andamento vira Cancelada e o agente fica livre", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101");
    s.proximoPasso();
    const { tarefa, agente } = s.cancelarTarefa(101);
    igual(tarefa.status, STATUS.CANCELADA, "status");
    igual(agente.tarefa, null, "agente livre");
    igual(s.fazendo, [], "lista fazendo");
    igual(s.canceladas, [101], "lista canceladas");
    return "#101 cancelada, GPTinho livre";
  });
  teste("Cancelar: tarefa na fila, feita, cancelada ou inexistente é rejeitada", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101"); s.criarTarefa("B", "102");
    deveFalhar(() => s.cancelarTarefa(101), "em andamento"); // ainda na fila
    s.proximoPasso(); s.concluirTarefa(101);
    deveFalhar(() => s.cancelarTarefa(101), "em andamento"); // feita
    s.proximoPasso(); s.cancelarTarefa(102);
    deveFalhar(() => s.cancelarTarefa(102), "em andamento"); // já cancelada
    deveFalhar(() => s.cancelarTarefa(999), "não existe");
  });
  teste("Cancelar: tarefa cancelada não pode ser concluída", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101"); s.proximoPasso(); s.cancelarTarefa(101);
    deveFalhar(() => s.concluirTarefa(101), "não está em andamento");
  });
  teste("Cancelar: desfazer devolve a tarefa ao mesmo agente", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101"); s.proximoPasso(); s.cancelarTarefa(101);
    const d = s.desfazer();
    igual(d.acao.tipo, "cancelar", "ação desfeita");
    igual(s.tarefas.get(101).status, STATUS.FAZENDO, "status");
    igual(s.agentes.get("A1").tarefa, 101, "GPTinho voltou a trabalhar");
    igual(s.canceladas, [], "lista canceladas");
    igual(s.fazendo, [101], "lista fazendo");
  });

  /* ---------- Sistema: pilha (desfazer) ---------- */
  teste("Pilha: desfazer sai na ordem inversa e restaura quadro, agentes e fila", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101"); s.criarTarefa("B", "102");
    s.proximoPasso(); // GPTinho pega 101
    s.proximoPasso(); // Gemininho pega 102
    s.concluirTarefa(101); // GPTinho conclui 101
    const d1 = s.desfazer(); // desfaz concluir 101
    igual(d1.acao.tipo + d1.acao.codigo, "concluir101", "1º desfeito");
    igual(s.tarefas.get(101).status, STATUS.FAZENDO, "101 voltou a Fazendo");
    igual(s.agentes.get("A1").tarefa, 101, "GPTinho voltou a trabalhar no 101");
    const d2 = s.desfazer(); // desfaz atribuir 102
    igual(d2.acao.tipo + d2.acao.codigo, "atribuir102", "2º desfeito");
    igual(s.backlog.paraLista(), [102], "102 voltou à fila");
    const d3 = s.desfazer(); // desfaz atribuir 101
    igual(d3.acao.tipo + d3.acao.codigo, "atribuir101", "3º desfeito");
    igual(s.backlog.paraLista(), [101, 102], "fila na ordem original");
    igual(s.fazendo, [], "ninguém fazendo");
    igual(s.agentes.get("A1").tarefa, null, "GPTinho livre");
    return "Desfeitos: concluir #101, atribuir #102, atribuir #101";
  });
  teste("Pilha: topo da pilha consulta sem remover", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101");
    s.proximoPasso();
    igual(s.topoDaPilha().codigo, 101, "topo");
    igual(s.pilhaDesfazer.tamanho(), 1, "tamanho após consultar");
  });
  teste("Pilha vazia: desfazer mostra mensagem clara", () =>
    deveFalhar(() => new Sistema().desfazer(), "vazia"));
  teste("Pilha vazia: consultar topo mostra mensagem clara", () =>
    deveFalhar(() => new Sistema().topoDaPilha(), "vazia"));
  teste("Histórico: desfazer também fica registrado", () => {
    const s = new Sistema();
    s.criarTarefa("A", "101"); s.proximoPasso(); s.desfazer();
    igual(s.historico.length, 3, "eventos");
    igual(s.historico[2].texto.startsWith("Desfeito"), true, "último evento");
  });

  /* ---------- Sistema: busca por código ---------- */
  teste("Busca: código existente usa a árvore e mostra o caminho", () => {
    const s = new Sistema();
    [50, 30, 70, 20].forEach((c) => s.criarTarefa("T" + c, String(c)));
    const r = s.buscarPorCodigo("20");
    igual(r.encontrado, true, "encontrado");
    igual(r.caminho, [50, 30, 20], "caminho");
    igual(r.tarefa.titulo, "T20", "tarefa");
    return "Caminho: 50 → 30 → 20";
  });
  teste("Busca: código inexistente informa que não achou", () => {
    const s = new Sistema();
    s.criarTarefa("A", "50");
    const r = s.buscarPorCodigo("99");
    igual(r.encontrado, false, "encontrado");
    igual(r.tarefa, null, "tarefa");
    return "Código 99 não encontrado";
  });
  teste("Busca: campo vazio ou inválido é rejeitado", () => {
    const s = new Sistema();
    deveFalhar(() => s.buscarPorCodigo(""), "obrigatório");
    deveFalhar(() => s.buscarPorCodigo("xyz"), "inteiro positivo");
  });

  return resultados;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { executarTestes };
  if (require.main === module) {
    const resultados = executarTestes();
    let falhas = 0;
    for (const r of resultados) {
      console.log(`${r.ok ? "OK    " : "FALHOU"} ${r.nome}${r.detalhe ? "  -> " + r.detalhe : ""}`);
      if (!r.ok) falhas++;
    }
    console.log(`\n${resultados.length - falhas}/${resultados.length} testes passaram.`);
    process.exit(falhas ? 1 : 0);
  }
}
