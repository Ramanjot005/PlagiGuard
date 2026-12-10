import { useState } from 'react'
import { Link } from 'react-router-dom'
import heroImage from '../assets/plagiguard-hero.jpg'
import showcaseImage from '../assets/plagiguard-showcase.jpg'
import PgIcon from '../components/PgIcon.jsx'
import { getDashboardPath, useAuth } from '../context/auth.js'
import './Home.css'

function tokenizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function buildNgrams(tokens, n) {
  const grams = new Set()
  if (tokens.length < n) return grams
  for (let i = 0; i <= tokens.length - n; i += 1) {
    grams.add(tokens.slice(i, i + n).join(' '))
  }
  return grams
}

function compareTexts(textA, textB, ngramSize) {
  const tokensA = tokenizeText(textA)
  const tokensB = tokenizeText(textB)
  const gramsA = buildNgrams(tokensA, ngramSize)
  const gramsB = buildNgrams(tokensB, ngramSize)

  if (gramsA.size === 0 || gramsB.size === 0) {
    return { similarity: 0, sharedCount: 0 }
  }

  let intersection = 0
  for (const gram of gramsA) {
    if (gramsB.has(gram)) intersection += 1
  }
  const union = gramsA.size + gramsB.size - intersection
  const similarity = union > 0 ? (intersection / union) * 100 : 0
  return { similarity, sharedCount: intersection }
}

const SAMPLE_VALUES = [18, 34, 57, 72, 42, 24]
const SPARK_W = 520
const SPARK_H = 150
const SPARK_PAD = 14
const SPARK_POINTS = SAMPLE_VALUES.map((val, i) => {
  const x = SPARK_PAD + (i / (SAMPLE_VALUES.length - 1)) * (SPARK_W - SPARK_PAD * 2)
  const y = SPARK_H - SPARK_PAD - (val / 100) * (SPARK_H - SPARK_PAD * 2)
  return [x, y]
})
const SPARK_LINE = SPARK_POINTS.map((p) => p.join(',')).join(' ')
const SPARK_AREA = `${SPARK_PAD},${SPARK_H - SPARK_PAD} ${SPARK_LINE} ${SPARK_W - SPARK_PAD},${SPARK_H - SPARK_PAD}`

