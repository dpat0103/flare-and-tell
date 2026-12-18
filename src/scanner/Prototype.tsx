import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { readIngredients, watchedIngredients } from './ingredients'
import '../styles.css'
import './prototype.css'

type Result = { ingredients: string[]; matches: string[] }

function Prototype() {
  const activeScan = useRef<AbortController | undefined>(undefined)
  const photoRef = useRef('')
  const [photo, setPhoto] = useState('')
  const [text, setText] = useState('')
  const [watch, setWatch] = useState('')
  const [complete, setComplete] = useState(false)
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState('')
  const [result, setResult] = useState<Result>()

  useEffect(() => () => {
    activeScan.current?.abort()
    URL.revokeObjectURL(photoRef.current)
  }, [])

  function clearPhoto() {
    activeScan.current?.abort()
    activeScan.current = undefined
    URL.revokeObjectURL(photoRef.current)
    photoRef.current = ''
    setPhoto('')
    setReading(false)
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      setStatus('Choose a photo under 20 MB, or type or paste the label.')
      return
    }

    clearPhoto()
    const controller = new AbortController()
    activeScan.current = controller
    const url = URL.createObjectURL(file)
    photoRef.current = url
    setPhoto(url)
    setText('')
    setResult(undefined)
    setComplete(false)
    setReading(true)
    setStatus('Reading your photo on this device…')
    const timer = window.setTimeout(() => controller.abort(), 45_000)
    try {
      const { recognizeLabel } = await import('./ocr')
      const found = await recognizeLabel(url, controller.signal)
      if (activeScan.current !== controller) return
      setText(found.text)
      setStatus(found.text
        ? `Read in ${(found.elapsed / 1000).toFixed(1)} seconds. Compare the text with your package.`
        : 'No text was read. Try another photo, or type or paste the label.')
    } catch {
      if (activeScan.current === controller) {
        setStatus('The photo could not be read. Try another photo, or type or paste the label.')
      }
    } finally {
      window.clearTimeout(timer)
      if (activeScan.current === controller) {
        activeScan.current = undefined
        setReading(false)
      }
    }
  }

  function checkPanel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ingredients = readIngredients(text)
    if (!complete || !ingredients) {
      setResult(undefined)
      setStatus('Incomplete panel. Check that the text includes the whole ingredient list before checking matches.')
      return
    }
    setStatus('')
    setResult({ ingredients, matches: watchedIngredients(ingredients, watch) })
  }

  return (
    <main className="shell scanner">
      <header className="page-intro">
        {import.meta.env.MODE === 'scanner-demo' && <a href="/#demo/my-timeline">Back to the fictional demo</a>}
        <h1>Cosmetic label scanner</h1>
        <p>Read a U.S. English cosmetic ingredient panel and check it against terms you choose. Use a fictional label for this local test.</p>
      </header>
      <form className="panel scanner-form" onSubmit={checkPanel}>
        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Review the ingredient panel</h2>
          <p>Photograph just the ingredient list or choose a photo. You can also type or paste the list below.</p>
          <div className="scanner-file">
            <label className="button secondary">Take a photo
              <input type="file" accept="image/*" capture="environment" onChange={selectPhoto} />
            </label>
            <label className="button secondary">Choose a photo
              <input type="file" accept="image/*" onChange={selectPhoto} />
            </label>
          </div>
          {photo && <div className="scanner-photo">
            <img src={photo} alt="Selected package label for comparison" />
            <button className="button secondary" type="button" onClick={() => {
              clearPhoto()
              setStatus('')
            }}>{reading ? 'Cancel scan' : 'Remove photo'}</button>
          </div>}
          <label htmlFor="ingredient-panel">Ingredient list</label>
          <textarea id="ingredient-panel" rows={5} value={text} disabled={reading} onChange={event => {
            setText(event.target.value)
            setComplete(false)
            setResult(undefined)
          }} />
          <label className="scanner-confirm"><input type="checkbox" checked={complete} disabled={reading}
            onChange={event => {
              setComplete(event.target.checked)
              setResult(undefined)
            }} /> I checked the full ingredient list against the package.</label>
        </section>
        <section aria-labelledby="watch-heading">
          <h2 id="watch-heading">Ingredients to watch</h2>
          <label htmlFor="watch-terms">Enter exact label names, one per line or separated by commas.</label>
          <textarea id="watch-terms" rows={3} value={watch} onChange={event => {
            setWatch(event.target.value)
            setResult(undefined)
          }} />
          <p>Photos, text, and watch terms are held in this scan session.</p>
        </section>
        <div className="form-actions">
          <button className="button primary" disabled={reading}>Check ingredients</button>
          <button className="button secondary" type="button" onClick={() => {
            clearPhoto()
            setText('')
            setWatch('')
            setComplete(false)
            setStatus('')
            setResult(undefined)
          }}>Clear session</button>
        </div>
        <p role="status">{status || (result ? 'Ingredient check complete. See the results below.' : '')}</p>
      </form>
      {result && <section className="panel scanner-results" aria-labelledby="results-heading">
        <h2 id="results-heading">Ingredients found on the label</h2>
        <p>{watch.trim()
          ? result.matches.length ? 'Ingredients on your watch list are marked below.' : 'No watch terms found in the text you confirmed.'
          : 'Add a watch term to check for a specific ingredient.'}</p>
        <ul>{result.ingredients.map((ingredient, index) => (
          <li key={index}>{ingredient}{result.matches.includes(ingredient) && <strong> · Watch term found</strong>}</li>
        ))}</ul>
        <p>Check the original package before making an allergy decision. Some components can appear under a shared label such as fragrance.</p>
      </section>}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Prototype />)
