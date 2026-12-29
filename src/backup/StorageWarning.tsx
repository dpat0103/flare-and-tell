import './backup.css'

// Whether this is a browser on an iPhone or iPad, and not the app opened from the home screen.
// WebKit deletes what a site saved after seven days without the person interacting with it,
// except for home screen apps (https://webkit.org/tracking-prevention/). Safari on a Mac also has
// `standalone`, but no touch screen. An iPad can call itself a Mac, so its name is no help.
export const inPhoneBrowser = () => 'standalone' in navigator && navigator.standalone === false && navigator.maxTouchPoints > 0

export function StorageWarning() {
  return (
    <section className="panel storage-warning" aria-labelledby="storage-warning-title">
      <h2 id="storage-warning-title">This browser may delete what you saved</h2>
      <p>Safari can delete your list and products if you do not use Flare &amp; Tell for about a week. Other browsers on an iPhone or iPad may do the same. This does not apply to the app on your home screen.</p>
      <details>
        <summary>How to keep them</summary>
        <ol>
          <li><a href="#backup">Download a backup</a>.</li>
          <li>Open Share and tap <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if you see it, then tap <strong>Add</strong>.</li>
          <li>Open Flare &amp; Tell from your home screen. It may start empty. Go to <strong>My list</strong>, choose <strong>Back it up</strong> and restore the file there.</li>
        </ol>
        <p>From then on, use the one on your home screen. What you save there does not appear here. Keep making backups there too.</p>
      </details>
    </section>
  )
}
