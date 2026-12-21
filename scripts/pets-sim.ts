/**
 * Simulação das lutas dos pets: corre milhares de lutas IA contra IA e mostra o equilíbrio
 * (elementos, espécies, estratégias, níveis, velocidade). Serve para afinar os números de
 * src/shared/pets/battle.ts. Uso: npx jiti scripts/pets-sim.ts [nível]   (COMBOS=1 testa os golpes levados)
 */
import { SPECIES } from '../src/shared/pets/species'
import { ELEMENTS, effectiveness } from '../src/shared/pets/elements'
import { makeFighter, startBattle, playTurn, aiChoose, movesFor, expectedDamage, defaultMoves, type Fighter, type Slot, type Battle, type MoveKind } from '../src/shared/pets/battle'
import { seededRng, randInt } from '../src/shared/pets/rng'
import type { Phase } from '../src/shared/pets/core'

const rng = seededRng(Number(process.env.SEED ?? 12345))
const genes = () => ({ hp: randInt(rng, 0, 31), atk: randInt(rng, 0, 31), def: randInt(rng, 0, 31), spd: randInt(rng, 0, 31) })
const phaseFor = (l: number): Phase => (l >= 40 ? 'lenda' : l >= 25 ? 'adulto' : l >= 10 ? 'jovem' : 'cria')
const mk = (id: string, level: number, moves?: MoveKind[], phase?: Phase) => makeFighter({ name: id, speciesId: id, level, phase: phase ?? phaseFor(level), genes: genes(), rare: false, moves })
type Policy = (me: Fighter, foe: Fighter) => Slot
const ai: Policy = (me, foe) => aiChoose(me, foe, rng)
const greedy: Policy = (me, foe) => {
  let best: Slot = 0, bd = -1
  for (const m of movesFor(me)) { if (m.pp <= 0) continue; const d = expectedDamage(me, foe, m); if (d > bd) { bd = d; best = m.slot } }
  return best
}
const basicOnly: Policy = (me) => (me.moves.indexOf('basico') as Slot)
function fight(a: Fighter, b: Fighter, pa: Policy, pb: Policy): Battle {
  let bt = startBattle(a, b)
  while (!bt.winner) bt = playTurn(bt, pa(bt.a, bt.b), pb(bt.b, bt.a), rng)
  return bt
}
const N = Number(process.env.N ?? 300)
const lvl = Number(process.argv[2] ?? 30)
const pct = (x: number) => Math.round(x * 100)
const byEl: Record<string, string[]> = {}
for (const s of SPECIES) (byEl[s.element] ??= []).push(s.id)
console.log(`\n== Elemento da linha contra o da coluna (nível ${lvl}, IA contra IA) ==`)
console.log('       ' + ELEMENTS.map((e) => e.slice(0, 5).padStart(6)).join(''))
let turns = 0, fights = 0
const seRates: number[] = []
const elAvg: Record<string, number> = {}
for (const ea of ELEMENTS) {
  let row = ea.slice(0, 6).padEnd(7), tot = 0
  for (const eb of ELEMENTS) {
    let w = 0
    for (let i = 0; i < N; i++) {
      const bt = fight(mk(byEl[ea][i % byEl[ea].length], lvl), mk(byEl[eb][(i * 7) % byEl[eb].length], lvl), ai, ai)
      if (bt.winner === 'a') w++
      turns += bt.turn; fights++
    }
    tot += w / N
    row += String(pct(w / N)).padStart(6)
  }
  elAvg[ea] = tot / ELEMENTS.length
  console.log(row + '   média ' + pct(tot / ELEMENTS.length) + '%')
}
console.log(`Turnos por luta: ${(turns / fights).toFixed(1)}`)
// confrontos de vantagem (muito eficaz numa direção só)

{
  let w = 0, n = 0
  for (const ea of ELEMENTS) for (const eb of ELEMENTS) {
    if (!(effectiveness(ea, eb) > 1 && effectiveness(eb, ea) <= 1)) continue
    for (let i = 0; i < N / 2; i++) { if (fight(mk(byEl[ea][i % byEl[ea].length], lvl), mk(byEl[eb][(i * 3) % byEl[eb].length], lvl), ai, ai).winner === 'a') w++; n++ }
  }
  console.log(`Quem tem a vantagem de elemento ganha: ${pct(w / n)}%`)
}
const sw: [string, number][] = []
for (const a of SPECIES) {
  let w = 0, n = 0
  for (const b of SPECIES) { if (a.id === b.id) continue; for (let i = 0; i < 30; i++) { if (fight(mk(a.id, lvl), mk(b.id, lvl), ai, ai).winner === 'a') w++; n++ } }
  sw.push([a.id, w / n])
}
sw.sort((x, y) => y[1] - x[1])
console.log('\n== Espécies ==\n' + sw.map(([id, r]) => `${id} ${pct(r)}%`).join(' · '))
const pol = (pa: Policy, pb: Policy) => { let w = 0; for (let i = 0; i < 2000; i++) { const s1 = SPECIES[i % 25].id, s2 = SPECIES[(i * 7 + 3) % 25].id; if (fight(mk(s1, lvl), mk(s2, lvl), pa, pb).winner === 'a') w++ } return pct(w / 2000) }
console.log(`\nIA contra guloso: ${pol(ai, greedy)}% · guloso contra só básico: ${pol(greedy, basicOnly)}% · IA contra só básico: ${pol(ai, basicOnly)}%`)
console.log('\n== Níveis a mais (mesma espécie) ==')
console.log([1, 2, 3, 5, 8].map((d) => { let w = 0; for (let i = 0; i < 1500; i++) { const s = SPECIES[i % 25].id; if (fight(mk(s, lvl + d, undefined, phaseFor(lvl)), mk(s, lvl), ai, ai).winner === 'a') w++ } return `+${d}: ${pct(w / 1500)}%` }).join(' · '))
console.log('\n== Brasa (Fogo) contra Coral (Água) com níveis a mais ==')
console.log([0, 3, 5, 8, 12].map((d) => { let w = 0; for (let i = 0; i < 1500; i++) if (fight(mk('brasa', lvl + d, undefined, phaseFor(lvl)), mk('coral', lvl), ai, ai).winner === 'a') w++; return `+${d}: ${pct(w / 1500)}%` }).join(' · '))
{ let w = 0, n = 0; for (let i = 0; i < 3000; i++) { const s = SPECIES[i % 25].id; const a = mk(s, lvl), b = mk(s, lvl); if (a.stats.spd === b.stats.spd) continue; const bt = fight(a, b, ai, ai); if (bt.winner === (a.stats.spd > b.stats.spd ? 'a' : 'b')) w++; n++ } console.log(`\nMais veloz no espelho ganha ${pct(w / n)}%`) }
if (process.env.COMBOS) {
  const all: MoveKind[] = ['basico', 'forte', 'rapido', 'cobertura', 'defesa', 'apoio']
  const combos: MoveKind[][] = []
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) combos.push(all.filter((_, k) => k !== i && k !== j))
  console.log('\n== Golpes levados (Adulto) contra os de omissão ==')
  for (const c of combos) { let w = 0; for (let i = 0; i < 1500; i++) { const s1 = SPECIES[i % 25].id, s2 = SPECIES[(i * 7 + 3) % 25].id; if (fight(mk(s1, lvl, c), mk(s2, lvl, defaultMoves(phaseFor(lvl))), ai, ai).winner === 'a') w++ } console.log(c.join(',').padEnd(40), pct(w / 1500) + '%') }
}
