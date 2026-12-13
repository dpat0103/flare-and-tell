import topic from './medline.json'

const appointment = 'https://nationaleczema.org/prepare-for-dermatology-appointment/'
const nea = 'National Eczema Association'

export const answers = [
  {
    title: 'Eczema and atopic dermatitis',
    keywords: [...topic.aliases, 'AD', 'atopic eczema', 'types'],
    text: 'Eczema is a group of skin conditions that can cause itching and dryness. Atopic dermatitis is the most common type of eczema.',
    source: topic.title + ' · ' + topic.provider, url: topic.url,
    question: 'Which type of eczema do I have?',
  },
  {
    title: 'Patch testing', keywords: ['patch test', 'patch tests', 'allergy testing', 'contact allergy'],
    text: 'A dermatologist places small amounts of different substances on your skin under patches. They check the skin over several days for signs of a delayed allergic reaction.',
    source: 'American Academy of Dermatology', url: 'https://www.aad.org/public/diseases/eczema/types/contact-dermatitis/patch-testing-rash',
    question: 'What could patch testing tell us about my rash?',
  },
  {
    title: 'Contact dermatitis', keywords: ['irritant', 'allergic contact eczema', 'contact rash'],
    text: 'Contact dermatitis is eczema that develops after something touches the skin. It can happen through irritation or an allergic reaction.',
    source: 'NHS', url: 'https://www.nhs.uk/conditions/contact-dermatitis/',
    question: 'What details about my routine would help you assess this rash?',
  },
  {
    title: 'Flares', keywords: ['flare up', 'flare ups', 'flareup', 'worse', 'itching'],
    text: 'A flare is a period when eczema symptoms get worse. There may also be stretches when your skin feels better.',
    source: 'NHS', url: 'https://www.nhs.uk/conditions/atopic-eczema/',
    question: 'How can I describe the changes I notice during a flare?',
  },
  {
    title: 'Emollients', keywords: ['moisturizer', 'moisturiser', 'lotion', 'dry skin'],
    text: 'An emollient is a moisturizer that helps skin hold on to water. Creams and ointments are two forms you might see.',
    source: 'NHS', url: 'https://www.nhs.uk/tests-and-treatments/emollients/',
    question: 'What does the word emollient mean in my care plan?',
  },
  {
    title: 'Topical treatments', keywords: ['topicals', 'medicine', 'steroid', 'medication'],
    text: 'Topical means applied directly to the skin. A cream or ointment can carry a medicine, so the form alone doesn’t tell you what’s in it.',
    source: 'American Academy of Dermatology', url: 'https://www.aad.org/public/diseases/eczema/types/atopic-dermatitis/treatment',
    question: 'Which parts of my plan involve topical medicines?',
  },
  {
    title: 'What to record', keywords: ['track', 'diary', 'journal', 'timeline', 'log'],
    text: 'A short note can capture what changed, where you noticed it and when. If the date is uncertain, My Timeline lets you save just the month or leave the date unknown.',
    source: nea, url: appointment, question: 'Which changes should I record between visits?',
  },
  {
    title: 'Visit preparation', keywords: ['appointment', 'doctor', 'questions', 'dermatologist'],
    text: 'A list of questions and products you’ve used can help you remember what to discuss. In Visit Prep you can review the questions and entries you want to share.',
    source: nea, url: appointment, question: 'What should I bring to my next visit?',
  },
]

function words(text: string) {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
}

export function searchAnswers(query: string) {
  const terms = words(query).filter(word => !['what', 'is', 'a', 'an', 'the', 'are'].includes(word))
  if (!terms.length) return query.trim() ? [] : answers
  return answers.filter(answer => {
    const tokens = words([answer.title, ...answer.keywords, answer.text].join(' '))
    return terms.every(term => tokens.some(token => token === term || (term.length > 2 && token.startsWith(term))))
  })
}
