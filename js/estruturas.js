/*
 * estruturas.js
 * Estruturas de dados implementadas "na mão" (sem usar bibliotecas prontas):
 *   - Pilha (LIFO)
 *   - Fila (FIFO) com nós encadeados
 *   - Árvore Binária de Busca (ABB)
 */

/** Erro usado para validações (pilha/fila vazia, código repetido, etc.). */
class ErroValidacao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = "ErroValidacao";
  }
}

/* ------------------------------------------------------------------ */
/* PILHA (LIFO): o último a entrar é o primeiro a sair                 */
/* ------------------------------------------------------------------ */
class Pilha {
  constructor() {
    this.itens = [];
  }

  /** Empilhar: coloca o elemento no topo. */
  empilhar(elemento) {
    this.itens.push(elemento);
  }

  /** Retirar (desempilhar): remove e devolve o elemento do topo. */
  desempilhar() {
    if (this.vazia()) {
      throw new ErroValidacao("A pilha está vazia: não há nenhuma movimentação para desfazer.");
    }
    return this.itens.pop();
  }

  /** Consultar o topo SEM remover. */
  topo() {
    if (this.vazia()) {
      throw new ErroValidacao("A pilha está vazia: não há elemento no topo.");
    }
    return this.itens[this.itens.length - 1];
  }

  vazia() {
    return this.itens.length === 0;
  }

  tamanho() {
    return this.itens.length;
  }

  /** Cópia dos elementos do topo para a base (usada só para exibir). */
  doTopoParaBase() {
    return [...this.itens].reverse();
  }
}

/* ------------------------------------------------------------------ */
/* FILA (FIFO): o primeiro a entrar é o primeiro a sair                */
/* ------------------------------------------------------------------ */
class NoFila {
  constructor(valor) {
    this.valor = valor;
    this.proximo = null;
  }
}

class Fila {
  constructor() {
    this.inicio = null; // primeiro da fila (próximo a ser processado)
    this.fim = null; // último da fila
    this._tamanho = 0;
  }

  /** Inclusão no final da fila. */
  enfileirar(valor) {
    const no = new NoFila(valor);
    if (this.fim) {
      this.fim.proximo = no;
    } else {
      this.inicio = no;
    }
    this.fim = no;
    this._tamanho++;
  }

  /** Retirada/processamento do primeiro da fila. */
  desenfileirar() {
    if (this.vazia()) {
      throw new ErroValidacao("A fila está vazia: não há tarefa esperando no backlog.");
    }
    const valor = this.inicio.valor;
    this.inicio = this.inicio.proximo;
    if (this.inicio === null) {
      this.fim = null;
    }
    this._tamanho--;
    return valor;
  }

  /**
   * Devolve um elemento ao INÍCIO da fila. Só é usado para desfazer uma
   * retirada: o elemento volta para a posição em que estava antes de sair.
   */
  devolverAoInicio(valor) {
    const no = new NoFila(valor);
    no.proximo = this.inicio;
    this.inicio = no;
    if (this.fim === null) {
      this.fim = no;
    }
    this._tamanho++;
  }

  /**
   * Remove da fila um elemento específico, onde ele estiver. Só é usado para
   * desfazer uma reinclusão no final da fila.
   */
  remover(valor) {
    let anterior = null;
    let atual = this.inicio;
    while (atual !== null && atual.valor !== valor) {
      anterior = atual;
      atual = atual.proximo;
    }
    if (atual === null) return false;
    if (anterior === null) {
      this.inicio = atual.proximo;
    } else {
      anterior.proximo = atual.proximo;
    }
    if (atual === this.fim) {
      this.fim = anterior;
    }
    this._tamanho--;
    return true;
  }

  /** Consultar o próximo (primeiro) SEM remover. */
  primeiro() {
    if (this.vazia()) {
      throw new ErroValidacao("A fila está vazia: não há próxima tarefa no backlog.");
    }
    return this.inicio.valor;
  }

  vazia() {
    return this._tamanho === 0;
  }

  tamanho() {
    return this._tamanho;
  }

  /** Elementos do primeiro ao último (usada só para exibir). */
  paraLista() {
    const lista = [];
    let atual = this.inicio;
    while (atual) {
      lista.push(atual.valor);
      atual = atual.proximo;
    }
    return lista;
  }
}

/* ------------------------------------------------------------------ */
/* ÁRVORE BINÁRIA DE BUSCA                                             */
/* menores à esquerda, maiores à direita                               */
/* ------------------------------------------------------------------ */
class NoArvore {
  constructor(codigo) {
    this.codigo = codigo;
    this.esq = null;
    this.dir = null;
  }
}

class ArvoreBinariaBusca {
  constructor() {
    this.raiz = null;
    this._tamanho = 0;
  }

  /**
   * Insere um código. Devolve o caminho percorrido (lista de códigos),
   * terminando no código inserido. Rejeita código repetido.
   */
  inserir(codigo) {
    const caminho = [];
    if (this.raiz === null) {
      this.raiz = new NoArvore(codigo);
      this._tamanho++;
      return [codigo];
    }
    let atual = this.raiz;
    while (true) {
      caminho.push(atual.codigo);
      if (codigo === atual.codigo) {
        throw new ErroValidacao(`O código ${codigo} já existe na árvore.`);
      }
      if (codigo < atual.codigo) {
        if (atual.esq === null) {
          atual.esq = new NoArvore(codigo);
          break;
        }
        atual = atual.esq;
      } else {
        if (atual.dir === null) {
          atual.dir = new NoArvore(codigo);
          break;
        }
        atual = atual.dir;
      }
    }
    caminho.push(codigo);
    this._tamanho++;
    return caminho;
  }

  /**
   * Busca um código seguindo a organização da árvore (não varre tudo).
   * Devolve { encontrado, caminho } com os nós visitados.
   */
  buscar(codigo) {
    const caminho = [];
    let atual = this.raiz;
    while (atual !== null) {
      caminho.push(atual.codigo);
      if (codigo === atual.codigo) {
        return { encontrado: true, caminho };
      }
      atual = codigo < atual.codigo ? atual.esq : atual.dir;
    }
    return { encontrado: false, caminho };
  }

  /** Códigos em ordem crescente (percurso em-ordem). */
  emOrdem() {
    const resultado = [];
    const visitar = (no) => {
      if (no === null) return;
      visitar(no.esq);
      resultado.push(no.codigo);
      visitar(no.dir);
    };
    visitar(this.raiz);
    return resultado;
  }

  altura() {
    const h = (no) => (no === null ? 0 : 1 + Math.max(h(no.esq), h(no.dir)));
    return h(this.raiz);
  }

  tamanho() {
    return this._tamanho;
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ErroValidacao, Pilha, Fila, ArvoreBinariaBusca };
}
