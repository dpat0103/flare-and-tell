import { percent, scale, survey } from './survey'
import './survey.css'

export function Survey() {
  const [adult, child] = survey.groups.map(group => percent(group.total.estimate))
  return (
    <section className="panel survey" aria-labelledby="numbers-heading">
      <strong>U.S. survey estimates · {survey.year}</strong>
      <h2 id="numbers-heading">{survey.measure}</h2>
      <p>In {survey.year}, an estimated {adult} of U.S. adults and {child} of children ages 0–17 had diagnosed eczema.</p>
      <div aria-hidden="true">
        {survey.groups.map(({ total }) => (
          <div key={total.age}>
            <div className="bar-label"><span>{total.age}</span><strong>{percent(total.estimate)}</strong></div>
            <div className="bar-track"><div style={{ width: total.estimate / scale * 100 + '%' }} /></div>
          </div>
        ))}
        <div className="bar-axis">{[0, 5, 10, scale].map(tick => <span key={tick}>{tick}%</span>)}</div>
      </div>
      <p>{survey.definition}</p>
      <p>The {survey.survey} represents the {survey.population}.</p>
      <details>
        <summary>Age groups and 95% confidence intervals</summary>
        <table>
          <caption>Diagnosed eczema by age in years · U.S., {survey.year}</caption>
          <thead><tr><th scope="col">Age</th><th scope="col">Share</th><th scope="col">95% interval</th></tr></thead>
          {survey.groups.map(group => (
            <tbody key={group.brief}>
              {[group.total, ...group.ages].map(row => (
                <tr key={row.age}>
                  <th scope="row">{row.age}</th><td>{percent(row.estimate)}</td>
                  <td>{percent(row.low)}–{percent(row.high)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p>Intervals show uncertainty from sampling. Small differences can occur by chance.</p>
        {survey.groups.map(group => <p key={group.brief}>{group.note}</p>)}
      </details>
      <div className="sources">
        <p>{survey.provider} · Tables 1 and 3 · Published <time dateTime={survey.published}>January 8, 2026</time></p>
        {survey.groups.map(group => <a key={group.brief} href={group.url} target="_blank" rel="noreferrer">
          Data Brief {group.brief} · {group.total.age} <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span>
        </a>)}
        <p>Checked <time dateTime={survey.checked}>December 12, 2026</time></p>
      </div>
    </section>
  )
}
