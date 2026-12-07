import Hero3D from './Hero3D'
import LoadingScreen from './ui/LoadingScreen'

// The 3D hero, then the rest of the page. The sections below are placeholders to show the hand-off;
// replace them with your own content (or embed only <Hero3D /> in your site).
export default function App() {
  return (
    <>
      <LoadingScreen />
      <Hero3D />
      <main className="page">
        <section id="work" className="page-section">
          <h2>Work</h2>
          <p>
            Placeholder: selected galleries go here. Full portfolio at{' '}
            <a href="https://ashergreenephoto.com">ashergreenephoto.com</a>.
          </p>
        </section>
        <section id="contact" className="page-section">
          <h2>Contact</h2>
          <p>
            Placeholder: <a href="mailto:ashergreenephoto@gmail.com">ashergreenephoto@gmail.com</a> ·{' '}
            <a href="https://www.linkedin.com/in/ashergreene">LinkedIn</a>
          </p>
        </section>
      </main>
      <footer className="site-credit">
        <p>
          3D hero built on{' '}
          <a href="https://github.com/dayinji/sen-3d-resume" target="_blank" rel="noopener noreferrer">
            sen-3d-resume
          </a>{' '}
          by{' '}
          <a href="https://about.senbuzy.com" target="_blank" rel="noopener noreferrer">
            Sen Zheng
          </a>{' '}
          (MIT licence)
        </p>
      </footer>
    </>
  )
}
