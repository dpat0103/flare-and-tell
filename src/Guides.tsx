import { useState } from 'react'
import guidePhoto from './assets/start-here.jpg'
import { ConfirmDelete } from './ConfirmDelete'
import { QuestionForm } from './JournalForms'
import { withQuestion } from './records'
import type { Journal } from './records'
import type { ApplyChange } from './Timeline'
import { questionsInOrder } from './visitReport'

const guides = [
  {
    label: 'New diagnosis',
    title: 'Get ready for your next visit',
    paragraphs: [
      ['Ask what type you have', 'Eczema is a name for several skin conditions. If you’re unsure what type you were diagnosed with, write down that question and bring it to your clinician.'],
      ['Keep a short record', 'Note what changed and when, such as starting a new product. If the exact date is unclear, save the month you remember or mark the date as unknown.'],
    ],
    source: ['National Eczema Association guide to a new diagnosis', 'https://nationaleczema.org/new-diagnosis/'],
    question: 'What type of eczema do I have?',
  },
  {
    label: 'Eczema types',
    title: 'Put a name to the diagnosis',
    paragraphs: [
      ['Learn the words you hear', 'Atopic dermatitis, contact dermatitis, and hand eczema are terms you might hear during a visit. The name can help you understand what the clinician is looking at and what they want to ask you about.'],
      ['Describe your experience', 'Record where you noticed a skin change, how long it lasted, and what else was happening around that time. Bring those details to the visit.'],
    ],
    source: ['American Academy of Dermatology overview of eczema types', 'https://www.aad.org/public/diseases/eczema/types'],
    question: 'Which parts of my history help explain the diagnosis?',
  },
  {
    label: 'Treatment terms',
    title: 'Understand treatment words',
    paragraphs: [
      ['Topical, oral, and light therapy', 'A topical treatment goes on the skin. An oral treatment is taken by mouth. Phototherapy uses light under medical supervision. These terms describe how a treatment is given.'],
      ['Ask for the plan in your own words', 'Write down anything you want to clarify about the treatment plan your clinician discusses with you.'],
    ],
    source: ['American Academy of Dermatology overview of atopic dermatitis treatment', 'https://www.aad.org/public/diseases/eczema/types/atopic-dermatitis/treatment'],
    question: 'Can we go over what each part of my treatment plan is for?',
  },
  {
    label: 'Visit preparation',
    title: 'Choose what to bring',
    paragraphs: [
      ['Make a short list', 'Save the questions you most want answered. Note the products or medications you remember using and a few recent changes you want to discuss.'],
      ['Review your summary', 'Open Visit Prep, choose the entries and questions you want to share, and read the summary before saving a copy.'],
    ],
    source: ['National Eczema Association appointment guide', 'https://nationaleczema.org/prepare-for-dermatology-appointment/'],
    question: 'Which details would you like me to track before our next visit?',
  },
] as const

export function Guides({ journal, apply, timelineHref, demo }: {
  journal?: Journal
  apply: ApplyChange
  timelineHref: string
  demo: boolean
}) {
  const [guideIndex, setGuideIndex] = useState(0)
  const [editing, setEditing] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const guide = guides[guideIndex] ?? guides[0]
  const saved = questionsInOrder(journal?.questions ?? [])
  const question = saved.find(({ id }) => id === editing)

  function focusQuestion() {
    requestAnimationFrame(() => document.getElementById('visit-question')?.focus())
  }

  async function removeQuestion(id: string) {
    setDeleting(true)
    setStatus('')
    setError('')
    try {
      await apply((current) => ({ ...current, questions: current.questions.filter((item) => item.id !== id) }))
      if (editing === id) setEditing('')
      setStatus('Question deleted.')
      document.getElementById('question-heading')?.focus()
    } catch {
      setError('The question could not be deleted. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="guide-hero">
        <div className="hero-copy">
          <h1 id="page-title" tabIndex={-1}>Newly diagnosed<br className="desktop-break" /> with eczema?</h1>
          <p>Start with one question for your clinician and a record of what changed. Bring both to your next visit.</p>
          <div className="hero-actions">
            {journal && <button className="button primary" onClick={focusQuestion}>Write a question</button>}
            <a className="text-link" href={timelineHref}>Open my timeline <span aria-hidden="true">→</span></a>
            {!demo && <a className="text-link" href="#demo/my-timeline">Try the fictional demo <span aria-hidden="true">→</span></a>}
          </div>
        </div>
        <img src={guidePhoto} width={1080} height={720} alt="" fetchPriority="high" />
      </div>
      <div className="content-grid guide-content">
        <article className="guide">
          <div className="guide-topics" aria-label="Guide topics" role="group">
            {guides.map(({ label }, index) => (
              <button className="button secondary" type="button" key={label} aria-pressed={guideIndex === index}
                onClick={() => setGuideIndex(index)}>{label}</button>
            ))}
          </div>
          <h2>{guide.title}</h2>
          {guide.paragraphs.map(([title, body]) => <section key={title}><h3>{title}</h3><p>{body}</p></section>)}
          <div className="sources">
            <p>Source checked <time dateTime="2026-12-11">December 11, 2026</time></p>
            <p><a href={guide.source[1]} target="_blank" rel="noreferrer">{guide.source[0]} <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span></a></p>
          </div>
        </article>
        {journal && (
          <section className="panel question-panel" aria-labelledby="question-heading">
            <h2 id="question-heading" tabIndex={-1}>Questions for your visit</h2>
            <QuestionForm key={question?.id ?? 'new'} question={question} suggestion={guide.question}
              onSave={async (text, id) => {
                setStatus('')
                await apply((current) => withQuestion(current, text, id))
                if (id) { setEditing(''); setStatus('Question updated.') }
              }}
              onCancel={question ? () => setEditing('') : undefined} />
            {saved.length > 0 && (
              <ul className="entry-list">
                {saved.map(({ id, text }) => (
                  <li key={id}>
                    <p className="record-notes">{text}</p>
                    <div className="entry-actions">
                      <button className="button secondary" disabled={deleting} onClick={() => {
                        setEditing(id)
                        setStatus('')
                        focusQuestion()
                      }}>Edit question</button>
                      <ConfirmDelete label="Delete question" prompt="Delete this saved question? This can’t be undone."
                        disabled={deleting} onConfirm={() => removeQuestion(id)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {status && <p className="status" role="status">{status}</p>}
            {error && <p className="error" role="alert">{error}</p>}
          </section>
        )}
      </div>
    </>
  )
}
