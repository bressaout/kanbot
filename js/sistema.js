/*
 * sistema.js
 * Regras do Kanbot (taskboard multiagente), sem nada de tela.
 * Os agentes (GPTinho, Gemininho e Claudin) são simulados por regras: cada um tem
 * ferramentas e um nível de pensamento, e pega uma tarefa por vez.
 * Papel de cada estrutura de dados:
 *
 *   Lista (Array)     -> colunas do quadro (fazendo, feitas, canceladas, falhadas) e histórico
 *   Dicionário (Map)  -> código -> tarefa e código -> agente (acesso direto aos dados)
 *   Fila              -> backlog: tarefas esperando, atendidas por ordem de chegada
 *   Pilha             -> movimentações do quadro, para desfazer a última primeiro
 *   Árvore binária    -> índice dos códigos das tarefas: busca por código, validação de
 *                        código repetido e localização da tarefa em concluir/cancelar/tentar de novo
 */

function _dependenciasSistema() {
  if (typeof module !== "undefined" && module.exports) {
    return require("./estruturas.js");
  }
  return { ErroValidacao, Pilha, Fila, ArvoreBinariaBusca };
}

const STATUS = {
  FILA: "Na fila",
  FAZENDO: "Fazendo",
  FEITO: "Feito",
  CANCELADA: "Cancelada",
  FALHOU: "Falhou",
};

/** Ferramentas que um agente pode ter e que uma tarefa pode exigir. */
const FERRAMENTAS = {
  busca: { emoji: "🔍", nome: "Busca" },
  codigo: { emoji: "💻", nome: "Código" },
  imagem: { emoji: "🖼️", nome: "Imagem" },
  arquivos: { emoji: "📄", nome: "Arquivos" },
  escrita: { emoji: "✍️", nome: "Escrita" },
};

/** Nível de pensamento: quanto mais fundo, mais devagar (segundos por tarefa no modo automático). */
const NIVEIS = {
  rapido: { emoji: "⚡", nome: "Rápido", min: 2, max: 4 },
  normal: { emoji: "🧠", nome: "Normal", min: 3, max: 7 },
  profundo: { emoji: "🔮", nome: "Profundo", min: 6, max: 10 },
};

const AGENTES_INICIAIS = [
  { codigo: "A1", nome: "GPTinho", marca: "openai", nivel: "normal", ferramentas: ["codigo", "imagem", "escrita"] },
  { codigo: "A2", nome: "Gemininho", marca: "gemini", nivel: "rapido", ferramentas: ["busca", "imagem", "arquivos"] },
  { codigo: "A3", nome: "Claudin", marca: "claude", nivel: "profundo", ferramentas: ["codigo", "escrita", "arquivos"] },
];

const TAMANHO_MAXIMO_TITULO = 60;
const CODIGO_MAXIMO = 999999; // números maiores perdem precisão e deformam a árvore desenhada

class Sistema {
  constructor() {
    const { Pilha, Fila, ArvoreBinariaBusca } = _dependenciasSistema();
    this.agentes = new Map(); // DICIONÁRIO: código do agente -> agente
    this.tarefas = new Map(); // DICIONÁRIO: código da tarefa -> tarefa
    this.fazendo = []; // LISTA: códigos das tarefas em andamento
    this.feitas = []; // LISTA: códigos das tarefas concluídas
    this.canceladas = []; // LISTA: códigos das tarefas canceladas
    this.falhadas = []; // LISTA: códigos das tarefas que falharam
    this.historico = []; // LISTA: eventos ocorridos
    this.backlog = new Fila(); // FILA: códigos das tarefas esperando
    this.pilhaDesfazer = new Pilha(); // PILHA: movimentações desfazíveis
    this.arvoreCodigos = new ArvoreBinariaBusca(); // ÁRVORE: índice dos códigos
    this.proximoCodigo = 101;
    this.ordemFim = 0; // contador usado para ordenar as tarefas finalizadas

    for (const a of AGENTES_INICIAIS) {
      this.agentes.set(a.codigo, { ...a, ferramentas: [...a.ferramentas], tarefa: null, concluidas: 0 });
    }
  }

