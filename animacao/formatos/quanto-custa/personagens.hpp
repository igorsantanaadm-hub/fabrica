// personagens.hpp : contribuinte de amarelo e autoridade generica de cartola. Ninguem real, nenhum logotipo.
#pragma once
#include "historia.hpp"
#include "dados.hpp"   // gerado por produzir.py a partir da ficha
/// celular generico: origem no centro, altura 2, sem marca
inline void celular(Canvas& c, const string& a = "#5CB4F0", const string& b = "#2E5AC8", const string& borda = "#2A2E3C", bool trinca = false, double esp = .05) {
  cheio(c, ret(-.52, -1, .52, 1, .15), F(borda), esp);  c.drawPath(ret(-.43, -.88, .43, .88, .07), F(gl({-.4, -.9}, {.4, .9}, {a, b})));  c.drawPath(ret(-.13, -.83, .13, -.76, .03), F("#12141C"));  c.drawPath(pol({{-.43, -.3}, {-.43, -.62}, {.18, -.88}, {.43, -.88}}), F("#FFFFFF", .16));
  if (trinca) for (const Linha& l : {Linha{{.05, -.15}, {-.15, -.42}, {-.10, -.62}, {-.34, -.86}}, Linha{{.05, -.15}, {.24, -.36}, {.40, -.40}}, Linha{{.05, -.15}, {-.20, .02}, {-.24, .30}, {-.42, .42}}, Linha{{.05, -.15}, {.18, .20}, {.10, .48}, {.26, .84}}, Linha{{-.15, -.42}, {.10, -.52}, {.24, -.36}}}) c.drawPath(pol(l, false), S(.035, "#F4F8FF"));
}
/// conta de papel generica, para assuntos que nao sao celular. Mesma area do celular
inline void papel(Canvas& c, const string& a, const string& b, bool rasgado = false, double esp = .05) {
  cheio(c, ret(-.62, -1, .62, 1, .04), F(gl({0, -1}, {0, 1}, {a, b})), esp);  for (int i = 0; i < 4; i++) c.drawPath(ret(-.46, -.82 + i * .13, i % 2 ? .20 : .44, -.77 + i * .13), F("#1A2036", .28));
  if (rasgado) c.drawPath(pol({{.62, -.30}, {.20, -.12}, {.34, .02}, {-.02, .16}}, false), S(.035, "#1A2036"));
}
/// o objeto do video: "celular" ou "conta"
inline void objeto(Canvas& c, const string& a = "#5CB4F0", const string& b = "#2E5AC8", const string& borda = "#2A2E3C", bool gasto = false, double esp = .05) {
  if (string(dados::OBJETO) == "celular") celular(c, a, b, borda, gasto, esp); else papel(c, a, b, gasto, esp);
}
inline void texto(Quadro& Q, const string& s, double y, double t, const string& cor = "#FFD23E", double larg = 960) { Q.pinta([&](Canvas& c) { letra(c, s, 540, y, t, cor, larg); }); }
inline string reais(double v) { long n = long(v);  string s = std::to_string(n), o;  for (size_t i = 0; i < s.size(); i++) { if (i && (s.size() - i) % 3 == 0) o += ".";  o += s[i]; } return "R$ " + o; }
inline void cena_A(Quadro& Q, int q) {
  static const Ator p("contrib", V3(-.62, .7, 0), {{0, G().r(20)}, {16, G().E(-.5, .4).D(.5, .2).inc(-5)}, {58, G().E(-.60, -.35).D(.60, -.35)}}, {{0, "duvida"}, {14, "susto"}, {58, "confuso"}}, 0, 99, Op().U(.64).olhar({{0, V3(.6, .7, 1.4)}, {60, nullptr}}));
  pinta(Q, q, p);  double k = .75 + .25 * salta(q + 4.);  parede(Q, q, V3(.62, .8, 1.12), .92 * k, [q](Canvas& c) { c.rotate(3.5 * std::sin(q * 1.3) * (q % 40 < 22)); objeto(c); letra(c, dados::ROTULO_OBJETO, 0, -.02, .22, "#FFFFFF", .8, .12); letra(c, "?", 0, .68, .66, "#FFD23E", 0, .12); }, Caixa{-.9, .9, -1.3, 1.3});
  texto(Q, "QUANTO CUSTA?", 330, 150 * salta(q + 6.));
}
inline void cena_B(Quadro& Q, int q) {
  static const Ator m("autorid", {{81, {0, .75, .42}}}, {{81, G().E(-.5, .3).D(.5, .3)}, {150, G().E(-.62, -.5).D(.62, -.5)}}, {{81, "esperto"}, {150, "feliz"}}, 81, 194, Op().U(.62).pes("fixo").chao(.42));
  pinta(Q, q, m);  double u = suav((q - 96) / 54.);  double b = q >= 150 ? 1 + .12 * std::exp(-(q - 150) * .15) : 1;
  texto(Q, reais(dados::VALOR * u), 340, 150 * b, q >= 150 ? "#FFD23E" : "#FFFFFF");
  if (q >= 150) { moedas(Q, q, 150, V3(-.5, .6, 1.65), V3(-1.4, .4, .1), 9);  moedas(Q, q, 152, V3(.5, .6, 1.65), V3(1.4, .4, .1), 9, 2, 22, 1, .065, 3); }
}
/// um objeto por unidade, numa parede. Os primeiros DESTAQUE (sorteados) viram dourados
inline void cena_C(Quadro& Q, int q) {
  using namespace dados;
  static const vector<int> pos = [] { vector<int> o(TOTAL), v(TOTAL); for (int i = 0; i < TOTAL; i++) o[i] = i; Sorte r(11); for (int i = TOTAL - 1; i > 0; i--) std::swap(o[i], o[int(r.entre(0, i + .999))]); for (int i = 0; i < TOTAL; i++) v[o[i]] = i; return v; }();
  static const int col = max(1, int(std::ceil(std::sqrt(TOTAL * 1.45)))), lin = (TOTAL + col - 1) / col;
  static const double dx = 4.75 / col, dy = 3.4 / lin, ey = min(dy * .46, dx * .92), ex = min(dx * .80, ey * 1.6);
  int n = int(TOTAL * suav((q - 196) / 116.) + .5), g = int(DESTAQUE * suav((q - 346) / 34.) + .5);
  parede(Q, q, V3(0, 2.50, 1.78), 1, [&](Canvas& c) { for (int i = 0; i < TOTAL; i++) { int o = pos[i]; if (o >= n) continue;  c.save();  c.translate((i % col - (col - 1) / 2.) * dx, (i / col - (lin - 1) / 2.) * dy);  bool au = o < g;  c.scale(ex * (au ? 1.1 : 1), ey * (au ? 1.06 : 1));  if (au) objeto(c, "#FFF2A8", "#F2B32E", "#A8701A", false, .10); else objeto(c, "#7CA8E0", "#3E5EA8", "#1A2036", false, .08);  c.restore(); } }, Caixa{-2.5, 2.5, -1.8, 1.8});
  bool d = q >= 340;  texto(Q, std::to_string(d ? g : n) + " " + (d ? ROTULO_DESTAQUE : ROTULO_TOTAL), 330, 130, d ? "#FFD23E" : "#FFFFFF");
  if (d || q > 216) Q.pinta([&](Canvas& c) { letra(c, d ? LINHA_DESTAQUE : LINHA_TOTAL, 540, 440, 62, "#9CE0FF", 960); });
}
inline void cena_J(Quadro& Q, int q) {
  static const Ator p("contrib", V3(-.55, .7, 0), {{406, G().E(-.5, .3)}, {444, G().E(-.4, .9).D(.4, .9).fr(6)}}, {{406, "neutro"}, {440, "cansado"}}, 406, 504, Op().U(.64).olhar({{406, V3(.6, .7, 2.2)}}));
  pinta(Q, q, p);  int n = int(24 * suav((q - 420) / 40.));
  parede(Q, q, V3(.62, .8, 0), .5, [n](Canvas& c) { for (int i = 0; i < n; i++) { c.save(); c.translate(.05 * std::sin(i * 2.1), -.09 - i * .165); c.rotate(3 * std::sin(i * 1.7)); cheio(c, ret(-.66, -.085, .66, .085, .02), F(i % 2 ? "#3A72C8" : "#2E5EAE"), .03); c.drawPath(ret(-.2, -.03, .2, .02), F("#F2D27A")); c.restore(); } }, Caixa{-1, 1, -4.4, .2}, {1, 0, 0}, Sp().chao(0));
  texto(Q, string(dados::SALARIOS) + " SALÁRIOS", 330, 130);  Q.pinta([&](Canvas& c) { letra(c, string("MÍNIMOS DE R$ ") + dados::SALARIO_MINIMO, 540, 440, 72, "#FFFFFF", 960); });
}
inline void cena_K(Quadro& Q, int q) {
  static const Ator p("contrib", V3(0, .6, 0), {{486, G().E(-.42, .9).D(.42, .45)}, {546, G().E(-.42, .9).D(.42, .45).cab(6)}}, {{486, "duvida"}, {526, "triste"}, {548, "bravo"}}, 486, 579, Op().U(.66).olhar({{486, V3(.35, -.2, .8)}, {540, nullptr}}).frente([](Canvas& c, const EmCena& e) { c.save(); c.translate(e.D.x + .06, e.D.y - .22); c.rotate(8); c.scale(.36); objeto(c, "#7A8AA8", "#46506E", "#2A2E3C", true, .10); c.restore(); }));
  pinta(Q, q, p);  double k = salta(q - 526.);  if (q >= 526) texto(Q, "QUEM PAGA?", 340, 165 * k);
}
