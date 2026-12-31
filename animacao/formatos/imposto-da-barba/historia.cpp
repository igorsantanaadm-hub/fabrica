// A sua historia comeca aqui. Edite nesta ordem: roteiro.tsv, plano.hpp (camera), lugares.hpp (cenario), personagens.hpp, som.hpp.
#include "historia.hpp"
#include "plano.hpp"
#include "./som.hpp"
Historia historia() {
  // personagem novo: copie um do elenco e troque a roupa, o chapeu ou o cabelo
  // EL()["inventora"] = Personagem(personagem("ruiva")).veste(terno({"#FFD868", "#F2B32E", "#C98A18", "#80520C"})).usa("cartola");
  EL()["barbudo"] = Personagem(personagem("otis")).veste(simples({"#F0565A", "#D8262F", "#B41E28", "#7A121E"}, "#F2B632")).comBarba("#8A5230", {"#B4703E", "#8A5230", "#54301C"}).usa("");
  EL()["oficial"] = Personagem(personagem("major")).veste(farda()).usa("quepe");
  const vector<string> BB{"#B4703E", "#8A5230", "#54301C"};  Tecido vm{"#F0565A", "#D8262F", "#B41E28", "#7A121E"};
  EL()["barbinha"] = EL()["barbudo"];
  EL()["conv1"] = Personagem(personagem("riso2")).veste(casaca_v({"#F0565A", "#D8262F", "#C41E28", "#8A121E"}));  EL()["conv1b"] = EL()["conv1"].comBarba("#8A5230", BB);
  EL()["conv2"] = Personagem(personagem("trab2")).veste(simples({"#F08A5A", "#DE5A2E", "#B8421E", "#7A2A12"}));  EL()["conv2b"] = EL()["conv2"].comBarba("#D9D6D8");
  EL()["conv3"] = Personagem(personagem("trab1")).veste(simples({"#E86A8A", "#C83A5E", "#A02846", "#6A162C"}));  EL()["conv3b"] = EL()["conv3"].comBarba("#8A5230", BB);
  EL()["czar"] = Personagem(personagem("major")).veste(farda({"#4CC87A", "#1FA356", "#178446", "#0E542C"}, "#0E3E22", "#F2B632")).usa("cartola");
  EL()["oficialm"] = EL()["oficial"];  EL()["campones"] = Personagem(personagem("barbudo")).veste(simples({"#D88A5A", "#B8522E", "#94401E", "#5E2612"}, "#5E3820"));
  EL()["carpin"] = Personagem(personagem("trab1")).veste(avental()).usa("");  EL()["cobrador"] = Personagem(personagem("juiz2"));
  return {.nq = NQ, .clipes = cenas(), .emendas = trocas(), .som = audio::som};
}
