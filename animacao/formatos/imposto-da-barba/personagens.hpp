// personagens.hpp : barbudo generico de vermelho e guarda generico de azul. Ninguem real.
#pragma once
#include "historia.hpp"
const int RECIBO = 62;                       // quadro da palavra "recibo" (provisorio)
/// etiqueta PAGO presa na barba. Origem na cabeca, y para baixo
inline void etiqueta(Canvas& c, double q) {
  double t = q - (RECIBO - 5);  if (t < 0) return;
  c.save();  c.translate(.02, .56);  c.rotate(14 * std::sin(t * .45) * std::exp(-t * .07));  c.scale(salta(t));
  c.drawLine(0, -.02, 0, .15, S(.030, "#8A5A3A"));
  cheio(c, ret(-.30, .13, .30, .43, .05), F(gl({0, .13}, {0, .43}, {"#FFF6DC", "#F2DDA8"})), .034);
  c.drawPath(el(0, .175, .025, .025), F("#6A4632"));
  letra(c, "PAGO", 0, .355, .155, "#D8262F", 0, .0, "#D8262F");
  c.restore();
}
/// gorro russo de pele, no lugar do chapeu do elenco
inline void gorro(Canvas& c) {
  cheio(c, cur({{-.50, -.20}, {-.44, -.52}, {-.20, -.70}, {.08, -.73}, {.34, -.62}, {.48, -.40}, {.50, -.20}, {0, -.26}}, true, .7), F(gl({-.3, -.7}, {.3, -.2}, {"#B87A48", "#8E5832", "#5E3820"})), .040);
  Linha L;  for (int i = 0; i < 22; i++) { double a = 2 * PI * i / 22, k = i % 2 ? 1.0 : .88;  L.push_back({.60 * k * std::cos(a), -.24 + .155 * k * std::sin(a)}); }
  cheio(c, cur(L, true, .6), F(gl({0, -.40}, {0, -.08}, {"#F6E4C8", "#DDBE94", "#B08A5C"})), .038);
}
inline void navalha(Canvas& c, const EmCena& e) {
  c.save();  c.translate(e.D.x, e.D.y);  c.rotate(112);
  cheio(c, ret(-.06, -.06, .30, .05, .04), F("#7A3A2C"), .030);
  cheio(c, pol({{-.04, -.05}, {-.62, -.12}, {-.66, .07}, {-.04, .05}}), F(gl({-.3, -.12}, {-.3, .07}, {"#FFFFFF", "#C4D0E0", "#8E9CB4"})), .030);
  c.restore();
}
inline void cena_A(Quadro& Q, int q) {
  static const Ator barbudo("barbudo", V3(-.28, .5, 0),
      {{0, G().E(-.42, .90).D(.42, .90).r(14)}, {26, G().E(-.45, .75).D(.50, .70).inc(-4)}, {54, G().E(-.55, .55).D(.55, .55).inc(0).cab(-4).r(0)}},
      {{0, "neutro"}, {14, "medo"}, {52, "esperto"}, {62, "orgulho"}}, 0, 89,
      Op().U(.64).sem(2).olhar({{0, nullptr}, {12, V3(.9, .4, 1.3)}, {52, nullptr}}).frente([](Canvas& c, const EmCena& e) { gorro(c); etiqueta(c, e.q); }));
  static const Ator guarda("oficial", {{0, {1.55, .75}}, {24, {.88, .68}}},
      {{0, G().r(-50).D(.62, -.25)}, {24, G().r(-35).D(.50, -.30).inc(-6)}, {60, G().D(.62, .15).inc(5).r(-20)}},
      {{0, "bravo"}, {24, "esperto"}, {60, "susto"}, {72, "triste"}}, 0, 89,
      Op().U(.62).sem(5).olhar({{0, V3(-.28, .5, 1.3)}}).frente(navalha));
  pinta(Q, q, guarda, barbudo);
  exclama(Q, q, {.88, .68, 2.05}, 60);
  // neve caindo
  Q.pinta([&](Canvas& c) { Sorte r(9); for (int i = 0; i < 70; i++) { double x = r.entre(0, 1080), y0 = r.entre(0, 1920), v = r.entre(4, 11), t = r.entre(3, 8); c.drawPath(el(x + 18 * std::sin(q * .06 + i), std::fmod(y0 + v * q, 1920.), t, t), F("#FFFFFF", .75)); } });
}
inline double passo01(double t) { t = limita(t, 0., 1.); return t * t * (3 - 2 * t); }
inline void neve(Quadro& Q, double q, int n = 60) { Q.pinta([&](Canvas& c) { Sorte r(9); for (int i = 0; i < n; i++) { double x = r.entre(0, 1080), y0 = r.entre(0, 1920), v = r.entre(4, 11), t = r.entre(3, 8); c.drawPath(el(x + 18 * std::sin(q * .06 + i), std::fmod(y0 + v * q, 1920.), t, t), F("#FFFFFF", .75)); } }); }
/// barba solta; (0,0) = meio do alto, largura ~.88, altura ~.6
inline void barba_solta(Canvas& c, double k = 1, double r = 0, double alt = 1) {
  c.save();  c.rotate(r);  c.scale(k, k * alt);
  cheio(c, cur({{-.44, 0}, {-.22, .05}, {0, .02}, {.22, .05}, {.44, 0}, {.40, .32}, {.23, .50}, {0, .59}, {-.23, .50}, {-.40, .32}}, true, 1), F(gl({-.4, 0}, {.4, .5}, {"#B4703E", "#8A5230", "#54301C"})), .045);
  for (double x : {-.24, -.12, .0, .12, .24}) c.drawPath(cur({{x, .16}, {x + .02, .30}, {x - .01, .44 - std::fabs(x) * .3}}), S(.016, "#54301C"));
  c.restore();
}
/// placa de madeira com duas linhas de texto
inline void placa(Quadro& Q, double q, V3 P, double U, const string& a, const string& b = "", double w = 1.0, double t = .42) {
  parede(Q, q, P, U, [=](Canvas& c) {
    double h = b.empty() ? .62 : .98;  cheio(c, ret(-.07, -.1, .07, P.z / U, .02), F("#6A4632"), .045);
    cheio(c, ret(-w, -h, w, 0, .06), F(gl({0, -h}, {0, 0}, {"#D8A468", "#A8703E"})), .055);
    letra(c, a, 0, b.empty() ? -.16 : -.56, t, "#FFF6DC", w * 1.8);  if (!b.empty()) letra(c, b, 0, -.14, t * .86, "#FFD23E", w * 1.8);
  }, Caixa{-w - .2, w + .2, -1.2, P.z / U + .1});
}
/// cavalo de lado, olhando para a esquerda; origem no chao. barbudo = com barba
inline void cavalo(Canvas& c, double q) {
  Degrade pelo = gl({0, -2.2}, {0, -.6}, {"#F4F2F6", "#D4D0DC", "#A8A2B8"});  double b = .02 * std::sin(q * .15);
  for (double x : {.95, .20}) for (double d : {.16, 0.}) { cheio(c, ret(x + d - .09, -.95, x + d + .09, -.03, .05), F(d > 0 ? "#A8A2B8" : "#D4D0DC"), .045);  cheio(c, ret(x + d - .12, -.14, x + d + .10, 0, .03), F("#3A2620"), .04); }
  cheio(c, cur({{1.22, -1.45}, {1.58, -1.2}, {1.52, -.6}, {1.36, -.75}, {1.30, -1.1}}, true, .7), F("#5E5872"), .045);
  cheio(c, cur({{-.05, -1.35 + b}, {.35, -1.62 + b}, {1.0, -1.58 + b}, {1.32, -1.30 + b}, {1.22, -.88}, {.6, -.80}, {.02, -.90}}, true, .8), F(pelo), .06);
  cheio(c, cur({{.42, -1.45 + b}, {.05, -2.05 + b}, {-.22, -2.22 + b}, {-.38, -1.98 + b}, {-.12, -1.30 + b}, {.10, -1.05 + b}}, true, .7), F(pelo), .06);
  cheio(c, cur({{.45, -1.55 + b}, {.20, -2.08 + b}, {-.08, -2.36 + b}, {-.12, -2.16 + b}, {.10, -1.80 + b}, {.28, -1.48 + b}}, true, .8), F("#5E5872"), .045);
  c.save();  c.translate(-.20, -2.12 + b);  c.rotate(-6 + 5 * std::sin(q * .12));
  c.save();  c.translate(-.42, .16);  barba_solta(c, .95, 12 + 5 * std::sin(q * .2));  c.restore();
  cheio(c, cur({{.12, -.24}, {-.20, -.20}, {-.62, .02}, {-.76, .16}, {-.68, .32}, {-.40, .32}, {.02, .24}, {.18, .02}}, true, .8), F(pelo), .055);
  cheio(c, pol({{.0, -.20}, {.10, -.50}, {.18, -.18}}), F("#D4D0DC"), .045);
  cheio(c, el(-.16, -.02, .10, .11), F("#FFFFFF"), .035);  c.drawPath(el(-.19, .0, .045, .05), F("#1A1420"));  c.drawPath(el(-.66, .12, .03, .035), F("#3A2018"));  c.drawPath(cur({{-.70, .24}, {-.56, .27}, {-.42, .22}}), S(.03));
  c.restore();
}
/// bode de lado, olhando para a esquerda
inline void bode(Canvas& c, double q) {
  Degrade p = gl({0, -1.1}, {0, -.3}, {"#FFFFFF", "#ECE6EC", "#B8AEC4"});  for (double x : {.05, .20, .62, .76}) cheio(c, ret(x - .05, -.5, x + .05, 0, .03), F("#D8D0DC"), .04);
  cheio(c, cur({{-.02, -.82}, {.4, -.92}, {.86, -.84}, {.92, -.55}, {.5, -.40}, {.02, -.48}}, true, .8), F(p), .05);  cheio(c, pol({{.88, -.80}, {1.06, -.98}, {.96, -.68}}), F("#ECE6EC"), .04);
  c.save();  c.translate(-.10, -1.02);  c.rotate(4 * std::sin(q * .2));
  for (double d : {.10, .0}) c.drawPath(cur({{.05 + d, -.16}, {.16 + d, -.42}, {.36 + d, -.46}}), S(.11)), c.drawPath(cur({{.05 + d, -.16}, {.16 + d, -.42}, {.36 + d, -.46}}), S(.06, "#C8A878"));
  c.save();  c.translate(-.14, .14);  barba_solta(c, .46, 6, 1.35);  c.restore();
  cheio(c, cur({{.18, -.16}, {-.08, -.20}, {-.36, .02}, {-.34, .18}, {-.05, .22}, {.18, .12}}, true, .8), F(p), .05);  cheio(c, pol({{.12, -.10}, {.36, -.02}, {.14, .04}}), F("#D8D0DC"), .04);
  cheio(c, el(-.06, -.03, .065, .075), F("#FFFFFF"), .028);  c.drawPath(el(-.08, -.02, .03, .034), F("#1A1420"));  c.drawPath(cur({{-.32, .11}, {-.20, .13}, {-.10, .09}}), S(.025));
  c.restore();
}
inline double& giroCab() { static thread_local double g = 0; return g; }
inline Op comGorro() { return Op().U(.63).extra([](Pose& p, double) { giroCab() = p.ang; }).frente([](Canvas& c, const EmCena&) { c.save(); c.rotate(giroCab()); c.translate(0, -.05); gorro(c); c.restore(); }); }
inline void cena_B(Quadro& Q, int q) {
  static const Ator a("barbudo", {{81, {-3.6, 2.6}}, {178, {-1.9, 2.6}}}, {{81, G()}}, {{81, "calmo"}}, 81, 178, comGorro());
  pinta(Q, q, a);
  placa(Q, q, V3(-.95, 1.0, 1.15), .62, "RÚSSIA", "1698", 1.0);
  parede(Q, q, V3(.75, 1.7, 0), .72, [q](Canvas& c) { cavalo(c, q); }, Caixa{-1.4, 1.9, -2.9, .2}, {1, 0, 0}, Sp().chao(0));
  exclama(Q, q, {.15, 1.7, 2.35}, 143, "?", "#FFD23E", 1.1, 34);  neve(Q, q);
}
// ---- C: a festa
const int CORTES[3] = {238, 264, 292};
inline void cena_C(Quadro& Q, int q) {
  static const double X[3] = {-1.25, -.05, 1.15};  static const char* N[3] = {"conv1", "conv2", "conv3"};
  static const vector<Ator> com = [] { vector<Ator> v; for (int i = 0; i < 3; i++) v.emplace_back(string(N[i]) + "b", V3(X[i], 1.15, 0), Gestos{{160, G().r(i * -8 + 8)}, {CORTES[i] - 16, G().E(-.55, -.3).D(.55, -.3)}}, vector<CaraEm>{{160, "feliz"}, {216, "duvida"}, {CORTES[i] - 16, "medo"}}, 160, 337, Op().U(.60).sem(i)); return v; }();
  static const vector<Ator> sem = [] { vector<Ator> v; for (int i = 0; i < 3; i++) v.emplace_back(N[i], V3(X[i], 1.15, 0), Gestos{{160, G()}, {CORTES[i], G().E(-.30, .16).D(.30, .16)}}, vector<CaraEm>{{160, "susto"}, {CORTES[i] + 14, "triste"}}, 160, 337, Op().U(.60).sem(i)); return v; }();
  static const Ator czar("czar", {{160, {-2.9, 1.8}}, {205, {-2.0, 1.8}}, {230, {-.65, 1.22}}, {242, {-.65, 1.22}}, {250, {-.05, 1.85}}, {259, {.55, 1.22}}, {268, {.55, 1.22}}, {277, {1.15, 1.85}}, {287, {1.80, 1.25}}, {298, {1.85, 1.3}}}, {{160, G().D(.62, -.5)}, {230, G().D(.75, -.05)}, {242, G().D(.62, -.5)}, {258, G().D(.75, -.05)}, {268, G().D(.62, -.5)}, {285, G().D(.75, -.05)}, {298, G().D(.6, -.6).E(-.6, -.6)}}, {{160, "esperto"}, {238, "feliz"}, {296, "orgulho"}}, 160, 337, Op().U(.68).sem(7).frente(navalha));
  Fila f;  entra(f, czar);  for (int i = 0; i < 3; i++) { if (q < CORTES[i]) entra(f, com[i]); else entra(f, sem[i]); }  pinta(Q, q, f);
  for (int i = 0; i < 3; i++) { double t = q - CORTES[i];  if (t < 0) continue;  double u = min(t / 14., 1.);  V3 P{X[i] + .02, 1.0 - .85 * u, 1.42 - .47 * u + 1.1 * u * (1 - u)};  if (i < 2 && t > 40) continue;
    parede(Q, q, P, .50, [=](Canvas& c) { c.translate(0, u < 1 ? 0 : -.16); barba_solta(c, u < 1 ? 1 : .62, u < 1 ? 360 * u : 0); }, Caixa{-.8, .8, -.8, .8}); if (t >= 14 && t < 26) poeira(Q, q, V3(X[i], .15, 1.0), .34, CORTES[i] + 14, 6, Po().cor({"#B84A1E", "#D8622E", "#F6A860"})); }
}
// ---- D: o ceu olha a barba
inline void cena_D(Quadro& Q, int q) {
  const V3 ceu{0, 2, 9};
  static const Ator m("barbudo", V3(0, .6, 0), {{319, G()}, {356, G().E(-.20, .12).D(.20, .12).cab(-4)}, {404, G().E(-.62, -.1).D(.62, -.1)}}, {{319, "neutro"}, {352, "medo"}, {404, "uau"}}, 319, 439, comGorro().sem(1).olhar({{319, nullptr}, {346, ceu}, {408, nullptr}}));
  static const Ator e("conv2b", V3(-1.05, 1.3, 0), {{319, G().r(15)}, {360, G().E(-.2, .12).D(.2, .12)}}, {{319, "medo"}}, 319, 439, Op().U(.60).sem(3).olhar({{319, ceu}, {410, V3(0, .6, 1.2)}}));
  static const Ator d("conv3b", V3(1.05, 1.3, 0), {{319, G().r(-15)}, {366, G().E(-.2, .12).D(.2, .12)}}, {{319, "medo"}}, 319, 439, Op().U(.60).sem(5).olhar({{319, ceu}, {412, V3(0, .6, 1.2)}}));
  pinta(Q, q, e, d, m);
  if (q >= 402) { double k = min((q - 402) / 8., 1.);  V2 p = Q.proj(q, V3(0, .45, 1.22)).p;  Q.pinta([&](Canvas& c) { c.drawPath(pol({{p.x - 60, -20}, {p.x + 60, -20}, {p.x + 165, p.y + 80}, {p.x - 165, p.y + 80}}), F(gl({p.x, 0}, {p.x, p.y + 80}, {{"#FFF6C0", .85 * k}, {"#FFE27A", .28 * k}}))); });  Q.brilho(p.x, p.y, 120 * k, "#FFE27A");  for (int i = 0; i < 5; i++) { double a = i * 1.26 + q * .03;  Q.estrela(p.x + 190 * std::cos(a), p.y + 150 * std::sin(a), 26 + 8 * std::sin(q * .4 + i), "#FFFFFF"); } }
  neve(Q, q, 40);
}
// ---- E: o imposto
inline void regua(Canvas& c, const EmCena& e) {
  c.save();  c.translate(e.E.x, e.E.y);  c.rotate(4);  cheio(c, ret(-.95, -.10, .10, .10, .02), F(gl({0, -.1}, {0, .1}, {"#FFE27A", "#F2B83E"})), .035);  for (int i = 0; i < 12; i++) c.drawLine(-.90 + i * .08, -.10, -.90 + i * .08, i % 3 ? -.03 : .03, S(.018));  c.restore();
}
inline void cena_E(Quadro& Q, int q) {
  static const Ator b("barbudo", V3(-.75, .55, 0), {{421, G().r(25)}, {458, G().inc(-7).E(-.5, .5).D(.45, .7)}}, {{421, "duvida"}, {456, "susto"}, {476, "triste"}}, 421, 495, comGorro().olhar({{421, V3(.6, .9, 1.4)}}));
  static const Ator c("czar", {{421, {.95, .95}}, {450, {.40, .70}}}, {{421, G().E(-.4, .3).D(.4, .3)}, {446, G().E(-.72, .30).D(.45, .4).inc(-5)}}, {{421, "foco"}, {450, "esperto"}, {472, "feliz"}}, 421, 495, Op().U(.68).sem(4).olhar({{440, V3(-.75, .5, 1.15)}}).frente(regua));
  pinta(Q, q, b, c);  titulo(Q, q, 470, 495, "IMPOSTO!", V2{540, 440}, 170, "#FFD23E");
  if (q >= 470) moedas(Q, q, 470, V3(-.75, .5, 1.2), V3(1.4, .1, 1.0), 8);
}
// ---- P: a ficha (F no plano)
inline void ficha(Canvas& c, double q) {
  cheio(c, el(0, 0, 1, 1), F(gl({-.7, -.7}, {.7, .7}, {"#F6C890", "#D8894A", "#9A5628"})), .06);  c.drawPath(el(0, 0, .86, .86), S(.03, "#8A4A22"));
  letra(c, "DINHEIRO", 0, -.44, .23, "#6A3416", 1.2, 0, "#6A3416");  letra(c, "RECEBIDO", 0, -.20, .23, "#6A3416", 1.3, 0, "#6A3416");
  double k = q < 551 ? .62 : .62 + 1.25 * salta(q - 551);  c.drawPath(cur({{-.36, .10}, {-.14, .0}, {0, .09}, {.14, .0}, {.36, .10}, {.14, .17}, {0, .13}, {-.14, .17}}, true, .8), F("#54301C"));
  c.save();  c.translate(0, .20);  barba_solta(c, k);  c.restore();
}
inline void cena_P(Quadro& Q, int q) {
  static const Ator b("barbinha", V3(-.45, .7, 0), {{477, G()}, {500, G().D(.80, -.15)}, {553, G().D(.80, -.15).inc(-6)}}, {{477, "calmo"}, {500, "orgulho"}, {553, "susto"}}, 477, 586, comGorro().olhar({{500, V3(.6, .5, 1.5)}}));
  pinta(Q, q, b);  double k = q < 498 ? 0 : salta(q - 498);  if (k > .02) parede(Q, q, V3(.52, .45, 1.38), .42 * k, [q](Canvas& c) { c.rotate(4 * std::sin(q * .1)); ficha(c, q); }, Caixa{-1.3, 1.3, -1.2, 1.8});
  neve(Q, q, 45);
}
// ---- G: a fuga
inline void cena_G(Quadro& Q, int q) {
  static const Ator b("barbudo", {{568, {-2.6, 1.1}}, {612, {.4, 1.45}}, {622, {1.1, 1.62}}}, {{568, G().E(-.6, -.3).D(.6, -.3)}, {622, G().E(-.12, .9).D(.12, .9)}}, {{568, "grita"}, {622, "medo"}}, 568, 699, comGorro().sem(2));
  static const Ator g("oficial", {{568, {-4.6, .7}}, {632, {-.55, .55}}}, {{568, G().D(.6, -.5)}, {634, G().D(.55, -.2).E(-.35, .2).r(35)}, {668, G().D(.62, -.4).inc(5)}}, {{568, "furia"}, {634, "duvida"}, {664, "esperto"}}, 568, 699, Op().U(.64).sem(5).olhar({{634, V3(2.6, .6, 1.4)}, {660, V3(1.0, 1.0, 1.2)}}).frente(navalha));
  if (q < 624) pinta(Q, q, b);
  if (q >= 640) { double k = salta(q - 640);  parede(Q, q, V3(.80, 1.02, 1.36), .70 * k, [q](Canvas& c) { c.rotate(72 + 4 * std::sin(q * .35)); barba_solta(c, 1.1); }, Caixa{-1.1, .9, -.9, .9}); }
  pinta(Q, q, g);  exclama(Q, q, {-.55, .55, 2.15}, 662);  neve(Q, q);
}
// ---- H: a cancela
inline void cena_H(Quadro& Q, int q) {
  placa(Q, q, V3(-.62, 1.75, 2.18), .56, "BARBA:", "PAGUE AQUI", 1.15, .36);
  static const Ator g("oficialm", V3(-.45, 1.25, 0), {{681, G().r(20).D(.62, .1)}, {732, G().D(.75, .05).inc(6)}}, {{681, "ordem"}, {736, "esperto"}}, 681, 767, Op().U(.62).sem(3).olhar({{681, V3(.7, 1.1, 1.3)}, {728, V3(.9, .5, .7)}}));
  static const Ator c("campones", {{681, {.75, 1.45}}, {704, {.75, 1.45}}, {734, {1.7, 2.5}}}, {{681, G().E(-.6, .15)}, {704, G()}}, {{681, "triste"}}, 681, 767, comGorro().sem(4));
  pinta(Q, q, g, c);  if (q < 716) moedas(Q, q, 690, V3(.45, 1.3, 1.1), V3(-.05, 1.2, 1.0), 4);
  double x = q < 734 ? 2.6 - 2.2 * passo01((q - 700) / 34.) : .40;  parede(Q, q, V3(x, .55, 0), .82, [q](Canvas& c) { bode(c, q); }, Caixa{-.8, 1.3, -1.8, .2}, {1, 0, 0}, Sp().chao(0));
  exclama(Q, q, {x - .1, .5, 1.45}, 740, "?", "#FFD23E", 1.0, 27);  neve(Q, q);
}
// ---- I: o caixaozinho
inline void cena_I(Quadro& Q, int q) {
  static const Ator c("carpin", V3(-.55, .95, 0), {{749, G().r(15).E(-.3, .5).D(.4, .4)}, {812, G().E(-.18, .35).D(.18, .35).cab(8)}}, {{749, "calmo"}, {800, "triste"}}, 749, 891, Op().U(.64).olhar({{749, V3(.6, 0, .95)}}));
  pinta(Q, q, c);
  double u = passo01((q - 790) / 24.);  V3 P{-.05 + .67 * u, .35 - .40 * u, 1.35 - .30 * u + .35 * u * (1 - u)};  parede(Q, q, P, .50, [=](Canvas& k) { barba_solta(k, .98, 6 * (1 - u)); }, Caixa{-.7, .7, -.4, .9}, {1, 0, 0}, Sp().prof(true));
  parede(Q, q, V3(.62, -.27, .90), .50, [](Canvas& k) { cheio(k, ret(-.78, -.22, .78, .20, .03), F(gl({0, -.2}, {0, .2}, {"#D8985A", "#A8662E"})), .045); letra(k, "BARBA", 0, .09, .25, "#FFF6DC", 0, .14); }, Caixa{-.9, .9, -.4, .4});
  if (q >= 850) Q.pinta([&](Canvas& k) { V2 p = Q.proj(q, V3(-.55, .8, 1.55)).p;  double t = std::fmod(q - 850., 26.);  k.drawPath(el(p.x + 60, p.y + t * 9, 11, 16), F("#7CC8FF", .9)); });
}
// ---- J e K: lapides
inline void gravado(Quadro& Q, double q, V3 P, double U, const string& a, const string& b, double w) { parede(Q, q, P, U, [=](Canvas& c) { letra(c, a, 0, -.10, .34, "#3A3E50", w, 0, "#3A3E50"); if (!b.empty()) letra(c, b, 0, .32, .34, "#3A3E50", w, 0, "#3A3E50"); }, Caixa{-1.2, 1.2, -.6, .6}); }
inline void cena_J(Quadro& Q, int q) {
  gravado(Q, q, V3(-.35, .66, 1.12), .62, "CZAR", "1725", 1.4);
  static const Ator c("cobrador", {{873, {4.2, .9}}, {915, {4.2, .9}}, {956, {.72, .60}}}, {{873, G().E(-.4, .4)}, {956, G().E(-.72, .15).r(-25)}, {976, G().E(-.42, .9).r(0)}}, {{873, "neutro"}, {976, "calmo"}}, 873, 1004, Op().U(.64).olhar({{950, V3(-.3, .7, 1.0)}, {982, nullptr}}));
  pinta(Q, q, c);
  if (q >= 966) { double k = salta(q - 966);  parede(Q, q, V3(-.22, .62, .52), .56 * k, [](Canvas& k) { k.rotate(-7); cheio(k, ret(-.46, -.30, .46, .32, .02), F("#FFFDF4"), .035); letra(k, "BOLETO", 0, -.08, .20, "#D8262F", 0, 0, "#D8262F"); for (int i = 0; i < 17; i++) k.drawRect(-.38 + i * .045, .02, -.38 + i * .045 + (i % 3 ? .014 : .028), .23, F("#1A1420")); }, Caixa{-.7, .7, -.5, .5}); }
  neve(Q, q);
}
inline void cena_K(Quadro& Q, int q) {
  gravado(Q, q, V3(-1.0, .86, .90), .52, "CZAR", "1725", 1.2);
  gravado(Q, q, V3(.45, .66, 1.36), .62, "IMPOSTO", q < 1050 ? "" : "1772", 1.6);  if (q >= 1050 && q < 1062) poeira(Q, q, V3(.45, .6, 1.05), .4, 1050, 7, Po().cor({"#8E96A8", "#B8C0D0", "#E4ECFA"}));
  if (q >= 1078) { double k = salta(q - 1078);  parede(Q, q, V3(.45, .60, .88), .80 * k, [q](Canvas& c) { c.rotate(3 * std::sin(q * .3)); barba_solta(c, 1.0, 0, 1.15); }, Caixa{-.8, .8, -.4, 1.0}); }
  static const Ator b("barbudo", {{986, {1.75, 1.5}}}, {{986, G().E(-.2, .4).D(.2, .4)}, {1052, G().E(-.65, -.5).D(.65, -.5).pula(.12)}, {1060, G().E(-.65, -.5).D(.65, -.5)}}, {{986, "duvida"}, {1050, "feliz"}, {1082, "uau"}}, 986, 1108, comGorro().olhar({{986, V3(.45, .8, 1.1)}}));
  pinta(Q, q, b);  neve(Q, q);
}