  _erro(mensagem) {
    const { ErroValidacao } = _dependenciasSistema();
    return new ErroValidacao(mensagem);
  }

  _registrarEvento(texto) {
    this.historico.push({ hora: new Date().toLocaleTimeString("pt-BR"), texto });
  }

  _validarFerramentas(lista) {
    if (!Array.isArray(lista)) {
      throw this._erro("A lista de ferramentas é inválida.");
    }
    for (const f of lista) {
      if (!FERRAMENTAS[f]) {
        throw this._erro(`Ferramenta desconhecida: "${f}".`);
      }
    }
    return [...new Set(lista)];
  }

  /* ---------------- configurar agentes ---------------- */

  /** Define o nível de pensamento e as ferramentas de um agente. */
  configurarAgente(codigoAgente, nivel, ferramentas) {
    const agente = this.agentes.get(codigoAgente);
    if (!agente) {
      throw this._erro(`O agente ${codigoAgente} não existe.`);
    }
    if (!NIVEIS[nivel]) {
      throw this._erro(`Nível de pensamento inválido: "${nivel}".`);
    }
    agente.nivel = nivel;
    agente.ferramentas = this._validarFerramentas(ferramentas);
    const lista = agente.ferramentas.map((f) => FERRAMENTAS[f].emoji + " " + FERRAMENTAS[f].nome).join(", ") || "nenhuma";
    this._registrarEvento(`${agente.nome} foi configurado: pensamento ${NIVEIS[nivel].nome}, ferramentas: ${lista}.`);
    return agente;
  }

