import { addDays, today, weekday } from './dates'
import { DEFAULT_GOAL, emptyData, type Data, type NoteKind, type Performance } from './types'

// Invented records for the preview only. They are never mixed with a real account.
export function sampleData(): Data {
  const d = emptyData(), now = today()
  let seed = 7, n = 0
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]
  const id = () => `sample-${++n}`
  const at = (h: number) => `${String(h).padStart(2, '0')}:${String(Math.floor(rnd() * 12) * 5).padStart(2, '0')}`
  const START = 118
  d.daily_goals.push({ id: id(), effective_from: addDays(now, -START), ...DEFAULT_GOAL })

  const shelf: [string, string, number, number, number, string][] = [
    ['A mão esquerda da escuridão', 'Ursula K. Le Guin', 304, 112, 5, 'Começa devagar, depois não consegui mais largar. A travessia do gelo ficou comigo.'],
    ['Meditações', 'Marco Aurélio', 256, 88, 5, 'Melhor em pequenas doses, pela manhã.'],
    ['O design do dia a dia', 'Donald A. Norman', 368, 61, 4, 'Agora reparo em toda porta mal projetada.'],
    ['As cidades invisíveis', 'Italo Calvino', 176, 40, 5, 'Um catálogo de lugares que são todos o mesmo lugar.'],
    ['Trabalho focado', 'Cal Newport', 304, 18, 3, 'Uma boa ideia, contada várias vezes.'],
  ]
  const ids = shelf.map(([title, author, total_pages, ago, rating, review], i) => {
    const b = id()
    d.books.push({ id: b, title, author, total_pages, start_page: 0, status: 'completed', cover: null, tone: i % 6, started_on: addDays(now, -ago - 20), finish_by: null, completed_on: addDays(now, -ago), rating, review })
    return b
  })
  d.book_quotes.push({ id: id(), book_id: ids[1], text: 'Você tem poder sobre a sua mente, não sobre os acontecimentos externos.', page: 74 })
  const cur = id(), cur2 = id(), paused = id()
  d.books.push(
    { id: cur, title: 'Rápido e devagar', author: 'Daniel Kahneman', total_pages: 499, start_page: 0, status: 'reading', cover: null, tone: 1, started_on: addDays(now, -16), finish_by: addDays(now, 14), completed_on: null, rating: null, review: '' },
    { id: cur2, title: 'O velho e o mar', author: 'Ernest Hemingway', total_pages: 127, start_page: 0, status: 'reading', cover: null, tone: 3, started_on: addDays(now, -5), finish_by: null, completed_on: null, rating: null, review: '' },
    { id: paused, title: 'Gödel, Escher, Bach', author: 'Douglas Hofstadter', total_pages: 777, start_page: 143, status: 'paused', cover: null, tone: 5, started_on: addDays(now, -90), finish_by: null, completed_on: null, rating: null, review: '' },
  )
  const names = ['Acordar até as 6h30', 'Sem redes sociais pela manhã', 'Alongar por dez minutos', 'Dormir até as 23h']
  const habits = names.map((name, i) => { const h = id(); d.habits.push({ id: h, name, frequency: 'daily', times_per_week: 7, started_on: addDays(now, -[110, 80, 60, 45][i]), archived_on: null }); return h })
  const weekly = id()
  d.habits.push({ id: weekly, name: 'Ligar para a família', frequency: 'weekly', times_per_week: 2, started_on: addDays(now, -100), archived_on: null })

  const plan: [string, string[], [string, number, number, number | null][]][] = [
    ['Peito', ['Peito', 'Braços'], [['Supino reto', 4, 8, 62.5], ['Supino inclinado com halteres', 3, 10, 22], ['Tríceps na polia', 3, 12, 25]]],
    ['Costas', ['Costas', 'Braços'], [['Levantamento terra', 4, 5, 100], ['Barra fixa', 4, 8, null], ['Remada curvada', 3, 10, 50]]],
    ['Pernas', ['Pernas', 'Abdômen'], [['Agachamento', 5, 5, 85], ['Levantamento terra romeno', 3, 10, 60], ['Prancha', 3, 1, null]]],
    ['Cardio', ['Corpo inteiro'], [['Corrida de 6 km', 1, 1, null]]],
    ['Ombros', ['Ombros', 'Abdômen'], [['Desenvolvimento com barra', 4, 8, 40], ['Elevação lateral', 3, 15, 9]]],
  ]
  const why: Record<Performance, string[]> = {
    exceptional: ['Aumentei as cargas e mantive uma boa execução.', 'O melhor treino em semanas. Dormi bem.'],
    on_track: ['Constante. Tudo conforme o planejado.', ''],
    below: ['Dormi mal e encurtei o treino.', 'Pouca energia depois do almoço.'],
  }
  const topics: [string, string[]][] = [
    ['Programação', ['Closures em JavaScript', 'Estado no React', 'Joins em SQL', 'Genéricos em TypeScript']], ['Inteligência artificial', ['Embeddings', 'Escrita de prompts', 'Avaliação de modelos']],
    ['Idiomas', ['Compreensão oral em inglês', 'Verbos em francês']], ['Finanças', ['Fundos de índice', 'Fluxo de caixa']],
  ]
  for (let i = START; i >= 0; i--) {
    const day = addDays(now, -i), wd = weekday(day), rise = 0.55 + 0.35 * (1 - i / START), on = (p: number) => rnd() < p * (0.7 + rise * 0.4)
    if (i > 0) {
      const cups = 3 + Math.floor(rnd() * 5 * rise + rise * 2)
      for (let c = 0; c < cups; c++) d.water_records.push({ id: id(), day, at: at(7 + Math.min(14, c * 2)), ml: pick([250, 500, 500, 350]) })
      if (on(0.8)) {
        const book = i <= 16 ? (i <= 5 && rnd() < 0.35 ? cur2 : cur) : [...shelf.map((s, k) => [s[3], ids[k]] as const)].reverse().find(([a]) => i >= a)?.[1] ?? cur
        if (i <= 16 || book !== cur) d.reading_sessions.push({ id: id(), book_id: book, day, at: at(21), pages: 9 + Math.floor(rnd() * 24), minutes: 15 + Math.floor(rnd() * 8) * 5, notes: '' })
      }
      if (wd >= 1 && wd <= 5 && on(0.78)) {
        const [type, muscle_groups, ex] = plan[wd - 1], s = id()
        const performance: Performance = rnd() < 0.27 * rise + 0.08 ? 'exceptional' : rnd() < 0.8 ? 'on_track' : 'below'
        d.training_sessions.push({ id: s, day, at: at(18), type, muscle_groups, minutes: 35 + Math.floor(rnd() * 9) * 5, intensity: 2 + Math.floor(rnd() * 4), notes: '', performance, performance_note: pick(why[performance]) })
        ex.forEach(([name, sets, reps, w], position) => d.training_exercises.push({ id: id(), session_id: s, position, name, sets, reps, weight_kg: w && w - Math.floor(i / 20) * 2.5 }))
      }
      if (on(wd === 0 ? 0.3 : 0.75)) {
        const [subject, list] = topics[Math.floor(rnd() * rnd() * topics.length)]
        d.study_sessions.push({ id: id(), day, at: at(14), subject, topic: pick(list), minutes: 25 + Math.floor(rnd() * 8) * 10, method: pick(['Prática', 'Leitura', 'Videoaula', 'Recordação ativa']), notes: '', productivity: 2 + Math.floor(rnd() * 4) })
      }
      habits.forEach((h, k) => { if (d.habits[k].started_on <= day && on([0.8, 0.6, 0.85, 0.7][k])) d.habit_completions.push({ id: id(), habit_id: h, day, at: at([6, 12, 7, 22][k]) }) })
      if ((wd === 0 || wd === 3) && on(0.95) && i <= 100) d.habit_completions.push({ id: id(), habit_id: weekly, day, at: at(19) })
    }
  }
  d.water_records.push({ id: id(), day: now, at: '07:30', ml: 500 }, { id: id(), day: now, at: '09:10', ml: 250 })
  d.reading_sessions.push({ id: id(), book_id: cur, day: now, at: '08:15', pages: 15, minutes: 25, notes: 'Capítulo sobre ancoragem. Testar na próxima estimativa.' })
  d.habit_completions.push({ id: id(), habit_id: habits[0], day: now, at: '06:28' }, { id: id(), habit_id: habits[2], day: now, at: '07:10' })
  const notes: [NoteKind, string, string, string, number][] = [
    ['concept', 'Closures guardam o escopo, não o valor', 'A função se lembra das variáveis ao seu redor, então uma mudança posterior na variável aparece dentro dela.', 'Programação', 2],
    ['question', 'Quando um embedding deixa de ser útil?', 'Testar com palavras raras e com outros idiomas.', 'Inteligência artificial', 4],
    ['lesson', 'Estudar antes do treino, não depois', 'As sessões depois do treino foram mais curtas e renderam menos.', 'Desenvolvimento pessoal', 9],
    ['idea', 'Um registro de leitura impresso como um recibo', '', '', 13],
    ['research', 'Como os fundos de índice se rebalanceiam?', 'Pesquisar quando isso acontece e quem paga o spread.', 'Finanças', 20],
  ]
  for (const [kind, title, body, subject, ago] of notes) d.knowledge_notes.push({ id: id(), day: addDays(now, -ago), kind, title, body, subject, resolved: false })
  d.journal_entries.push(
    { id: id(), day: addDays(now, -1), at: '22:10', mood: 4, how: 'Tranquilo e cheio. Terminei a parte difícil antes do almoço, e o resto do dia ficou mais leve.', accomplished: 'Concluí o módulo de gerenciamento de estado. Treinei no horário.', better: 'Fiquei tempo demais no celular depois do jantar.', learned: 'Começar é a maior parte do trabalho.', grateful: 'Uma longa conversa com a minha irmã.', notes: '' },
    { id: id(), day: addDays(now, -3), at: '22:40', mood: 2, how: 'Cansaço desde o começo. Nada deu errado, mas nada andou.', accomplished: 'Bebi bastante água e li um pouco.', better: 'Dormir na hora que combinei comigo.', learned: '', grateful: 'A chuva no fim do dia.', notes: '' },
    { id: id(), day: addDays(now, -6), at: '21:55', mood: 5, how: 'Um dos bons. Fiz tudo o que estava na lista e ainda deu tempo de caminhar.', accomplished: 'Novo recorde no agachamento.', better: '', learned: 'Dias de descanso funcionam.', grateful: 'Os meus joelhos.', notes: '' },
  )
  return d
}
