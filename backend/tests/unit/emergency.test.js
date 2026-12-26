import { detectEmergency } from '../../src/assistant/emergency.js';

test.each([
  "j'ai une douleur thoracique",
  'J’ai des DIFFICULTÉS à respirer',
  "je n'arrive plus à respirer",
  'mon père a perdu connaissance',
  'elle fait des convulsions',
  "j'ai envie de me suicider",
  'sdar youja3ni barcha',
  '3andi wja3 fi sedri',
  'ma najamch netnaffes',
  'nheb nmout',
])('urgence : %s', (texte) => {
  expect(detectEmergency(texte)).toBe(true);
});

test.each([
  'nheb rendez-vous 3and tbib snen f Sfax nhar el khamis',
  'je veux un cardiologue à Tunis jeudi',
  'annuler mon rendez-vous de demain',
  "j'ai mal aux dents",
])('pas une urgence : %s', (texte) => {
  expect(detectEmergency(texte)).toBe(false);
});