export default function Home() {
  const { user } = useAuth()
  const [textA, setTextA] = useState('')
  const [textB, setTextB] = useState('')
  const [ngramSize, setNgramSize] = useState(3)
  const [quickResult, setQuickResult] = useState(null)

  const wordsA = tokenizeText(textA).length
  const wordsB = tokenizeText(textB).length
  const getStartedPath = user ? getDashboardPath(user.role) : '/register'

  function handleQuickAnalyze() {
    if (!textA.trim() || !textB.trim()) {
      setQuickResult({ error: 'Enter text in both boxes to compare.' })
      return
    }
    if (wordsA < ngramSize || wordsB < ngramSize) {
      setQuickResult({
        error: `Each text needs at least ${ngramSize} words for ${ngramSize}-gram comparison.`,
      })
      return
    }
    const { similarity, sharedCount } = compareTexts(textA, textB, ngramSize)
    setQuickResult({
      similarity,
      sharedCount,
      flagged: similarity >= 30,
    })
  }

  return (
    <main className="pg-home">
      <section className="pg-hero">
        <div className="pg-home-container pg-hero-shell">
          <div>
            <span className="pg-pill-badge">
              <span className="pg-pill-dot" />
              Free plagiarism checker for students &amp; researchers
            </span>
            <h1 className="pg-hero-title">
              Check similarity with a clearer, more professional workflow.
            </h1>
            <p className="pg-hero-subtitle">
              PlagiGuard helps students submit confidently and helps instructors review assignment
              pairs using transparent tokenization, n-grams and Jaccard similarity.
            </p>
            <div className="pg-hero-actions">
              <Link className="btn btn-primary" to={getStartedPath}>
                {user ? 'Open Dashboard →' : 'Get Started →'}
              </Link>
              <a className="btn btn-secondary" href="#how-it-works">
                Learn More
              </a>
            </div>
            <div className="pg-hero-proof-row">
              <div className="pg-proof-item">
                <strong>Tokenize</strong>
                <span>Normalize academic text</span>
              </div>
              <div className="pg-proof-item">
                <strong>N-grams</strong>
                <span>Find repeated phrasing</span>
              </div>
              <div className="pg-proof-item">
                <strong>Jaccard</strong>
                <span>Compute similarity</span>
              </div>
            </div>
            <div className="pg-hero-mini-banner">
              <img src={heroImage} alt="PlagiGuard similarity checker preview" />
              <div>
                <strong>Built for students &amp; researchers</strong>
                <span>Clear reports, simple submission flow and instructor review.</span>
              </div>
            </div>
          </div>

          <div className="pg-hero-report-card">
            <div className="pg-report-headline">
              <div>
                <span className="pg-eyebrow">Similarity report</span>
                <h3>Instructor review snapshot</h3>
              </div>
              <span className="pg-badge pg-badge--danger">68.4% flagged</span>
            </div>
            <div className="pg-report-score-row">
              <div className="pg-report-score-ring">
                <strong>68%</strong>
                <span>similarity</span>
              </div>
              <div className="pg-report-metrics">
                <div>
                  <span>Top match</span>
                  <strong>Student B</strong>
                </div>
                <div>
                  <span>Shared n-grams</span>
                  <strong>12</strong>
                </div>
                <div>
                  <span>Review threshold</span>
                  <strong>35%</strong>
                </div>
              </div>
            </div>
            <div className="pg-report-lines">
              <span style={{ width: '74%' }} />
              <span style={{ width: '58%' }} />
              <span style={{ width: '82%' }} />
              <span style={{ width: '46%' }} />
            </div>
            <div className="pg-report-caption">
              <span>Evidence-first review</span>
              <span>Matched phrases highlighted for instructors</span>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-trust-section">
        <div className="pg-home-container pg-trust-grid">
          <div>
            <span className="pg-eyebrow">Built for</span>
            <strong>Students</strong>
            <span>Submit, view status and review feedback.</span>
          </div>
          <div>
            <span className="pg-eyebrow">Built for</span>
            <strong>Researchers</strong>
            <span>Compare drafts and inspect repeated phrasing.</span>
          </div>
          <div>
            <span className="pg-eyebrow">Built for</span>
            <strong>Instructors</strong>
            <span>Publish assignments, compare submissions and mark work.</span>
          </div>
          <div>
            <span className="pg-eyebrow">Engine</span>
            <strong>Transparent</strong>
            <span>Assignment-scoped n-gram and Jaccard analysis.</span>
          </div>
        </div>
      </section>

      <section className="pg-home-section">
        <div className="pg-home-container pg-showcase-banner">
          <div className="pg-showcase-copy">
            <span className="pg-eyebrow">A better academic workspace</span>
            <h2>Everything important is easier to find.</h2>
            <p>
              Move from a public quick check to a structured student or instructor workspace
              without losing the clarity of the comparison process.
            </p>
            <div className="pg-showcase-points">
              <span>✓ Clear student results</span>
              <span>✓ Instructor controls</span>
              <span>✓ Assignment publishing</span>
              <span>✓ Evidence-first reports</span>
            </div>
            <a className="btn btn-primary" href="#how-it-works">
              See how it works →
            </a>
          </div>
          <div className="pg-showcase-media">
            <img src={showcaseImage} alt="PlagiGuard product screens and academic workflow" />
          </div>
        </div>
      </section>

      <section className="pg-home-section">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Why PlagiGuard</span>
              <h2>Built to be clear before it is clever.</h2>
              <p>
                A professional plagiarism workspace should make the important things obvious: what
                was submitted, how similarity was calculated, why a result was flagged and what
                happens next.
              </p>
            </div>
          </div>

          <div className="pg-value-grid">
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="shield" size={20} />
              </span>
              <h3>Transparent methodology</h3>
              <p>
                Students and instructors can explain the pipeline from word validation and
                tokenization to n-grams and Jaccard similarity.
              </p>
            </article>
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="home" size={20} />
              </span>
              <h3>Role-based workspace</h3>
              <p>
                Students focus on their own work and results. Instructors get publishing,
                reporting, marking and settings controls.
              </p>
            </article>
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="reports" size={20} />
              </span>
              <h3>Evidence over guesswork</h3>
              <p>
                Reports show the highest match and matching n-grams so a reviewer has something
                concrete to inspect.
              </p>
            </article>
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="assignments" size={20} />
              </span>
              <h3>Designed for teaching</h3>
              <p>
                Clear language and a readable interface make the project easier to demonstrate,
                test and present.
              </p>
            </article>
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="settings" size={20} />
              </span>
              <h3>Instructor control</h3>
              <p>
                Minimum words, n-gram size and review threshold remain instructor settings, keeping
                comparison rules consistent.
              </p>
            </article>
            <article className="pg-value-card">
              <span className="pg-value-icon">
                <PgIcon name="results" size={20} />
              </span>
              <h3>Responsive on every screen</h3>
              <p>
                Consistent cards, clear visual hierarchy and refined typography keep the interface
                comfortable on laptops and smaller devices.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="quick-check">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Free quick check</span>
              <h2>Compare two pieces of text before you submit.</h2>
              <p>
                This demo uses the same local n-gram + Jaccard engine as the assignment workflow.
                It does not search the public web.
              </p>
            </div>
            <span className="pg-live-engine-pill">
              <span />
              Browser analysis
            </span>
          </div>

          <div className="pg-checker-shell">
            <div className="pg-checker-column">
              <div className="pg-checker-label-row">
                <label htmlFor="quick-text-a">Text A</label>
                <span>{wordsA} words</span>
              </div>
              <textarea
                id="quick-text-a"
                className="pg-checker-textarea"
                rows={9}
                placeholder="Paste your draft, research paragraph or assignment answer here..."
                value={textA}
                onChange={(e) => setTextA(e.target.value)}
              />
            </div>

            <div className="pg-checker-column">
              <div className="pg-checker-label-row">
                <label htmlFor="quick-text-b">Text B</label>
                <span>{wordsB} words</span>
              </div>
              <textarea
                id="quick-text-b"
                className="pg-checker-textarea"
                rows={9}
                placeholder="Paste another version, source paragraph or sample submission here..."
                value={textB}
                onChange={(e) => setTextB(e.target.value)}
              />
            </div>

            <div className="pg-checker-controls">
              <div className="pg-checker-control">
                <label htmlFor="quick-ngram">N-gram size</label>
                <select
                  id="quick-ngram"
                  className="form-select"
                  value={ngramSize}
                  onChange={(e) => setNgramSize(Number(e.target.value))}
                >
                  <option value={2}>2-gram</option>
                  <option value={3}>3-gram</option>
                  <option value={4}>4-gram</option>
                  <option value={5}>5-gram</option>
                </select>
              </div>

              <button
                className="btn btn-primary"
                type="button"
                onClick={handleQuickAnalyze}
              >
                Analyze similarity →
              </button>

              <div
                className={`pg-checker-result ${
                  quickResult && !quickResult.error
                    ? quickResult.flagged
                      ? 'is-flagged'
                      : 'is-clear'
                    : ''
                }`}
                aria-live="polite"
              >
                <span className="pg-checker-result-label">Similarity</span>
                <strong>
                  {quickResult && !quickResult.error
                    ? `${quickResult.similarity.toFixed(1)}%`
                    : '—'}
                </strong>
                <span>
                  {quickResult?.error
                    ? quickResult.error
                    : quickResult
                      ? `${quickResult.sharedCount} shared ${ngramSize}-grams (${
                          quickResult.flagged ? 'Flagged ≥ 30%' : 'Clear'
                        })`
                      : 'Enter two texts to compare.'}
                </span>
              </div>
            </div>

            <div className="pg-checker-disclaimer">
              <span>
                <PgIcon name="info" size={16} />
              </span>
              <p>
                <strong>Transparent by design.</strong> PlagiGuard’s engine compares stored or
                pasted text using tokenization, n-grams and Jaccard similarity. It is not a search
                engine or internet-wide plagiarism database.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="features">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Features</span>
              <h2>Everything important, without a crowded interface.</h2>
              <p>
                The workspace is split by role so students see what they need while instructors get
                the review controls they need.
              </p>
            </div>
          </div>

          <div className="pg-feature-grid">
            <article className="pg-feature-card">
              <div className="pg-feature-icon">01</div>
              <div>
                <span className="pg-feature-kicker">Student workflow</span>
                <h3>Submit with confidence</h3>
                <p>
                  Choose an assignment, validate word count, upload PDF/DOCX/TXT or paste text, then
                  see whether the submission is flagged or clear.
                </p>
              </div>
            </article>
            <article className="pg-feature-card">
              <div className="pg-feature-icon">02</div>
              <div>
                <span className="pg-feature-kicker">Similarity engine</span>
                <h3>Understand the score</h3>
                <p>
                  Normalized tokens become n-grams and Jaccard similarity produces a readable
                  percentage with matching evidence.
                </p>
              </div>
            </article>
            <article className="pg-feature-card">
              <div className="pg-feature-icon">03</div>
              <div>
                <span className="pg-feature-kicker">Instructor review</span>
                <h3>Review, mark and publish</h3>
                <p>
                  Create assignments, inspect flagged pairs, open evidence and record marks and
                  feedback in one workspace.
                </p>
              </div>
            </article>
            <article className="pg-feature-card">
              <div className="pg-feature-icon">04</div>
              <div>
                <span className="pg-feature-kicker">Reports</span>
                <h3>Similarity pair reports</h3>
                <p>
                  Filter pairs by threshold, inspect matching n-grams, and drill into individual
                  submissions for grading.
                </p>
              </div>
            </article>
            <article className="pg-feature-card">
              <div className="pg-feature-icon">05</div>
              <div>
                <span className="pg-feature-kicker">Profile &amp; account</span>
                <h3>Manage your identity</h3>
                <p>
                  Update your display name and profile avatar URL while keeping your role and
                  academic records organized.
                </p>
              </div>
            </article>
            <article className="pg-feature-card">
              <div className="pg-feature-icon">06</div>
              <div>
                <span className="pg-feature-kicker">Academic clarity</span>
                <h3>Explain every step</h3>
                <p>
                  From validation to review, the method is written in plain language so the workflow
                  is easy to understand and audit.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="how-it-works">
        <div className="pg-home-container pg-workflow-grid">
          <div>
            <span className="pg-eyebrow">How it works</span>
            <h2>A simple academic integrity workflow.</h2>
            <p className="pg-workflow-intro">
              PlagiGuard keeps the process visible from submission to review, so a similarity score
              is treated as a signal for instructor inspection rather than a final judgment on its
              own.
            </p>
            <Link className="pg-text-link" to={getStartedPath}>
              Start using PlagiGuard →
            </Link>
          </div>

          <div className="pg-workflow-steps">
            <div className="pg-workflow-step">
              <span>01</span>
              <div>
                <strong>Submit</strong>
                <p>Student uploads a PDF/DOCX/TXT file or pastes their assignment text.</p>
              </div>
            </div>
            <div className="pg-workflow-step">
              <span>02</span>
              <div>
                <strong>Normalize &amp; tokenize</strong>
                <p>Text is cleaned and converted into comparable word tokens.</p>
              </div>
            </div>
            <div className="pg-workflow-step">
              <span>03</span>
              <div>
                <strong>Compare</strong>
                <p>N-grams are compared pairwise within the assignment using Jaccard similarity.</p>
              </div>
            </div>
            <div className="pg-workflow-step">
              <span>04</span>
              <div>
                <strong>Review &amp; mark</strong>
                <p>Instructors inspect matches, mark work and add feedback.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="analytics-preview">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Analytics</span>
              <h2>See the review pattern at a glance.</h2>
              <p>
                Illustrative preview of how PlagiGuard visualizes similarity trends, flagged
                distribution, and threshold bands.
              </p>
            </div>
            <span className="pg-analytics-live-pill">Illustrative preview</span>
          </div>

          <div className="pg-home-analytics-stats">
            <div className="pg-home-analytics-stat">
              <span>Average similarity</span>
              <strong>41.2%</strong>
              <small>Across sample submissions</small>
            </div>
            <div className="pg-home-analytics-stat">
              <span>Submissions</span>
              <strong>6</strong>
              <small>Assignment-scoped set</small>
            </div>
            <div className="pg-home-analytics-stat">
              <span>Flagged</span>
              <strong>2</strong>
              <small>At or above the review threshold</small>
            </div>
          </div>

          <div className="pg-home-analytics-grid">
            <article className="pg-chart-card pg-chart-card-wide">
              <div className="pg-chart-card-head">
                <div>
                  <span className="pg-chart-kicker">Similarity trend</span>
                  <h3>Submission similarity pattern</h3>
                </div>
                <span className="pg-chart-note">0–100%</span>
              </div>
              <div className="pg-spark-wrap">
                <svg
                  className="pg-spark-chart"
                  viewBox="0 0 520 150"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Similarity trend chart"
                >
                  <defs>
                    <linearGradient id="pgSparkFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#818cf8" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polyline points={SPARK_AREA} fill="url(#pgSparkFill)" stroke="none" />
                  <polyline
                    points={SPARK_LINE}
                    fill="none"
                    stroke="#8b9cff"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {SPARK_POINTS.map(([x, y], idx) => (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r="4"
                      fill="#dbeafe"
                      stroke="#6478ff"
                      strokeWidth="3"
                    />
                  ))}
                </svg>
              </div>
              <div className="pg-chart-axis">
                <span>Lower overlap</span>
                <span>Higher overlap</span>
              </div>
            </article>

            <article className="pg-chart-card">
              <div className="pg-chart-card-head">
                <div>
                  <span className="pg-chart-kicker">Review status</span>
                  <h3>Flagged distribution</h3>
                </div>
              </div>
              <div className="pg-donut-wrap">
                <div className="pg-status-donut">
                  <div className="pg-donut-center">
                    <strong>33%</strong>
                    <span>flagged</span>
                  </div>
                </div>
              </div>
              <div className="pg-donut-legend">
                <span>
                  <i className="pg-legend-dot pg-legend-flagged" />
                  Flagged
                </span>
                <span>
                  <i className="pg-legend-dot pg-legend-clear" />
                  Clear
                </span>
              </div>
            </article>

            <article className="pg-chart-card pg-chart-card-full">
              <div className="pg-chart-card-head">
                <div>
                  <span className="pg-chart-kicker">Similarity bands</span>
                  <h3>Where results land</h3>
                </div>
              </div>
              <div className="pg-analytics-bars">
                <div className="pg-analytics-bar-row">
                  <div className="pg-analytics-bar-label">
                    <span>Clear (&lt; 35%)</span>
                    <strong>3</strong>
                  </div>
                  <div className="pg-analytics-bar-track">
                    <span style={{ width: '100%' }} />
                  </div>
                </div>
                <div className="pg-analytics-bar-row">
                  <div className="pg-analytics-bar-label">
                    <span>Review (35–69%)</span>
                    <strong>2</strong>
                  </div>
                  <div className="pg-analytics-bar-track">
                    <span style={{ width: '66%' }} />
                  </div>
                </div>
                <div className="pg-analytics-bar-row">
                  <div className="pg-analytics-bar-label">
                    <span>High (≥ 70%)</span>
                    <strong>1</strong>
                  </div>
                  <div className="pg-analytics-bar-track">
                    <span style={{ width: '33%' }} />
                  </div>
                </div>
              </div>
              <p className="pg-chart-footnote">
                Use the same threshold configured by the instructor for review decisions.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="solutions">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Solutions</span>
              <h2>Different roles, different priorities.</h2>
            </div>
          </div>

          <div className="pg-solutions-grid">
            <article className="pg-solution-card">
              <span className="pg-eyebrow">For students</span>
              <h3>Submit, understand, improve.</h3>
              <p>
                See your assignments, submit work, check the result and review marks and feedback
                without access to instructor-only controls.
              </p>
              <Link className="pg-text-link" to="/register">
                Create student account →
              </Link>
            </article>

            <article className="pg-solution-card">
              <span className="pg-eyebrow">For instructors</span>
              <h3>Publish and review from one place.</h3>
              <p>
                Create assignments, tune similarity settings, inspect submission pairs and record
                marks and feedback.
              </p>
              <Link className="pg-text-link" to="/login">
                Sign in as instructor →
              </Link>
            </article>

            <article className="pg-solution-card">
              <span className="pg-eyebrow">For researchers</span>
              <h3>Compare drafts transparently.</h3>
              <p>
                Use the quick checker or stored assignment workflow to compare wording changes and
                repeated phrases without external APIs.
              </p>
              <a className="pg-text-link" href="#quick-check">
                Try the quick checker →
              </a>
            </article>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="faq">
        <div className="pg-home-container pg-faq-grid">
          <div>
            <span className="pg-eyebrow">FAQ</span>
            <h2>Questions before you use PlagiGuard?</h2>
            <p className="mt-2">A few quick answers for students, researchers and instructors.</p>
          </div>

          <div className="pg-faq-list">
            <details open>
              <summary>Does PlagiGuard search the whole internet?</summary>
              <p>
                No. PlagiGuard compares submissions within each assignment using tokenization,
                n-grams and Jaccard similarity. It does not call an internet plagiarism API.
              </p>
            </details>
            <details>
              <summary>Can students change the similarity rules?</summary>
              <p>
                No. N-gram size, threshold and minimum-word settings are instructor-only in the
                authenticated workspace.
              </p>
            </details>
            <details>
              <summary>Can instructors create and manage assignments?</summary>
              <p>
                Yes. Instructors can create, edit, and delete assignments from the Instructor
                Dashboard, where new assignments appear for students.
              </p>
            </details>
            <details>
              <summary>Can students see whether they were flagged?</summary>
              <p>
                Yes. Students see their similarity percentage, matching n-grams, and a clear Flagged
                or Submitted status on their own work.
              </p>
            </details>
            <details>
              <summary>What file formats are supported for submission?</summary>
              <p>
                Students can type or paste text directly, or upload `.pdf`, `.docx`, or `.txt` files
                up to 10 MB.
              </p>
            </details>
          </div>
        </div>
      </section>

      <section className="pg-home-section">
        <div className="pg-home-container pg-cta-card">
          <div>
            <span className="pg-eyebrow">Ready to use PlagiGuard?</span>
            <h2>Keep submission and review in one calm workspace.</h2>
            <p>
              Start with a student account or sign in to your instructor workspace and keep the
              similarity process transparent from first draft to final feedback.
            </p>
          </div>
          <div className="pg-cta-actions">
            <Link className="btn btn-primary" to="/register">
              Create an account →
            </Link>
            <Link className="btn btn-secondary" to="/login">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section className="pg-home-section" id="pricing">
        <div className="pg-home-container">
          <div className="pg-home-section-head">
            <div>
              <span className="pg-eyebrow">Plans</span>
              <h2>Simple for this academic platform.</h2>
              <p>
                Built for academic integrity workflows with transparent comparison and zero external
                API fees.
              </p>
            </div>
          </div>

          <div className="pg-plan-card">
            <div>
              <span className="pg-eyebrow">Project edition</span>
              <h3>Complete Academic Workspace</h3>
              <p>
                Student accounts, instructor accounts, assignments, similarity reports, marking,
                settings and file extraction included in one platform.
              </p>
            </div>
            <div className="pg-plan-badge">Free</div>
            <ul>
              <li>✓ Student &amp; instructor roles</li>
              <li>✓ N-gram + Jaccard comparison</li>
              <li>✓ Assignment publishing</li>
              <li>✓ Similarity reports &amp; grading</li>
            </ul>
            <Link className="btn btn-primary" to={getStartedPath}>
              Get started
            </Link>
          </div>
        </div>
      </section>

      <section className="pg-home-section">
        <div className="pg-home-container pg-privacy-strip">
          <div>
            <span className="pg-eyebrow">Transparent by design</span>
            <h3>Know what the score means.</h3>
            <p>
              Similarity is a comparison signal. Instructors can inspect evidence and add context
              before assigning marks.
            </p>
          </div>
          <a className="pg-text-link" href="#how-it-works">
            Read the method →
          </a>
        </div>
      </section>
    </main>
  )
}