  /** Quantos segundos o agente leva numa tarefa (sorteado dentro da faixa do nível). */
  sortearDuracao(codigoAgente) {
    const { min, max } = NIVEIS[this.agentes.get(codigoAgente).nivel];
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  /* ---------------- árvore: localizar e validar códigos ---------------- */

  /** O código já existe? A resposta vem da busca na ÁRVORE binária. */
  codigoExiste(codigo) {
    return this.arvoreCodigos.buscar(codigo).encontrado;
  }

  /**
   * Localiza uma tarefa pelo código: primeiro a ÁRVORE confirma que o código existe,
   * depois o dicionário entrega os dados. Usado por concluir, cancelar e tentar de novo.
   */
  _obterTarefa(codigo) {
    const numero = Number(codigo);
    if (!this.codigoExiste(numero)) {
      throw this._erro(`A tarefa ${codigo} não existe.`);
    }
    return this.tarefas.get(numero);
  }

  /* ---------------- criar tarefa ---------------- */

  _definirCodigo(textoCodigo) {
    const texto = String(textoCodigo ?? "").trim();
    if (texto === "") {
      while (this.codigoExiste(this.proximoCodigo)) this.proximoCodigo++;
      return this.proximoCodigo++;
    }
    if (!/^\d+$/.test(texto) || Number(texto) < 1) {
      throw this._erro("O código deve ser um número inteiro positivo.");
    }
    const codigo = Number(texto);
    if (codigo > CODIGO_MAXIMO) {
      throw this._erro(`O código pode ir até ${CODIGO_MAXIMO}.`);
    }
    if (this.codigoExiste(codigo)) { // código repetido: detectado pela ÁRVORE
      throw this._erro(`O código ${codigo} já está em uso. Escolha outro ou deixe em branco.`);
    }
    return codigo;
  }

  /**
   * Cadastra a tarefa: dicionário, árvore de códigos e final da fila (backlog).
   * "requisitos" são as ferramentas que o agente precisa ter para executá-la.
   */
  criarTarefa(titulo, textoCodigo = "", requisitos = []) {
    const texto = String(titulo ?? "").trim();
    if (texto === "") {
      throw this._erro("Digite o título da tarefa: campo obrigatório.");
    }
    if (texto.length > TAMANHO_MAXIMO_TITULO) {
      throw this._erro(`O título pode ter no máximo ${TAMANHO_MAXIMO_TITULO} caracteres.`);
    }
    const exigidas = this._validarFerramentas(requisitos);
    const codigo = this._definirCodigo(textoCodigo);
    const tarefa = { codigo, titulo: texto, requisitos: exigidas, status: STATUS.FILA, agente: null, faltando: [], falharam: [] };

    const caminhoInsercao = this.arvoreCodigos.inserir(codigo); // ÁRVORE
    this.tarefas.set(codigo, tarefa); // DICIONÁRIO
    this.backlog.enfileirar(codigo); // FILA (no final)
    this._registrarEvento(`Tarefa #${codigo} "${texto}" entrou no backlog.`);
    return { tarefa, caminhoInsercao };
  }

  /* ---------------- fila: atribuir ao próximo agente livre ---------------- */

  /** Consulta a próxima tarefa do backlog sem remover. */
  proximaDoBacklog() {
    return this.tarefas.get(this.backlog.primeiro());
  }

  temAgenteLivre() {
    return [...this.agentes.values()].some((a) => a.tarefa === null);
  }

  _ferramentasQueFaltam(agente, tarefa) {
    return tarefa.requisitos.filter((r) => !agente.ferramentas.includes(r));
  }

  /**
   * Primeiro agente livre que pode receber a tarefa. Um agente que já falhou nela
   * é pulado, a não ser que agora tenha todas as ferramentas exigidas.
   */
  _agenteParaTarefa(tarefa) {
    for (const agente of this.agentes.values()) {
      if (agente.tarefa !== null) continue;
      const jaFalhou = tarefa.falharam.includes(agente.codigo);
      if (jaFalhou && this._ferramentasQueFaltam(agente, tarefa).length > 0) continue;
      return agente;
    }
    return null;
  }

  /** Dá para entregar agora a primeira tarefa do backlog a algum agente? */
  podeDarProximoPasso() {
    if (this.backlog.vazia()) return false;
    return this._agenteParaTarefa(this.proximaDoBacklog()) !== null;
  }

  /**
   * Retira a primeira tarefa da fila e entrega ao primeiro agente livre.
   * Se o agente não tiver todas as ferramentas exigidas, a tarefa FALHA
   * (e o agente continua livre).
   */
  proximoPasso() {
    const proxima = this.proximaDoBacklog(); // falha com mensagem clara se a fila estiver vazia
    const agente = this._agenteParaTarefa(proxima);
    if (agente === null) {
      if (!this.temAgenteLivre()) {
        throw this._erro("Todos os agentes estão ocupados. Conclua uma tarefa para liberar alguém.");
      }
      throw this._erro(
        `Os agentes livres já falharam na tarefa #${proxima.codigo} e ainda não têm as ferramentas. ` +
        "Espere outro agente ficar livre ou configure as ferramentas (⚙️).");
    }
    const codigo = this.backlog.desenfileirar(); // FILA (do início)
    const tarefa = this.tarefas.get(codigo);
    tarefa.agente = agente.codigo;

    const faltando = this._ferramentasQueFaltam(agente, tarefa);
    if (faltando.length > 0) {
      tarefa.status = STATUS.FALHOU;
      tarefa.fim = ++this.ordemFim;
      tarefa.faltando = faltando;
      tarefa.falharam.push(agente.codigo); // lembra quem falhou, para a próxima tentativa ser com outro
      this.falhadas.push(codigo); // LISTA
      this.pilhaDesfazer.empilhar({ tipo: "falhar", codigo, agente: agente.codigo, faltando });
      const nomes = faltando.map((f) => FERRAMENTAS[f].emoji + " " + FERRAMENTAS[f].nome).join(", ");
      this._registrarEvento(`${agente.nome} não tem ${nomes}: a tarefa #${codigo} "${tarefa.titulo}" falhou.`);
      return { tarefa, agente, falhou: true, faltando };
    }

    tarefa.status = STATUS.FAZENDO;
    tarefa.faltando = [];
    agente.tarefa = codigo;
    this.fazendo.push(codigo); // LISTA
    this.pilhaDesfazer.empilhar({ tipo: "atribuir", codigo, agente: agente.codigo }); // PILHA
    this._registrarEvento(`${agente.nome} pegou a tarefa #${codigo} "${tarefa.titulo}".`);
    return { tarefa, agente, falhou: false, faltando: [] };
  }

  /** Tarefas finalizadas (feitas, canceladas e que falharam), na ordem em que terminaram. */
  finalizadas() {
    return [...this.feitas, ...this.canceladas, ...this.falhadas]
      .map((codigo) => this.tarefas.get(codigo))
      .sort((a, b) => a.fim - b.fim);
  }

  /* ---------------- concluir ---------------- */

  concluirTarefa(codigo) {
    const tarefa = this._obterTarefa(codigo); // localizada pela ÁRVORE
    if (tarefa.status !== STATUS.FAZENDO) {
      throw this._erro(`A tarefa #${tarefa.codigo} não está em andamento (status: ${tarefa.status}).`);
    }
    const agente = this.agentes.get(tarefa.agente);
    tarefa.status = STATUS.FEITO;
    tarefa.fim = ++this.ordemFim;
    agente.tarefa = null;
    agente.concluidas++;
    this.fazendo = this.fazendo.filter((c) => c !== tarefa.codigo);
    this.feitas.push(tarefa.codigo);
    this.pilhaDesfazer.empilhar({ tipo: "concluir", codigo: tarefa.codigo, agente: agente.codigo });
    this._registrarEvento(`${agente.nome} concluiu a tarefa #${tarefa.codigo} "${tarefa.titulo}".`);
    return { tarefa, agente };
  }

  /* ---------------- cancelar (matar) ---------------- */

  /** Mata uma tarefa em andamento: o agente fica livre e a tarefa vira "Cancelada". */
  cancelarTarefa(codigo) {
    const tarefa = this._obterTarefa(codigo); // localizada pela ÁRVORE
    if (tarefa.status !== STATUS.FAZENDO) {
      throw this._erro(`Só dá para cancelar uma tarefa em andamento (a #${tarefa.codigo} está: ${tarefa.status}).`);
    }
    const agente = this.agentes.get(tarefa.agente);
    tarefa.status = STATUS.CANCELADA;
    tarefa.fim = ++this.ordemFim;
    agente.tarefa = null;
    this.fazendo = this.fazendo.filter((c) => c !== tarefa.codigo);
    this.canceladas.push(tarefa.codigo);
    this.pilhaDesfazer.empilhar({ tipo: "cancelar", codigo: tarefa.codigo, agente: agente.codigo });
    this._registrarEvento(`Tarefa #${tarefa.codigo} "${tarefa.titulo}" foi cancelada (${agente.nome} ficou livre).`);
    return { tarefa, agente };
  }

  /* ---------------- tentar de novo (tarefa que falhou) ---------------- */

  /** Coloca uma tarefa que falhou de volta no FINAL da fila (por exemplo, depois de configurar ferramentas). */
  tentarDeNovo(codigo) {
    const tarefa = this._obterTarefa(codigo); // localizada pela ÁRVORE
    if (tarefa.status !== STATUS.FALHOU) {
      throw this._erro(`Só dá para tentar de novo uma tarefa que falhou (a #${tarefa.codigo} está: ${tarefa.status}).`);
    }
    this.pilhaDesfazer.empilhar({
      tipo: "reenfileirar",
      codigo: tarefa.codigo,
      agente: tarefa.agente,
      faltando: [...tarefa.faltando],
    });
    this.falhadas = this.falhadas.filter((c) => c !== tarefa.codigo);
    tarefa.status = STATUS.FILA;
    tarefa.agente = null;
    tarefa.faltando = [];
    this.backlog.enfileirar(tarefa.codigo);
    this._registrarEvento(`Tarefa #${tarefa.codigo} "${tarefa.titulo}" voltou para o final do backlog.`);
    return { tarefa };
  }

  /* ---------------- pilha: desfazer ---------------- */

  descreverAcao(acao) {
    const tarefa = this.tarefas.get(acao.codigo);
    const agente = this.agentes.get(acao.agente);
    const base = `#${tarefa.codigo} "${tarefa.titulo}"`;
    switch (acao.tipo) {
      case "atribuir": return `${agente.nome} pegou a tarefa ${base}`;
      case "concluir": return `${agente.nome} concluiu a tarefa ${base}`;
      case "cancelar": return `${agente.nome} teve a tarefa ${base} cancelada`;
      case "falhar": {
        const nomes = acao.faltando.map((f) => FERRAMENTAS[f].nome).join(", ");
        return `${agente.nome} falhou na tarefa ${base} (faltou ${nomes})`;
      }
      case "reenfileirar": return `A tarefa ${base} foi reenviada para a fila`;
      default: return `Movimentação desconhecida na tarefa ${base}`;
    }
  }

  /** Consulta a última movimentação sem remover (topo da pilha). */
  topoDaPilha() {
    return this.pilhaDesfazer.topo();
  }

  /** Desfaz a última movimentação (LIFO). */
  desfazer() {
    const acao = this.pilhaDesfazer.desempilhar();
    const tarefa = this.tarefas.get(acao.codigo);
    const agente = this.agentes.get(acao.agente);
    const descricao = this.descreverAcao(acao);

    if (acao.tipo === "atribuir" || acao.tipo === "falhar") {
      // volta para o INÍCIO do backlog, onde estava antes de ser pega
      if (acao.tipo === "atribuir") {
        this.fazendo = this.fazendo.filter((c) => c !== acao.codigo);
        agente.tarefa = null;
      } else {
        this.falhadas = this.falhadas.filter((c) => c !== acao.codigo);
        const posicao = tarefa.falharam.lastIndexOf(acao.agente);
        if (posicao >= 0) tarefa.falharam.splice(posicao, 1); // essa falha foi desfeita
      }
      this.backlog.devolverAoInicio(acao.codigo);
      tarefa.status = STATUS.FILA;
      tarefa.agente = null;
      tarefa.faltando = [];
    } else if (acao.tipo === "reenfileirar") {
      // sai da fila e volta a ficar como "Falhou"
      this.backlog.remover(acao.codigo);
      tarefa.status = STATUS.FALHOU;
      tarefa.fim = ++this.ordemFim;
      tarefa.agente = acao.agente;
      tarefa.faltando = [...acao.faltando];
      this.falhadas.push(acao.codigo);
    } else {
      // concluir ou cancelar: a tarefa volta a ficar em andamento com o mesmo agente
      if (acao.tipo === "concluir") {
        this.feitas = this.feitas.filter((c) => c !== acao.codigo);
        agente.concluidas--;
      } else {
        this.canceladas = this.canceladas.filter((c) => c !== acao.codigo);
      }
      this.fazendo.push(acao.codigo);
      tarefa.status = STATUS.FAZENDO;
      tarefa.agente = agente.codigo;
      agente.tarefa = acao.codigo;
    }
    this._registrarEvento(`Desfeito: ${descricao}.`);
    return { acao, descricao };
  }

  /* ---------------- busca por código (via árvore) ---------------- */

  buscarPorCodigo(textoCodigo) {
    const texto = String(textoCodigo ?? "").trim();
    if (texto === "") {
      throw this._erro("Digite um código para buscar: campo obrigatório.");
    }
    if (!/^\d+$/.test(texto)) {
      throw this._erro("O código deve ser um número inteiro positivo.");
    }
    const codigo = Number(texto);
    const { encontrado, caminho } = this.arvoreCodigos.buscar(codigo);
    return {
      encontrado,
      caminho,
      codigo,
      tarefa: encontrado ? this.tarefas.get(codigo) : null,
    };
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { Sistema, STATUS, FERRAMENTAS, NIVEIS, AGENTES_INICIAIS };
}
