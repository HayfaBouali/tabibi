import { redactPii } from '../../src/assistant/redact.js';

test('masque les e-mails', () => {
  expect(redactPii('Écrivez à amel.ben@exemple.tn.')).toBe('Écrivez à [email masqué].');
});

test.each(['+216 20 123 456', '0021620123456', '20123456', '20 123 456', '20.123.456', '20-12-34-56', '12345678901'])(
  'masque le numéro %s',
  (numero) => {
    expect(redactPii(`Appelez ${numero} svp`)).toBe('Appelez [numéro masqué] svp');
  },
);

test('garde les dates, les heures et les petits nombres', () => {
  const texte = 'Le 2026-12-24 à 10:30, le 24/12/2026, pour 2 personnes, 60 dinars.';
  expect(redactPii(texte)).toBe(texte);
});