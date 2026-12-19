export function About({ demo }: { demo: boolean }) {
  return (
    <article className="about">
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>About and privacy</h1>
        <p>What Flare &amp; Tell does, what it doesn’t do, and where your journal is kept.</p>
      </header>
      <div className="panel about-body">
        <section>
          <h2>What Flare &amp; Tell is</h2>
          <p>A journal for people living with eczema. You record what changed, such as products, routines and what you notice about your skin, and choose what to bring to your next appointment.</p>
        </section>
        <section>
          <h2>It is not medical advice</h2>
          <p>Flare &amp; Tell does not diagnose conditions, identify causes or triggers, or recommend treatment. The guides and Explore answers are short summaries of public patient resources and have not been reviewed by a clinician. Talk with a health professional about your care. In an emergency, contact your local emergency services.</p>
        </section>
        <section>
          <h2>Where your journal is kept</h2>
          <p>Your entries, products and questions are stored only in this browser on this device. There are no accounts and no server that receives your journal, and the app uses no analytics or tracking. Nobody else, including the people who make Flare &amp; Tell, can see or recover it.</p>
          {demo && <p>In the fictional demo, changes stay in memory and disappear when you reload or reset the demo.</p>}
        </section>
        <section>
          <h2>What leaves your browser</h2>
          <p>Only the files you choose to download. A visit summary PDF contains the entries, products and questions you selected. A JSON backup contains your whole journal. Once downloaded, they are ordinary files on your device, so store and share them with care.</p>
          <p>Loading the app itself is an ordinary web request. The hosting provider, Cloudflare, receives the usual request details, such as your IP address and browser type, as it would for any website. Those requests never include your journal.</p>
          <p>Scan a Label reads label photos on your device. The first scan downloads the reading software from this site; your photo and its text are never sent anywhere and are not saved.</p>
        </section>
        <section>
          <h2>Keeping your journal</h2>
          <p>Clearing this site’s data, using a private window, or switching browsers or devices can leave you with an empty journal. Download a backup from My Data and restore it wherever you need it.</p>
        </section>
        <section>
          <h2>Links to other sites</h2>
          <p>Source links open other organizations’ websites in a new tab. Their own privacy policies apply there.</p>
        </section>
        <section>
          <h2>Report a problem</h2>
          <p>Report a privacy or security problem privately through the project’s <a href="https://github.com/dpat0103/flare-and-tell/security" target="_blank" rel="noreferrer">GitHub security page <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>. Never include real journal entries or backups.</p>
        </section>
      </div>
    </article>
  )
}
