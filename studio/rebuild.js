#!/usr/bin/env node
/* RECONSTRUIRE LA PAGE APRÈS UNE MODIFICATION FAITE AU TÉLÉPHONE.

   Le studio du téléphone ne touche qu'aux données (concerts, artistes, images).
   La page, elle, se construit avec le gabarit de l'app du Mac : `studio/build/`
   en garde la copie que le Mac a publiée en dernier.

   Avant de rien publier, on vérifie que cette copie est bien celle qui a fait
   la page en ligne : on reconstruit la page d'AVANT la modification, avec les
   données d'avant, et elle doit être identique à celle qui est en ligne. Si ce
   n'est pas le cas, le gabarit a changé sur le Mac sans être publié ici, et
   reconstruire avec l'ancien remettrait en ligne un dessin périmé : on s'arrête.

   Seules les lignes de l'aperçu des messageries (`share.jpg?v=…`) sont ignorées
   dans la comparaison : elles portent la date du prochain concert, qui dépend
   du jour où la page est construite.

   Usage : node studio/rebuild.js [commit-d-avant]   (défaut : HEAD~1) */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const BUILD = path.join(__dirname, 'build');
const DATA_FILES = ['concerts.json', 'artists.json', 'theme.json', 'radio.json'];
const before = process.argv[2] || 'HEAD~1';

function git(...args) {
  return execFileSync('git', args, { cwd: REPO, maxBuffer: 64 * 1024 * 1024 });
}

/* Un dossier où build.js se croit chez lui : ses trois fichiers, les données
   voulues, et les images, polices et sons du dépôt par lien. */
function stage(readData) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mindgame-'));
  for (const f of ['build.js', 'template.html', 'template-scroll.html']) {
    fs.copyFileSync(path.join(BUILD, f), path.join(dir, f));
  }
  fs.mkdirSync(path.join(dir, 'data'));
  for (const f of DATA_FILES) {
    const body = readData(f);
    if (body != null) fs.writeFileSync(path.join(dir, 'data', f), body);
  }
  for (const d of ['images', 'fonts', 'audio']) {
    if (fs.existsSync(path.join(REPO, d))) fs.symlinkSync(path.join(REPO, d), path.join(dir, d));
  }
  return dir;
}

function build(dir) {
  execFileSync(process.execPath, ['build.js'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  return fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
}

const comparable = (html) => html.split('\n').filter((l) => !l.includes('share.jpg?v=')).join('\n');

/* 1. La copie du gabarit refait-elle la page en ligne ? */
const prev = stage((f) => {
  try { return git('show', `${before}:data/${f}`); } catch { return null; }
});
const rebuilt = build(prev);
const online = git('show', `${before}:index.html`).toString('utf8');
if (comparable(rebuilt) !== comparable(online)) {
  console.error(
    '::error::Le gabarit du studio ne correspond plus à la page en ligne. ' +
    'Le dessin a changé sur le Mac sans être publié : publie une fois depuis ' +
    'l\'app du Mac (elle mettra le gabarit à jour ici), puis republie depuis le téléphone. ' +
    'Rien n\'a été mis en ligne.');
  process.exit(1);
}

/* 2. La page avec les nouvelles données. */
const cur = stage((f) => {
  const p = path.join(REPO, 'data', f);
  return fs.existsSync(p) ? fs.readFileSync(p) : null;
});
const html = build(cur);
fs.writeFileSync(path.join(REPO, 'index.html'), html);
console.log('index.html reconstruit.');
