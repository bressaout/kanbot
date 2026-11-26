/*
 * app.js
 * Liga as telas (HTML) às regras do sistema (sistema.js).
 * Aqui só existe código de interface: ler campos, chamar o sistema e mostrar resultados.
 */

const sistema = new Sistema();
let caminhoDestacado = []; // caminho da última inserção/busca, desenhado na árvore
let codigoDestacado = null; // tarefa criada/encontrada por último

const $ = (id) => document.getElementById(id);

function escapar(texto) {
  return String(texto).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* ---------------- logos dos agentes (ícones simplificados, desenhados aqui) ---------------- */

function logoClaude() {
  let raios = "";
  for (let i = 0; i < 12; i++) {
    const comprimento = i % 2 === 0 ? 9.5 : 6.5;
    raios += `<line x1="12" y1="12" x2="12" y2="${12 - comprimento}" transform="rotate(${i * 30} 12 12)"/>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">${raios}</svg>`;
}

const LOGOS = {
  // OpenAI: flor de seis pétalas entrelaçadas
  openai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">' +
    '<ellipse cx="12" cy="12" rx="9" ry="4.2"/>' +
    '<ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(60 12 12)"/>' +
    '<ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(120 12 12)"/></svg>',
  // Gemini: estrela de quatro pontas
  gemini: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.5C12 7.8 16.2 12 22.5 12 16.2 12 12 16.2 12 22.5 12 16.2 7.8 12 1.5 12 7.8 12 12 7.8 12 1.5Z"/></svg>',
  // Claude: explosão de raios
  claude: logoClaude(),
};

function logo(marca) {
  return `<span class="logo">${LOGOS[marca] || ""}</span>`;
}

function textoFerramentas(lista) {
  return lista.map((f) => FERRAMENTAS[f].emoji).join(" ");
}

function textoFerramentasComNome(lista) {
  return lista.map((f) => FERRAMENTAS[f].emoji + " " + FERRAMENTAS[f].nome).join(", ");
}

/* ---------------- mensagens ---------------- */

let temporizadorMensagem = null;
function mostrarMensagem(texto, tipo = "ok") {
  const caixa = $("mensagem");
  caixa.textContent = texto;
  caixa.className = tipo;
  caixa.hidden = false;
  clearTimeout(temporizadorMensagem);
  temporizadorMensagem = setTimeout(() => (caixa.hidden = true), 6000);
}

/** Executa uma ação e mostra na tela qualquer erro de validação. */
function tentar(acao) {
  try {
    acao();
  } catch (erro) {
    if (erro instanceof ErroValidacao) {
      mostrarMensagem("⚠️ " + erro.message, "erro");
    } else {
      mostrarMensagem("Erro inesperado: " + erro.message, "erro");
      console.error(erro);
    }
  }
}

/* ---------------- adicionar tarefa ---------------- */

function desenharChips() {
  $("chips").innerHTML = Object.entries(FERRAMENTAS).map(([chave, f]) =>
    `<button type="button" class="chip" data-ferr="${chave}" aria-pressed="false">${f.emoji} ${f.nome}</button>`
  ).join("");
}

$("chips").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip) chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
});

