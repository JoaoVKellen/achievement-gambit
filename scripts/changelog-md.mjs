// Gera o CHANGELOG.md a partir de src/shared/changelog.ts: node scripts/changelog-md.mjs "$PWD/src/shared/changelog.ts" > CHANGELOG.md
const { CHANGELOG } = await import(process.argv[2])
const lines = ['# Notas de versão', '', 'As novidades de cada versão do Achievement Gambit, as mesmas que a app mostra depois de atualizar. Instaladores em [Releases](https://github.com/JoaoVKellen/achievement-gambit/releases).', '']
for (const e of CHANGELOG) {
  lines.push(`## ${e.version}`, '', ...e.items.map((i) => `- ${i}`), '')
}
process.stdout.write(lines.join('\n'))
