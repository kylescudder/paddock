import { Link } from '@tanstack/react-router'
import { ArrowLeft, Flag } from 'lucide-react'
import { App } from '../components/App'

// Shown for any address the router doesn't know. The server still answers 404.
export function NotFound() {
  return (
    <App admin={false}>
      {() => (
        <main className='collection not-found'>
          <section className='hero'>
            <div className='hero-copy'>
              <h1>
                This lap
                <br />
                <span>doesn’t exist.</span>
              </h1>
              <p>
                There’s no page at this address. Every race weekend and session
                artwork is in the collection.
              </p>
              <Link to='/' className='button primary not-found-back'>
                <ArrowLeft size={16} aria-hidden />
                Back to the collection
              </Link>
            </div>
            <div className='featured not-found-art' aria-hidden>
              <div className='featured-top'>
                <span>Lap 404</span>
                <span>
                  <span className='status-dot warning' />
                  Not on the calendar
                </span>
              </div>
              <div className='not-found-frame'>
                <Flag size={32} />
              </div>
            </div>
          </section>
        </main>
      )}
    </App>
  )
}