$("form-tarefa").addEventListener("submit", (e) => {
  e.preventDefault();
  tentar(() => {
    const requisitos = [...document.querySelectorAll("#chips .chip[aria-pressed='true']")]
      .map((c) => c.dataset.ferr);
    const { tarefa, caminhoInsercao } = sistema.criarTarefa($("titulo").value, $("codigo").value, requisitos);
    caminhoDestacado = caminhoInsercao;
    codigoDestacado = tarefa.codigo;
    mostrarMensagem(`➕ Tarefa #${tarefa.codigo} adicionada na fila.`);
    $("titulo").value = "";
    $("codigo").value = "";
    document.querySelectorAll("#chips .chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
    $("titulo").focus();
    atualizarTudo();
  });
});

/* ---------------- dar tarefa a um agente ---------------- */

/** Mostra o resultado de um passo (sucesso ou falha por falta de ferramenta). */
function avisarPasso({ tarefa, agente, falhou, faltando }) {
  codigoDestacado = tarefa.codigo;
  if (falhou) {
    mostrarMensagem(
      `💥 ${agente.nome} não tem ${textoFerramentasComNome(faltando)}: a tarefa #${tarefa.codigo} falhou.`, "erro");
  } else {
    mostrarMensagem(`🎯 ${agente.nome} pegou a tarefa #${tarefa.codigo}.`);
  }
}

$("btn-passo").addEventListener("click", () => {
  tentar(() => {
    avisarPasso(sistema.proximoPasso());
    atualizarTudo();
  });
});

/**
 * Botões dos cartões (Concluir, Matar, Tentar de novo). Funcionam tanto no quadro
 * quanto no resultado da busca por código, que localiza a tarefa pela árvore.
 */
function acaoDoCartao(e) {
  const botao = e.target.closest("button[data-concluir], button[data-matar], button[data-retry]");
  if (!botao) return;
  tentar(() => {
    if (botao.dataset.concluir) {
      const { tarefa, agente } = sistema.concluirTarefa(botao.dataset.concluir);
      codigoDestacado = tarefa.codigo;
      mostrarMensagem(`✅ ${agente.nome} terminou a tarefa #${tarefa.codigo} e está livre.`);
    } else if (botao.dataset.matar) {
      const { tarefa, agente } = sistema.cancelarTarefa(botao.dataset.matar);
      codigoDestacado = tarefa.codigo;
      mostrarMensagem(`🛑 Tarefa #${tarefa.codigo} cancelada. ${agente.nome} está livre.`, "erro");
    } else {
      const { tarefa } = sistema.tentarDeNovo(botao.dataset.retry);
      codigoDestacado = tarefa.codigo;
      mostrarMensagem(`🔁 Tarefa #${tarefa.codigo} voltou para o final da fila.`);
    }
    atualizarTudo();
  });
}
["col-fazendo", "col-finalizadas", "resultado-busca"].forEach((id) =>
  $(id).addEventListener("click", acaoDoCartao));


$("btn-desfazer").addEventListener("click", () => {
  tentar(() => {
    const { acao, descricao } = sistema.desfazer();
    codigoDestacado = acao.codigo;
    mostrarMensagem(`↩️ Desfeito: ${descricao}.`);
    atualizarTudo();
  });
});

/* ---------------- modo automático (timer) ---------------- */

const trabalho = new Map(); // código da tarefa -> { total, restante } (segundos)
let temporizador = null;
let avisoDeEspera = null; // tarefa já avisada como "esperando um agente capaz", para não repetir a mensagem

function tique() {
  let mudou = false;

  // 1. quem está trabalhando avança um segundo; ao zerar, conclui sozinho
  for (const codigo of [...sistema.fazendo]) {
    const t = trabalho.get(codigo);
    if (!t) {
      // a duração depende do nível de pensamento do agente
      const total = sistema.sortearDuracao(sistema.tarefas.get(codigo).agente);
      trabalho.set(codigo, { total, restante: total });
      mudou = true;
      continue;
    }
    t.restante--;
    if (t.restante <= 0) {
      trabalho.delete(codigo);
      const { tarefa, agente } = sistema.concluirTarefa(codigo);
      codigoDestacado = tarefa.codigo;
      mostrarMensagem(`✅ ${agente.nome} terminou a tarefa #${tarefa.codigo}.`);
      mudou = true;
    }
  }
  for (const codigo of [...trabalho.keys()]) {
    if (!sistema.fazendo.includes(codigo)) trabalho.delete(codigo); // cancelada ou desfeita
  }

  // 2. agentes livres pegam, na ordem, as primeiras tarefas da fila
  while (sistema.podeDarProximoPasso()) {
    avisarPasso(sistema.proximoPasso());
    mudou = true;
  }

  // a primeira da fila pode ficar esperando um agente que consiga fazê-la (os livres já falharam nela)
  const travada = !sistema.backlog.vazia() && sistema.temAgenteLivre() && !sistema.podeDarProximoPasso();
  const codigoTravado = travada ? sistema.proximaDoBacklog().codigo : null;
  if (codigoTravado !== null && codigoTravado !== avisoDeEspera) {
    mostrarMensagem(`⏳ A tarefa #${codigoTravado} espera um agente que consiga fazê-la (os livres já falharam nela).`, "erro");
  }
  avisoDeEspera = codigoTravado;

  if (mudou) {
    atualizarTudo();
  } else {
    document.querySelectorAll("[data-barra]").forEach((barra) => {
      const t = trabalho.get(Number(barra.dataset.barra));
      if (t) barra.style.width = ((t.total - t.restante) / t.total) * 100 + "%";
    });
  }
}

$("btn-auto").addEventListener("click", () => {
  const ligar = temporizador === null;
  if (ligar) {
    temporizador = setInterval(() => tentar(tique), 1000);
    tentar(tique);
  } else {
    clearInterval(temporizador);
    temporizador = null;
    trabalho.clear();
  }
  $("btn-auto").setAttribute("aria-pressed", String(ligar));
  $("btn-auto").textContent = ligar ? "⏸ Parar automático" : "▶ Modo automático";
  atualizarTudo();
});

/* ---------------- desenho do quadro ---------------- */

function cartao(tarefa, extra = "", classe = "") {
  const destaque = tarefa.codigo === codigoDestacado ? " destaque" : "";
  const req = tarefa.requisitos.length
    ? `<span class="req" title="Ferramentas exigidas">precisa: ${textoFerramentas(tarefa.requisitos)}</span>`
    : "";
  return `<div class="cartao ${classe}${destaque}"><span class="cod">#${tarefa.codigo}</span> ` +
    `${escapar(tarefa.titulo)}${req}${extra}</div>`;
}

function desenharAgentes() {
  $("agentes").innerHTML = [...sistema.agentes.values()].map((a) => {
    const tarefa = a.tarefa !== null ? sistema.tarefas.get(a.tarefa) : null;
    const nivel = NIVEIS[a.nivel];
    return `<div class="agente ag-${a.codigo} nivel-${a.nivel}${tarefa ? " ocupado" : ""}">` +
      `<button class="engrenagem" data-config="${a.codigo}" title="Configurar ${escapar(a.nome)}" aria-label="Configurar ${escapar(a.nome)}">⚙️</button>` +
      `<div class="topo-agente">${logo(a.marca)}<span class="nome">${escapar(a.nome)}</span></div>` +
      `<div class="nivel">${nivel.emoji} ${nivel.nome}</div>` +
      `<div class="ferr" title="Ferramentas">${textoFerramentas(a.ferramentas) || "sem ferramentas"}</div>` +
      `<div class="estado">${tarefa ? "Fazendo #" + tarefa.codigo : "Livre"}</div></div>`;
  }).join("");
}

function nomeDoAgente(tarefa) {
  return tarefa.agente ? escapar(sistema.agentes.get(tarefa.agente).nome) : "";
}

/**
 * Cartão completo de uma tarefa, com a cor e os botões do estado em que ela está.
 * Esperando = amarelo | Fazendo = cor do agente | Feito = verde | Cancelada = vermelho | Falhou = cinza
 */
function cartaoDaTarefa(t, { proxima = false } = {}) {
  switch (t.status) {
    case STATUS.FILA:
      return cartao(t, proxima ? '<div class="quem">próxima</div>' : "", "espera" + (proxima ? " proxima" : ""));
    case STATUS.FAZENDO: {
      const tempo = trabalho.get(t.codigo);
      const barra = tempo
        ? `<div class="barra"><span data-barra="${t.codigo}" style="width:${((tempo.total - tempo.restante) / tempo.total) * 100}%"></span></div>`
        : "";
      return cartao(t,
        `<div class="quem">${nomeDoAgente(t)}</div>` +
        `<div class="botoes-cartao"><button data-concluir="${t.codigo}">✅ Concluir</button>` +
        `<button class="matar" data-matar="${t.codigo}">💀 Matar</button></div>${barra}`,
        "fazendo ag-" + t.agente);
    }
    case STATUS.FEITO:
      return cartao(t, `<div class="quem">✅ Feito · ${nomeDoAgente(t)}</div>`, "feito");
    case STATUS.CANCELADA:
      return cartao(t, `<div class="quem">🛑 Cancelada · ${nomeDoAgente(t)}</div>`, "cancelada");
    default: // Falhou
      return cartao(t,
        `<div class="quem">💥 Falhou · ${nomeDoAgente(t)} não tem ${textoFerramentasComNome(t.faltando)}</div>` +
        `<button data-retry="${t.codigo}">🔁 Tentar de novo</button>`,
        "falhou");
  }
}

function desenharQuadro() {
  const codigosFila = sistema.backlog.paraLista();
  $("col-fila").innerHTML = codigosFila.length
    ? codigosFila.map((c, i) => cartaoDaTarefa(sistema.tarefas.get(c), { proxima: i === 0 })).join("")
    : '<div class="vazio">Nenhuma tarefa esperando</div>';

  $("col-fazendo").innerHTML = sistema.fazendo.length
    ? sistema.fazendo.map((c) => cartaoDaTarefa(sistema.tarefas.get(c))).join("")
    : '<div class="vazio">Ninguém trabalhando</div>';

  // Finalizadas = os 3 estados finais, na ordem em que terminaram
  const finalizadas = sistema.finalizadas();
  $("col-finalizadas").innerHTML = finalizadas.length
    ? finalizadas.map((t) => cartaoDaTarefa(t)).join("")
    : '<div class="vazio">Nada finalizado ainda</div>';
  $("resumo-finalizadas").textContent = finalizadas.length
    ? `✅ ${sistema.feitas.length} · 🛑 ${sistema.canceladas.length} · 💥 ${sistema.falhadas.length}`
    : "";
}

/** Mostra ao lado do botão o que seria desfeito (consulta o topo sem remover). */
function desenharUltimoMovimento() {
  $("ultimo").textContent = sistema.pilhaDesfazer.vazia()
    ? ""
    : "Último: " + sistema.descreverAcao(sistema.topoDaPilha());
}

/* ---------------- popup: configurar agente (engrenagem ⚙️) ---------------- */

function abrirConfiguracao(codigoAgente) {
  const a = sistema.agentes.get(codigoAgente);
  const niveis = Object.entries(NIVEIS).map(([chave, n]) =>
    `<option value="${chave}"${a.nivel === chave ? " selected" : ""}>${n.emoji} ${n.nome} (${n.min}–${n.max} s por tarefa)</option>`).join("");
  const ferramentas = Object.entries(FERRAMENTAS).map(([chave, f]) =>
    `<label><input type="checkbox" value="${chave}"${a.ferramentas.includes(chave) ? " checked" : ""}> ${f.emoji} ${f.nome}</label>`).join("");
  $("conteudo-config").dataset.agente = codigoAgente;
  $("conteudo-config").className = "ag-" + codigoAgente;
  $("conteudo-config").innerHTML =
    `<div class="cfg-titulo">${logo(a.marca)} ${escapar(a.nome)}</div>` +
    `<div class="suave">Tarefa que exigir uma ferramenta que ele não tem, falha.</div>` +
    `<label class="campo" for="cfg-nivel">Nível de pensamento</label>` +
    `<select id="cfg-nivel">${niveis}</select>` +
    `<label class="campo">Ferramentas</label><div class="cfg-ferr">${ferramentas}</div>`;
  $("config-status").textContent = "";
  $("dialogo-config").showModal();
}

$("agentes").addEventListener("click", (e) => {
  const botao = e.target.closest("button[data-config]");
  if (botao) abrirConfiguracao(botao.dataset.config);
});

$("conteudo-config").addEventListener("change", () => {
  const corpo = $("conteudo-config");
  try {
    const nivel = corpo.querySelector("select").value;
    const ferramentas = [...corpo.querySelectorAll("input:checked")].map((i) => i.value);
    sistema.configurarAgente(corpo.dataset.agente, nivel, ferramentas);
    $("config-status").textContent = "✓ Salvo";
    atualizarTudo();
  } catch (erro) {
    $("config-status").textContent = "⚠️ " + erro.message;
  }
});

$("btn-fechar-config").addEventListener("click", () => $("dialogo-config").close());
$("dialogo-config").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close(); // clique fora do popup
});

