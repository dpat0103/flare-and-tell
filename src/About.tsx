export function About() {
  return (
    <article className="about">
      <header className="page-intro">
        <h1 id="page-title" tabIndex={-1}>About and privacy</h1>
        <p>What Flare &amp; Tell does, what it doesn’t do, and what stays on your device.</p>
      </header>
      <div className="panel about-body">
        <section>
          <h2>What Flare &amp; Tell is</h2>
          <p>A tool for people living with eczema. It reads a product’s ingredient list from a photo or pasted text into a list you can check and edit. It is being built to compare that list with common contact allergens and your own, and does not do that yet.</p>
        </section>
        <section>
          <h2>It is not medical advice</h2>
          <p>Flare &amp; Tell does not diagnose conditions, identify causes or triggers, or recommend treatment. It does not say whether a product is safe for you. Talk with a health professional about your care.</p>
        </section>
        <section>
          <h2>What stays on your device</h2>
          <p>Label photos and ingredient text are read in your browser, never sent anywhere and not saved. There are no accounts, and the app uses no analytics or tracking.</p>
          <p>Loading the app itself is an ordinary web request. The hosting provider, Cloudflare, receives the usual request details, such as your IP address and browser type, as it would for any website. The first photo scan downloads the reading software from this site.</p>
        </section>
        <section>
          <h2>If you used the earlier journal</h2>
          <p>Flare &amp; Tell used to keep a journal. This version no longer opens it. Anything you saved stays in this browser. To remove it, open your browser’s settings, find the stored data for this site and delete it.</p>
        </section>
        <section>
          <h2>Report a problem</h2>
          <p>Report a privacy or security problem privately through the project’s <a href="https://github.com/dpat0103/flare-and-tell/security" target="_blank" rel="noreferrer">GitHub security page <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>. Never include personal health information.</p>
        </section>
      </div>
    </article>
  )
}
