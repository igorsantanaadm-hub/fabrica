// lugares.hpp : portao de uma cidade russa, na neve. Metros; chao em z = 0.
#pragma once
#include "industria.hpp"
#include "interior.hpp"
const V3 SOL{-.55, .60, -.60};
inline Tinta NEVE() { return mat("#E4ECFA", {.rug = .9}); }
inline Tinta TIJ() { return mtex("tijolo", {.42, .42}, {.alt = "tijolo", .fb = .5, .rug = .9}); }
inline Tinta MAD(const string& c = "#7A5236") { return mat(c, {.rug = .8}); }
inline void neve_base(Mundo& m, double giro) {
  m.ceu("ceu4_dia", {.amb = "#93A8F4", .forca = .80, .rot = giro, .chao = "#B8C4E8"});  m.sol(SOL, 4.0, "#FFE6BE");
  m.chapa(-200, -60, 200, 300, 0, NEVE());
}
inline void torre(Mundo& m, V3 p, double h, const string& cor) {
  m.caixa({2.6, 2.6, h}, {p.x, p.y, h / 2}, mat("#F0E2CC", {.rug = .8}));
  m.torno({{1.0, 0}, {1.0, .9}, {1.55, 1.7}, {1.5, 2.3}, {.95, 3.1}, {.35, 3.8}, {.06, 4.5}}, {p.x, p.y, h}, mat(cor, {.rug = .4}), {.n = 28});
  m.torno({{.05, 0}, {.05, .8}}, {p.x, p.y, h + 4.4}, mat("#F2B83E", {.rug = .3, .met = .5}), {.n = 10});
}
/// casa de madeira com neve no telhado
inline void isba(Mundo& m, V3 p, double w, const string& cor) {
  m.caixa({w, 3, 2.4}, {p.x, p.y, 1.2}, MAD(cor));  auto jan = mat("#FFD98A", {.emi = .7});
  for (int l : {-1, 1}) { m.caixa({.62, .1, .72}, {p.x + l * w * .26, p.y - 1.51, 1.35}, jan);  m.caixa({.80, .06, .90}, {p.x + l * w * .26, p.y - 1.50, 1.35}, mat("#F6EAD2")); m.caixa({w * .62, 3.5, .22}, {p.x + l * w * .27, p.y, 2.95}, NEVE(), {.r = {0, l * .62, 0}}); }
  m.caixa({.5, .5, 1.0}, {p.x + w * .22, p.y + .3, 3.5}, TIJ());
}
inline void rua(Mundo& m, double giro) {
  neve_base(m, giro);  const char* C[] = {"#9A5A3A", "#5E7A9A", "#B07A3A", "#7A4A5A"};
  for (int i = 0; i < 7; i++) isba(m, {-15 + i * 5.0, 7.5 + (i % 2) * .8, 0}, 3.9, C[i % 4]);
  torre(m, {-9, 28, 0}, 8, "#E08A2E");  torre(m, {1, 25, 0}, 10, "#2FA36B");  torre(m, {10, 30, 0}, 8.5, "#7A54C8");
}
inline void lugar_A(Mundo& m) {
  m.ceu("ceu4_dia", {.amb = "#93A8F4", .forca = .80, .rot = 60, .chao = "#B8C4E8"});
  m.sol(SOL, 4.0, "#FFE6BE");
  Tinta neve = mat("#E4ECFA", {.rug = .9}), tij = mtex("tijolo", {.42, .42}, {.alt = "tijolo", .fb = .5, .rug = .9}), mad = mat("#6A4632", {.rug = .8}), ouro = mat("#F2B83E", {.rug = .3, .met = .5});
  m.chapa(-200, -60, 200, 300, 0, neve);
  // muralha com o portao aberto no meio
  for (int l : {-1, 1}) {
    m.caixa({9, 1.0, 3.6}, {l * 6.3, 5.5, 1.8}, tij);  m.caixa({9, 1.2, .16}, {l * 6.3, 5.5, 3.68}, neve);
    m.caixa({1.3, 1.5, 4.9}, {l * 2.3, 5.4, 2.45}, tij);  m.caixa({1.5, 1.7, .18}, {l * 2.3, 5.4, 4.98}, neve);
    for (int i = 0; i < 6; i++) m.caixa({.7, 1.0, .6}, {l * (3.6 + i * 1.3), 5.5, 4.05}, tij), m.caixa({.8, 1.1, .12}, {l * (3.6 + i * 1.3), 5.5, 4.40}, neve);
  }
  m.caixa({4.4, 1.1, .9}, {0, 5.4, 4.0}, tij);  m.caixa({4.5, 1.2, .14}, {0, 5.4, 4.52}, neve);
  // cidade atras: torres com cupula em gota
  int k = 0;
  for (V3 p : {V3(-5.5, 24, 0), V3(.4, 20, 0), V3(6.0, 27, 0)}) {
    double h = 6.5 + (k % 2) * 2.2;  Tinta cor = mat(k == 1 ? "#2FA36B" : k ? "#7A54C8" : "#E08A2E", {.rug = .4});
    m.caixa({2.6, 2.6, h}, {p.x, p.y, h / 2}, mat("#F0E2CC", {.rug = .8}));
    m.torno({{1.0, 0}, {1.0, .9}, {1.55, 1.7}, {1.5, 2.3}, {.95, 3.1}, {.35, 3.8}, {.06, 4.5}}, {p.x, p.y, h}, cor, {.n = 28});
    m.torno({{.05, 0}, {.05, .8}}, {p.x, p.y, h + 4.4}, ouro, {.n = 10});  k++;
  }
  barril(m, {-1.25, -.55, 0}, nullptr, .85);  lampiao(m, {-1.25, -.55, .58}, {}, 1.0);
  caixote(m, {1.75, 1.7, 0}, {.8, .6, .5}, .2);
}

