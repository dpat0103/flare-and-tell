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
          <p>A tool for anyone who checks the products in their routine, with eczema, a contact allergy or neither. It reads a product’s ingredient list from a photo or pasted text into a list you can check and edit, and compares each name with a catalog of common contact allergens and with your own list.</p>
          <p>It checks the ingredient lists of personal care products, such as skincare, shampoo and makeup. It does not check for food or drug allergies.</p>
        </section>
        <section>
          <h2>What a result can and cannot tell you</h2>
          <p>A match means a name on the label is in the catalog. “No match found” appears only after you confirm that the list is complete, and means only that none of its names is one being checked for. Irritants are not checked unless you add them. The catalog is a starting set: it leaves out latex, metals, dyes and many fragrance chemicals, and no clinician has reviewed it. “Fragrance” on a label can hide chemicals it does not name.</p>
          <p>Only a patch test shows which allergens apply to you.</p>
        </section>
        <section>
          <h2>It is not medical advice</h2>
          <p>Flare &amp; Tell does not diagnose conditions, identify causes or triggers, or recommend treatment. It does not say whether a product is safe for you. Talk with a health professional about your care.</p>
        </section>
        <section>
          <h2>What stays on your device</h2>
          <p>Label photos and ingredient text are read in your browser and never sent anywhere. Photos are never saved. Your list, any product you choose to save and the dates of reactions or flares you record are kept in this browser only. For a reaction, only the dates are saved. For a product that means the ingredient text and the details you enter, such as when you started and stopped using it. The browser also keeps the date of your last backup download. Clearing this site’s data removes all of it, and Safari can delete it if you do not use the app for about a week, so <a href="#backup">keep a backup</a>. The backup is a file that stays with you. There are no accounts, and the app uses no analytics or tracking.</p>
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