/* ---------------- busca por código (feita pela árvore) ---------------- */

let ultimaBusca = null; // texto do último código buscado

$("form-busca").addEventListener("submit", (e) => {
  e.preventDefault();
  tentar(() => {
    const r = sistema.buscarPorCodigo($("busca-codigo").value);
    ultimaBusca = $("busca-codigo").value;
    caminhoDestacado = r.caminho;
    codigoDestacado = r.encontrado ? r.codigo : null;
    atualizarTudo();
  });
});

/** Mostra o resultado da busca com o cartão da tarefa, que tem os mesmos botões do quadro. */
function desenharResultadoBusca() {
  const caixa = $("resultado-busca");
  if (ultimaBusca === null) {
    caixa.hidden = true;
    return;
  }
  const r = sistema.buscarPorCodigo(ultimaBusca); // percorre a árvore
  caixa.hidden = false;
  const caminho = r.caminho.length ? r.caminho.join(" → ") : "(árvore vazia)";
  if (r.encontrado) {
    const ehProxima = !sistema.backlog.vazia() && sistema.backlog.primeiro() === r.codigo;
    caixa.className = "";
    caixa.innerHTML =
      cartaoDaTarefa(r.tarefa, { proxima: ehProxima }) +
      `<div class="suave">Status: <b>${r.tarefa.status}</b> · Caminho na árvore: ${caminho} (${r.caminho.length} ${r.caminho.length === 1 ? "comparação" : "comparações"})</div>`;
  } else {
    caixa.className = "caixa nao-achou";
    caixa.innerHTML =
      `<b>Código ${r.codigo} não encontrado.</b> Nenhuma tarefa com esse código.` +
      `<div class="suave">Caminho na árvore: ${caminho} → (vazio)</div>`;
  }
}

