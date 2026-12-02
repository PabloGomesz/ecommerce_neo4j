// aba 2: crud (inserir, atualizar e remover)

import { admin as api } from "../../comum/api.js";
import { $, tabela, mensagem, aoEnviar, preencherSelect } from "../../comum/ui.js";
import { listasDeIds, invalidarIds, atualizarSugestoesDeClientes } from "../dados.js";

const PRODUTO_PADRAO = "PROD-021";

function avisarBaseAlterada() {
  invalidarIds();
  document.dispatchEvent(new CustomEvent("base-alterada"));
}

async function preencherProdutos() {
  const { produtos } = await listasDeIds();
  for (const select of document.querySelectorAll('select[data-lista="produtos"]')) {
    preencherSelect(select, produtos, {
      valor: (p) => p.id,
      rotulo: (p) => `${p.id} — ${p.nome}`,
      selecionado: select.value || PRODUTO_PADRAO,
    });
  }
}

function iniciar() {
  aoEnviar($("#form-inserir"), $("#resultado-inserir"), async (dados) => {
    const resultado = await api.inserirCliente({ ...dados, quantidade: Number(dados.quantidade) });
    avisarBaseAlterada();
    return [mensagem("sucesso", "Cliente e aresta :COMPROU gravados."), tabela(resultado)];
  });

  aoEnviar($("#form-atualizar"), $("#resultado-atualizar"), async (dados) => {
    const resultado = await api.atualizarPreco(dados.produto, Number(dados.preco));
    avisarBaseAlterada();
    return [mensagem("sucesso", "Preço atualizado."), tabela(resultado)];
  });

  aoEnviar($("#form-remover"), $("#resultado-remover"), async (dados) => {
    const r = await api.removerCliente(dados.id.trim());
    avisarBaseAlterada();
    return mensagem("sucesso", `Removido: ${r.cliente_removido} (${r.arestas_removidas} arestas).`);
  });
}

async function aoMostrar() {
  await Promise.all([preencherProdutos(), atualizarSugestoesDeClientes()]);
}

export default { iniciar, aoMostrar };
