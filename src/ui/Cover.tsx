import type { Book } from '../lib/types'

export const TONES: [string, string][] = [['#493B33', '#E8DFD2'], ['#728B9D', '#FFFFFF'], ['#A58C76', '#2B2320'], ['#A8BDCC', '#34383A'], ['#E8DFD2', '#493B33'], ['#34383A', '#D5D5D1']]
export const toneOf = (b: Book) => TONES[b.tone] ?? TONES[0]

/** The reader's own image, or a typographic cover set from the title. */
export function Cover({ book, size = 'md' }: { book: Book; size?: 'sm' | 'md' | 'lg' }) {
  const [bg, ink] = toneOf(book)
  if (book.cover) return <img className="cover" data-size={size} src={book.cover} alt={`Capa de ${book.title}`} />
  return (
    <div className="cover" data-size={size} data-long={book.title.length > 32 || undefined} style={{ background: bg, color: ink }} role="img" aria-label={`Capa de ${book.title}`}>
      <b>{book.title}</b>
      <svg viewBox="0 0 100 34" fill="none" stroke="currentColor" aria-hidden="true">
        {book.tone % 3 === 0 ? <><circle cx="17" cy="17" r="15" /><circle cx="17" cy="17" r="5" /><path d="M17 32h83" /></>
          : book.tone % 3 === 1 ? [4, 11, 18, 25, 32].map((y, i) => <path key={y} d={`M0 ${y}h${100 - i * 17}`} />)
          : [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => <path key={i} d={`M${i * 12 + 1} 34V${30 - i * 3.4}`} />)}
      </svg>
      <span>{book.author}</span>
    </div>
  )
}

/** Shrinks a photo so it can be stored with the book. */
export async function readCover(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
  const src = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = src
    await img.decode().catch(() => { throw new Error('Não foi possível abrir esta imagem. Tente um arquivo JPG ou PNG.') })
    const k = Math.min(1, 420 / img.naturalWidth, 640 / img.naturalHeight)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally { URL.revokeObjectURL(src) }
}
