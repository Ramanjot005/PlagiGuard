import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
import SimilarityPairTable from '../components/SimilarityPairTable.jsx'
import ThresholdSlider from '../components/ThresholdSlider.jsx'
import {
  fetchAssignmentSubmissions,
  fetchSimilarityReport,
  getApiErrorMessage,
} from '../services/api.js'
import { filterPairsByThreshold, getFeedbackStatusLabel } from '../utils/workflow.js'

const PAGE_SIZE = 100

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function pairKey(pair) {
  const first = pair.submission1?._id || pair.submission1
  const second = pair.submission2?._id || pair.submission2
  return `${first || ''}:${second || ''}`
}

export default function SimilarityReport() {
  const { id } = useParams()
  const [assignment, setAssignment] = useState(null)
  const [report, setReport] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [pairs, setPairs] = useState([])
  const [threshold, setThreshold] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadedId, setLoadedId] = useState(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const [errorState, setErrorState] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const error = errorState?.id === id ? errorState.message : ''

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchSimilarityReport(
        id,
        { allPage: 1, allLimit: PAGE_SIZE, refresh: refreshKey ? 'true' : undefined },
        { signal: controller.signal },
      ),
      fetchAssignmentSubmissions(id, { signal: controller.signal }),
    ])
      .then(([reportResponse, submissionList]) => {
        setAssignment(reportResponse.assignment)
        setReport(reportResponse.report)
        setPairs(reportResponse.report?.allPairs || [])
        setHasMore(Boolean(reportResponse.report?.pagination?.allPairs?.hasMore))
        setSubmissions(submissionList)
        setLoadedId(id)
        setThreshold(0)
        setPage(1)
        setErrorState(null)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setErrorState({ id, message: getApiErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id, refreshKey, reloadKey])

  const filteredPairs = useMemo(
    () => filterPairsByThreshold(pairs, threshold),
    [pairs, threshold],
  )

  async function loadMore() {
    const nextPage = page + 1
    setLoadingMore(true)
    setErrorState(null)

    try {
      const response = await fetchSimilarityReport(id, {
        allPage: nextPage,
        allLimit: PAGE_SIZE,
      })
      const nextPairs = response.report?.allPairs || []
      setPairs((current) => {
        const existing = new Set(current.map(pairKey))
        return [...current, ...nextPairs.filter((pair) => !existing.has(pairKey(pair)))]
      })
      setReport(response.report)
      setPage(nextPage)
      setHasMore(Boolean(response.report?.pagination?.allPairs?.hasMore))
    } catch (requestError) {
      setErrorState({ id, message: getApiErrorMessage(requestError) })
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading || (loadedId !== id && !error)) {
    return (
      <main className="pg-page">
        <Loading label="Loading similarity report..." />
      </main>
    )
  }

  if (error && loadedId !== id) {
    return (
      <main className="pg-page">
        <ErrorMessage
          error={error}
          onRetry={() => {
            setErrorState(null)
            setLoading(true)
            setReloadKey((key) => key + 1)
          }}
        />
        <Link className="btn btn-outline-primary mt-3" to="/instructor">
          Back to dashboard
        </Link>
      </main>
    )
  }

  const totalPairs = report?.totalPairs ?? 0
  const totalSubmissions = report?.totalSubmissions ?? 0
  const flaggedPairsCount = report?.flaggedPairsCount ?? 0
  const maxMarks = assignment?.maxMarks ?? 100

  return (
    <main className="pg-page">
      <Link className="pg-back-link" to="/instructor">
        ← Back to instructor dashboard
      </Link>

      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">{assignment.course}</p>
          <h1>Similarity report</h1>
          <p>{assignment.title}</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link
            className="btn btn-outline-secondary btn-sm"
            state={{ fromReport: `/report/${id}` }}
            to="/settings"
          >
            <PgIcon name="settings" size={15} />
            Similarity settings
          </Link>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setErrorState(null)
              setLoading(true)
              setRefreshKey((key) => key + 1)
            }}
            type="button"
          >
            Refresh report
          </button>
        </div>
      </div>

      {error && <ErrorMessage error={error} />}

      <div className="pg-report-command-bar">
        <div>
          <span className="pg-eyebrow">Instructor report center</span>
          <div>
            <strong>
              {flaggedPairsCount} flagged {flaggedPairsCount === 1 ? 'pair' : 'pairs'} detected
            </strong>
            <span className="ms-2 small">
              Threshold {report?.similarityThreshold ?? '—'}% · {report?.ngramSize ?? '—'}-gram Jaccard
            </span>
          </div>
        </div>
        <div className="pg-report-command-meta">
          <span className="pg-mini-method">{totalSubmissions} submissions</span>
          <span className="pg-mini-method">{totalPairs} pairs</span>
        </div>
      </div>

      <section className="pg-stat-grid" aria-label="Similarity report summary">
        <div className="pg-stat-card pg-stat-card--blue">
          <div className="pg-stat-icon">
            <PgIcon name="upload" size={18} />
          </div>
          <span>Submissions</span>
          <strong>{totalSubmissions}</strong>
          <div className="pg-stat-foot">In this assignment</div>
        </div>
        <div className="pg-stat-card pg-stat-card--purple">
          <div className="pg-stat-icon">
            <PgIcon name="reports" size={18} />
          </div>
          <span>Compared pairs</span>
          <strong>{totalPairs}</strong>
          <div className="pg-stat-foot">Cross-student comparisons</div>
        </div>
        <div className="pg-stat-card pg-stat-card--red">
          <div className="pg-stat-icon">
            <PgIcon name="shield" size={18} />
          </div>
          <span>Flagged pairs</span>
          <strong>{flaggedPairsCount}</strong>
          <div className="pg-stat-foot">At or above threshold</div>
        </div>
        <div className="pg-stat-card pg-stat-card--green">
          <div className="pg-stat-icon">
            <PgIcon name="results" size={18} />
          </div>
          <span>Highest similarity</span>
          <strong>{report?.highestSimilarity ?? 0}%</strong>
          <div className="pg-stat-foot">Peak pair match</div>
        </div>
      </section>

      <section className="pg-section">
        <div className="pg-report-meta">
          <span>
            Generated: <strong>{formatDate(report?.generatedAt)}</strong>
          </span>
          <span>
            Saved backend threshold: <strong>{report?.similarityThreshold ?? '—'}%</strong> (
            <Link state={{ fromReport: `/report/${id}` }} to="/settings">
              change
            </Link>
            )
          </span>
          <span>
            N-gram size: <strong>{report?.ngramSize ?? '—'}</strong>
          </span>
          <span>
            Assignment minimum words: <strong>{assignment.minWords ?? 'System default'}</strong>
          </span>
        </div>
      </section>

      <section className="pg-section pg-section-card">
        <div className="pg-section-heading">
          <div>
            <span className="pg-eyebrow">Pairwise analysis</span>
            <h2>Submission pairs</h2>
            <p>Click any submission ID to inspect text, matching n-grams, and assign grades.</p>
          </div>
        </div>
        <ThresholdSlider onChange={setThreshold} pairCount={filteredPairs.length} value={threshold} />
        <SimilarityPairTable
          emptyMessage={
            pairs.length
              ? 'No loaded pairs meet this minimum similarity.'
              : 'No submission pairs are available for this assignment yet.'
          }
          pairs={filteredPairs}
        />
        {hasMore && (
          <div className="text-center mt-3">
            <button
              className="btn btn-outline-primary"
              disabled={loadingMore}
              onClick={loadMore}
              type="button"
            >
              {loadingMore ? 'Loading pairs...' : 'Load more pairs'}
            </button>
          </div>
        )}
      </section>

      <section className="pg-section pg-section-card">
        <div className="pg-section-heading">
          <div>
            <span className="pg-eyebrow">Student work</span>
            <h2>Submissions &amp; grading ({submissions.length})</h2>
            <p>Review individual student submissions and record marks and feedback.</p>
          </div>
        </div>

        {submissions.length === 0 ? (
          <div className="pg-empty-state">
            No students have submitted work for this assignment yet.
          </div>
        ) : (
          <div className="table-responsive pg-table-wrap">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">File</th>
                  <th scope="col">Words</th>
                  <th scope="col">Max similarity</th>
                  <th scope="col">Status</th>
                  <th scope="col">Feedback</th>
                  <th scope="col">Marks / Grade</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((sub) => {
                  const sim = Number(sub.maxSimilarity ?? 0)
                  const toneClass = sub.flagged ? 'is-danger' : sim >= 15 ? 'is-watch' : ''
                  const feedbackStatus = getFeedbackStatusLabel(sub)
                  const hasFeedback = feedbackStatus === 'Feedback Provided'
                  const gradeText = sub.feedbackDetails?.grade || sub.grade || ''

                  return (
                    <tr key={sub._id}>
                      <td>
                        <strong>{sub.student?.name || 'Unknown student'}</strong>
                        {sub.student?.email && (
                          <div className="small text-muted">{sub.student.email}</div>
                        )}
                      </td>
                      <td>{sub.filename || 'submission.txt'}</td>
                      <td>{sub.wordCount ?? 0}</td>
                      <td>
                        <strong>{sim.toFixed(1)}%</strong>
                        <div className="pg-score-meter">
                          <span className={toneClass} style={{ width: `${Math.min(100, sim)}%` }} />
                        </div>
                      </td>
                      <td>
                        <span
                          className={`pg-badge ${
                            sub.flagged ? 'pg-badge--danger' : 'pg-badge--success'
                          }`}
                        >
                          {sub.status || (sub.flagged ? 'flagged' : 'submitted')}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`pg-badge ${
                            hasFeedback ? 'pg-badge--success' : 'pg-badge--warning'
                          }`}
                        >
                          {feedbackStatus}
                        </span>
                      </td>
                      <td>
                        {sub.marks !== null && sub.marks !== undefined
                          ? `${sub.marks} / ${maxMarks}`
                          : 'Ungraded'}
                        {gradeText ? ` (${gradeText})` : ''}
                      </td>
                      <td>
                        <Link
                          className="btn btn-sm btn-primary"
                          to={`/submissions/${sub._id}`}
                        >
                          {hasFeedback ? 'Edit feedback' : 'Give feedback'}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
