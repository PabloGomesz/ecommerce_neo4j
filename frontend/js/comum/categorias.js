// no banco os nomes estão sem acento, aqui corrige pra mostrar

const NOMES = {
  Perifericos: "Periféricos", Audio: "Áudio", Acessorios: "Acessórios",
};

export const nomeDaCategoria = (categoria) => NOMES[categoria] ?? categoria;