/* ---------------- extra: árvore ---------------- */

function desenharArvore() {
  const arvore = sistema.arvoreCodigos;
  $("info-arvore").textContent =
    `${arvore.tamanho()} códigos · em ordem: ${arvore.emOrdem().join(", ") || "—"}`;
  const alvo = $("desenho-arvore");
  if (arvore.raiz === null) {
    alvo.innerHTML = '<div class="vazio">Árvore vazia.</div>';
    return;
  }

  const ESPACO_X = 64, ESPACO_Y = 70, MARGEM = 40, RAIO = 22;
  const posicoes = new Map(); // código -> {x, y}
  let coluna = 0;
  (function posicionar(no, profundidade) {
    if (!no) return;
    posicionar(no.esq, profundidade + 1);
    posicoes.set(no.codigo, { x: MARGEM + coluna * ESPACO_X, y: MARGEM + profundidade * ESPACO_Y });
    coluna++;
    posicionar(no.dir, profundidade + 1);
  })(arvore.raiz, 0);

  const noCaminho = new Set(caminhoDestacado);
  const arestasCaminho = new Set();
  for (let i = 1; i < caminhoDestacado.length; i++) {
    arestasCaminho.add(caminhoDestacado[i - 1] + ">" + caminhoDestacado[i]);
  }

  let arestas = "", nos = "";
  (function desenhar(no) {
    if (!no) return;
    const p = posicoes.get(no.codigo);
    for (const filho of [no.esq, no.dir]) {
      if (!filho) continue;
      const q = posicoes.get(filho.codigo);
      const destaque = arestasCaminho.has(no.codigo + ">" + filho.codigo) ? " caminho" : "";
      arestas += `<line class="aresta${destaque}" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
    }
    const classe = "no" + (noCaminho.has(no.codigo) ? " caminho" : "") +
      (no.codigo === codigoDestacado ? " final" : "");
    nos += `<g class="${classe}"><circle cx="${p.x}" cy="${p.y}" r="${RAIO}"/>` +
      `<text x="${p.x}" y="${p.y}">${no.codigo}</text></g>`;
    desenhar(no.esq);
    desenhar(no.dir);
  })(arvore.raiz);

  const largura = MARGEM * 2 + (coluna - 1) * ESPACO_X;
  const altura = MARGEM * 2 + (arvore.altura() - 1) * ESPACO_Y;
  alvo.innerHTML = `<svg width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}">${arestas}${nos}</svg>`;
}

/* ---------------- extra: pilha, histórico, testes ---------------- */

function desenharPilha() {
  const acoes = sistema.pilhaDesfazer.doTopoParaBase();
  $("vista-pilha").innerHTML = acoes.length
    ? acoes.map((a, i) =>
        `<div class="item-pilha ag-${a.agente}${i === 0 ? " topo" : ""}">${escapar(sistema.descreverAcao(a))}</div>`).join("")
    : '<div class="vazio">Pilha vazia.</div>';
}

function desenharHistorico() {
  $("tabela-historico").innerHTML = sistema.historico.length
    ? "<table><thead><tr><th>Hora</th><th>O que aconteceu</th></tr></thead><tbody>" +
      sistema.historico.map((e) =>
        `<tr><td>${escapar(e.hora)}</td><td>${escapar(e.texto)}</td></tr>`).join("") +
      "</tbody></table>"
    : '<div class="vazio">Nada aconteceu ainda.</div>';
}

$("btn-testes").addEventListener("click", () => {
  const resultados = executarTestes();
  const falhas = resultados.filter((r) => !r.ok).length;
  const resumo = $("resumo-testes");
  resumo.hidden = false;
  resumo.className = "caixa " + (falhas ? "nao-achou" : "achou");
  resumo.innerHTML = `<b>${resultados.length - falhas} de ${resultados.length} testes passaram.</b>`;
  $("lista-testes").innerHTML = resultados.map((r) =>
    `<div class="teste ${r.ok ? "ok" : "falhou"}"><span class="marca">${r.ok ? "OK" : "FALHOU"}</span>` +
    `<span>${escapar(r.nome)}${r.detalhe ? `<small>${escapar(r.detalhe)}</small>` : ""}</span></div>`
  ).join("");
});

/* ---------------- atualização geral ---------------- */

function atualizarTudo() {
  $("selo-fila").textContent = sistema.backlog.tamanho();
  $("selo-fazendo").textContent = sistema.fazendo.length;
  $("selo-finalizadas").textContent =
    sistema.feitas.length + sistema.canceladas.length + sistema.falhadas.length;
  desenharAgentes();
  desenharQuadro();
  desenharUltimoMovimento();
  desenharResultadoBusca();
  desenharArvore();
  desenharPilha();
  desenharHistorico();
}

desenharChips();
atualizarTudo();
