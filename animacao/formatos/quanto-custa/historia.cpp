#include "historia.hpp"
#include "./plano.hpp"
#include "./som.hpp"
Historia historia() {
  EL()["contrib"] = Personagem(personagem("trab2")).usa("palheta2");
  EL()["autorid"] = Personagem(personagem("magn"));
  return {.nq = NQ, .clipes = cenas(), .emendas = trocas(), .som = audio::som};
}
