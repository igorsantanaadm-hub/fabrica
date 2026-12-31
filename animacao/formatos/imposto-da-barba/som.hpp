// som.hpp : trilha e efeitos provisorios, ate a gravacao da voz
#pragma once
#include <som.hpp>
namespace audio {
inline void som(Mesa& M) {
  M.pancadas = {{328, 4, .8}, {758, 5, 2.0}, {1048, 5, .6}};  M.cam = -14;
  auto& X = M.X;
  X.amb(norm(vento(5, 1)), 0, 169, -28);  X.amb(norm(vento(5, 4)), 328, 430, -28);  X.amb(norm(vento(5, 2)), 486, 758, -28);  X.amb(norm(vento(5, 3)), 882, 1107, -26);
  X(pop(500, 1300), 58, -13, 0);  X(pop(300, 700), 143, -14, .2);
  for (int q : {238, 264, 292}) X(estalo(300, 1400), q, -13), X(baque(.25, 90, 1), q + 14, -17);
  X(pop(800, 1600), 404, -15);  X(baque(.4, 60, 1), 470, -11);  X(pop(500, 1300), 498, -14);  X(pop(300, 1100), 551, -12);
  X(pop(400, 900), 640, -12);  X(pop(500, 1300), 740, -14);  X(baque(.2, 120, 1), 816, -18);  X(pop(500, 900), 966, -13);  X(baque(.5, 50, 1), 1050, -10);  X(pop(400, 1400), 1078, -11);
  auto& m = M.musica(15, 6);
  const char* baixos[] = {"C3", "F2", "G2", "C3"};  const char* acordes[] = {"E4 G4 C5", "F4 A4 C5", "F4 G4 B4", "E4 G4 C5"};
  for (int i = 0; i < 72; i++) { int c = (i / 4) % 4;  bool calmo = i >= 50 && i < 58;
    m.toca("baixo", baixo, i, baixos[c], .6, .9, calmo ? -18 : -12);  if (!calmo) m.ac("dedo", pizz, i + .5, acordes[c], .3, como(.8, -16, .2)), m.toca("perc", bumbo, i, {}, 0, i % 2 ? .5 : .8, -15); }
  for (int v : {0, 16, 32, 58}) m.mel("sopro", assobio, v, "G4:.5! G4:.25 G4:.25 C5:1! E5:.5 C5:.5 G5:1! F5:.5 D5:.5 C5:1 A4:.5 C5:.5 F5:1! E5:.5 D5:.5 C5:1!", como(1, -19, .15, -10), 1);
}
}  // namespace audio
