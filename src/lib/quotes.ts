/**
 * Short quotations from published books, each checked against the source named beside it (December 2026).
 * The Portuguese is our own translation of the English text, and the app says so next to the quotation.
 */
export interface BookQuote { text: string; author: string; book: string }
export const QUOTES: BookQuote[] = [
  // Self-Help (1859), chapter "Application and Perseverance". econlib.org
  { text: 'Grandes resultados não se alcançam de uma vez; devemos nos contentar em avançar na vida como caminhamos: passo a passo.', author: 'Samuel Smiles', book: 'Self-Help' },
  // Atomic Habits (2018). jamesclear.com/atomic-habits-quotes
  { text: 'Cada ação que você realiza é um voto no tipo de pessoa que deseja se tornar.', author: 'James Clear', book: 'Hábitos atômicos' },
  // Discourses, book 1, chapter 15. Perseus Digital Library
  { text: 'Nada de grande se cria de repente, assim como não se cria de repente um cacho de uvas ou um figo.', author: 'Epicteto', book: 'Discursos' },
  // As a Man Thinketh (1903), chapter "Visions and Ideals". Project Gutenberg 4507
  { text: 'Quem cultiva no coração uma bela visão, um ideal elevado, um dia o realizará.', author: 'James Allen', book: 'O homem é aquilo que ele pensa' },
  // Meditations, 5.16, George Long's English. lexundria.com
  { text: 'Tais como são os teus pensamentos habituais, assim será o caráter da tua mente, pois a alma é tingida pelos pensamentos.', author: 'Marco Aurélio', book: 'Meditações' },
  // The 7 Habits of Highly Effective People (1989)
  { text: 'A Vitória Particular precede a Vitória Pública.', author: 'Stephen R. Covey', book: 'Os 7 hábitos das pessoas altamente eficazes' },
  // How to Live on 24 Hours a Day (1908), chapter 3. Project Gutenberg 2274
  { text: 'Você pode virar a página a cada hora, se assim quiser.', author: 'Arnold Bennett', book: 'How to Live on 24 Hours a Day' },
  // Walden (1854), "Conclusion". Lit2Go, University of South Florida
  { text: 'Se você construiu castelos no ar, o seu trabalho não precisa se perder; é lá que eles devem estar. Agora, ponha os alicerces embaixo deles.', author: 'Henry David Thoreau', book: 'Walden' },
  // Atomic Habits (2018). jamesclear.com/atomic-habits-quotes
  { text: 'Os hábitos são os juros compostos do autoaperfeiçoamento.', author: 'James Clear', book: 'Hábitos atômicos' },
  // As a Man Thinketh (1903), chapter "Visions and Ideals". Project Gutenberg 4507
  { text: 'O carvalho dorme na bolota; o pássaro espera no ovo.', author: 'James Allen', book: 'O homem é aquilo que ele pensa' },
  // Pushing to the Front (1894), chapter 1. Project Gutenberg 21291
  { text: 'Não espere por oportunidades extraordinárias. Aproveite as ocasiões comuns e torne-as grandes.', author: 'Orison Swett Marden', book: 'Pushing to the Front' },
]
