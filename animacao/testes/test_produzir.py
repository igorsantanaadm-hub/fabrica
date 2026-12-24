"""Testes sem chave, sem internet e sem render: python3 -m unittest discover animacao/testes"""
import copy, json, re, sys, unittest
from pathlib import Path
AQUI = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AQUI))
import produzir as p

FICHAS = {x.stem: json.loads(x.read_text()) for x in (AQUI / 'fichas').glob('*.json')}
SENADO = FICHAS['quanto-custa-celular-senado']


class Fichas(unittest.TestCase):
    def test_todas_as_fichas_valem(self):
        for nome, f in FICHAS.items():
            self.assertEqual(p.erros_da_ficha(f), [], nome)
            self.assertEqual(nome, f['id'])

    def test_quadros_da_ficha_batem_com_o_plano(self):
        for nome, f in FICHAS.items():
            plano = (AQUI / 'formatos' / f['formato'] / 'plano.hpp').read_text()
            self.assertEqual(int(re.search(r'NQ = (\d+)', plano)[1]), f['quadros'], nome)

    def test_legenda_diz_o_mesmo_que_a_fala_quando_nao_ha_numero(self):
        limpa = lambda s: re.sub(r'\W+', ' ', s.lower()).strip()
        for f in FICHAS.values():
            for x in f['frases']:
                if not re.search(r'\d', x['legenda']):
                    self.assertEqual(limpa(x['legenda'].replace('|', ' ')), limpa(x['fala']))

    def test_aponta_ficha_errada(self):
        for muda, espera in ((lambda f: f['frases'][1].update(ini=95), 'começa em'), (lambda f: f['frases'][0].update(fala='São 3'), 'extenso'),
                             (lambda f: f['dados'].update(destaque=999), 'destaque'), (lambda f: f['dados'].pop('valor'), 'valor'),
                             (lambda f: f.update(fontes=[]), 'fontes'), (lambda f: f.update(id='../x'), 'letras')):
            f = copy.deepcopy(SENADO)
            muda(f)
            self.assertIn(espera, ' '.join(p.erros_da_ficha(f)))


class Contas(unittest.TestCase):
    def test_salarios(self):
        h = p.dados_hpp(SENADO['dados'])
        self.assertIn('SALARIOS = "3.058"', h)
        self.assertIn('SALARIO_MINIMO = "1.621"', h)

    def test_texto_com_aspas_nao_quebra_o_codigo(self):
        self.assertIn(r'"A \"CONTA\""', p.dados_hpp(dict(SENADO['dados'], rotulo_objeto='A "CONTA"')))

    def test_velocidade(self):
        self.assertAlmostEqual(p.velocidade(3.3, 3.0, 'x'), 1.1)
        self.assertEqual(p.velocidade(1.0, 3.0, 'x'), p.VEL_MIN)
        with self.assertRaises(SystemExit):
            p.velocidade(5, 3, 'x')

    def test_legendas_cobrem_o_filme_sem_buraco(self):
        for f in FICHAS.values():
            L = p.legendas(f, [(x['ini'] / 30 + .1, x['fim'] / 30 - .2) for x in f['frases']])
            self.assertEqual((L[0][0], L[-1][1]), (0, f['quadros']))
            for a, b in zip(L, L[1:]):
                self.assertEqual(a[1], b[0])
                self.assertGreater(a[1], a[0])


class Gemini(unittest.TestCase):
    def test_corta_nas_pausas(self):
        import numpy as np
        sr = 24000
        fala, pausa = np.full(sr * 2, .3), np.zeros(sr // 2)
        partes = p.corta_nas_pausas(np.concatenate([fala, pausa, fala, pausa, fala]), sr, [10, 10, 10])
        self.assertEqual([round(len(p.apara(x, sr)) / sr) for x in partes], [2, 2, 2])
        with self.assertRaises(RuntimeError):
            p.corta_nas_pausas(np.full(sr * 6, .3), sr, [10, 10])


if __name__ == '__main__':
    unittest.main()