inline void lugar_B(Mundo& m) { rua(m, 100);  barril(m, {-2.0, -.6, 0}, nullptr, .9);  caixote(m, {2.6, 2.2, 0}, {.9, .6, .5}, .3);  caixote(m, {2.7, 2.2, .5}, {.6, .5, .4}, -.1); }
inline void lugar_C(Mundo& m) {
  galeria(m, 14, 4, 5.6, false, "damasco");  m.luz({0, -.5, 3.6}, 90, "#FFD9A0", .3, true);
  m.caixa({4.4, .95, .10}, {0, .35, .80}, mat("#F4EEE6", {.rug = .8}));  m.caixa({4.42, .97, .34}, {0, .35, .62}, mat("#F4EEE6", {.rug = .9}));
  for (int l : {-1, 1}) m.caixa({.14, .8, .5}, {l * 1.9, .35, .25}, MAD());
  for (double x : {-1.25, -.05, 1.15}) m.torno({{.001, 0}, {.10, 0}, {.21, .09}, {.22, .10}, {.19, .10}, {.001, .06}}, {x, .15, .85}, mat("#F8F8FC", {.rug = .3}), {.n = 24}), m.cil(.18, .02, {x, .15, .925}, mat("#D8622E", {.rug = .4}));
  lampiao(m, {-1.95, .05, .85}, {}, .7);
}
inline void lugar_D(Mundo& m) { neve_base(m, 200);  torre(m, {-4.5, 14, 0}, 6, "#E08A2E");  torre(m, {4.8, 15, 0}, 7, "#2FA36B");  pedras(m, {{-1.9, -.9, 0}, {1.8, -.7, 0}, {2.1, .4, 0}}, {.22, .28, .2}, 4); }
inline void lugar_E(Mundo& m) {
  galeria(m, 14, 4, 5.6, false, "damasco");  m.luz({.4, -.6, 3.2}, 80, "#FFD9A0", .3, true);
  m.caixa({1.7, .75, .10}, {.95, .15, .82}, MAD("#8A4A2A"));  m.caixa({1.5, .6, .78}, {.95, .15, .39}, MAD("#6A3620"));
  moedas(m, {1.55, .0, .87});  moedas(m, {1.30, -.08, .87}, {{0, 0, 9}, {.12, .02, 5}});
}
inline void lugar_P(Mundo& m) { rua(m, 100);  barril(m, {1.7, .6, 0}, nullptr, .95); }
inline void lugar_G(Mundo& m) {
  rua(m, 60);  m.cil(.34, 5.2, {1.1, 1.0, 2.6}, mtex("casca", {.6, .6}, {.alt = "casca", .fb = .6, .rug = .9}), {.n = 26});  m.torno({{.62, 0}, {.48, .10}, {.34, .20}}, {1.1, 1.0, 0}, NEVE(), {.n = 22});
  barril(m, {-1.6, -.9, 0});  caixote(m, {3.0, 1.9, 0}, {.9, .6, .5}, .2);
}
inline void lugar_H(Mundo& m) {
  neve_base(m, 60);  for (int l : {-1, 1}) { m.caixa({9, 1.0, 3.4}, {l * 6.6, 5.5, 1.7}, TIJ());  m.caixa({9, 1.2, .16}, {l * 6.6, 5.5, 3.48}, NEVE()); }
  torre(m, {.6, 20, 0}, 7, "#7A54C8");
  m.caixa({.16, .16, 1.15}, {-.55, 2.0, .57}, MAD());  for (int i = 0; i < 8; i++) m.caixa({.40, .11, .13}, {-.35 + i * .40, 2.0, 1.05}, mat(i % 2 ? "#F6F2EA" : "#D8322E", {.rug = .6}));
  caixote(m, {2.3, -.5, 0}, {.7, .5, .45}, .15);
}
inline void lugar_I(Mundo& m) {
  m.ceu("ceu4_noite", {.amb = "#5468C8", .forca = .55, .chao = "#5A4A6C"});  m.sol(SOL, .5, "#B8CCFF");
  m.chapa(-9, -8, 9, 5, 0, mtex("tabuas", {.4, .4}, {.alt = "tabuas_alt", .fb = .4, .rug = .8}));  m.caixa({18, .2, 6}, {0, 3.4, 3}, MAD("#7A5236"));  for (int i = 0; i < 9; i++) m.caixa({18, .1, .05}, {0, 3.27, .4 + i * .55}, MAD("#4E3222"));
  m.caixa({1.0, .06, 1.1}, {-1.9, 3.26, 1.9}, mat("#6E90E8", {.emi = .7}));  m.caixa({1.12, .1, .07}, {-1.9, 3.22, 1.9}, MAD("#4E3222"));  m.caixa({.07, .1, 1.2}, {-1.9, 3.22, 1.9}, MAD("#4E3222"));
  m.caixa({2.3, .85, .10}, {.55, .1, .74}, MAD("#A8703E"));  for (int l : {-1, 1}) m.caixa({.13, .7, .7}, {.55 + l * .95, .1, .35}, MAD("#6A4630"));
  // caixaozinho aberto, so da barba
  auto cx = MAD("#C8803E");  m.caixa({.78, .40, .05}, {.62, -.02, .82}, cx);  for (int l : {-1, 1}) m.caixa({.78, .04, .20}, {.62, -.02 + l * .20, .90}, cx), m.caixa({.04, .42, .20}, {.62 + l * .38, -.02, .90}, cx);
  lampiao(m, {-.30, .02, .79}, {}, 1.0);  m.luz({-.2, -.9, 1.7}, 55, "#FFB860", .12, true);  m.luz({1.2, -1.2, 2.2}, 30, "#FFC880", .2);
}
inline void lapide(Mundo& m, V3 p, double w = 1.05, double h = 1.3) { auto t = mat("#8E96A8", {.rug = .85});  m.caixa({w, .24, h}, {p.x, p.y, h / 2}, t, {.bis = .06});  m.cil(w / 2, .24, {p.x, p.y, h}, t, {.r = {PI / 2, 0, 0}, .n = 36});  m.torno({{w * .85, 0}, {w * .6, .09}, {.001, .16}}, {p.x, p.y - .05, 0}, NEVE(), {.n = 24}); }
inline void cemiterio(Mundo& m, double giro) { neve_base(m, giro);  torre(m, {-6, 24, 0}, 7, "#2FA36B");  torre(m, {7, 27, 0}, 8, "#E08A2E");  for (int i = 0; i < 6; i++) lapide(m, {-7.5 + i * 3.0, 6.5 + (i % 2) * 1.6, 0}, .8, .9);  cerca(m, {-14, 11, 0}, {14, 11, 0}); }
inline void lugar_J(Mundo& m) { cemiterio(m, 60);  lapide(m, {-.35, .8, 0});  lampiao(m, {-1.35, -.4, 0}, {}, 1.0); }
inline void lugar_K(Mundo& m) { cemiterio(m, 60);  lapide(m, {-1.0, 1.0, 0}, .85, 1.0);  lapide(m, {.45, .8, 0}, 1.25, 1.3); }
