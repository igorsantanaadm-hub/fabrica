#pragma once
#include <som.hpp>
namespace audio {
inline void som(Mesa& M) {
  M.pancadas = {{150, 4, .5}, {518, 6, 1.2}};  M.cam = -14;  auto& X = M.X;
  X(pop(500, 1300), 2, -12, 0);  for (int q = 98; q < 150; q += 4) X(tinido(), q, -24, q % 8 ? -.2 : .2);  X(baque(.45, 55, 1), 150, -9);
  for (int q = 198; q < 312; q += 5) X(pop(400 + q % 7 * 60, 800), q, -23, q % 2 ? -.3 : .3);  X(pop(700, 1700), 348, -13);  for (int q = 422; q < 460; q += 4) X(baque(.15, 140, 1), q, -21);  X(pop(300, 1100), 526, -11);
  auto& m = M.musica(14, 0);  const char* b[] = {"A2", "F2", "G2", "E2"};  const char* a[] = {"A3 C4 E4", "A3 C4 F4", "B3 D4 G4", "G#3 B3 E4"};
  for (int i = 0; i < 41; i++) { int c = (i / 4) % 4;  if (i >= 37) continue;  m.toca("baixo", baixo, i, b[c], .6, .9, -12);  m.ac("dedo", pizz, i + .5, a[c], .3, como(.8, -16, .2));  m.toca("perc", bumbo, i, {}, 0, i % 2 ? .5 : .8, -15); }
}
}  // namespace audio
