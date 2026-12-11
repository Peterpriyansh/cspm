import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'

import {
  createException,
  getExceptions,
  updateExceptionStatus,
  type BackendExceptionRequest,
} from '@/services/exceptionService'

import { getFindings } from '@/services/findingService'

import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import {
  ErrorState,
  LoadingState,
} from '@/components/ui/States'

import '@/components/ui/ui.css'

export default function ExceptionsPage() {
  const queryClient = useQueryClient()
  const { selectedAccountId, invalidateAccountData } = useScope()
  const toast = useToast()

  const [open, setOpen] = useState(false)
  const [findingId, setFindingId] = useState<number | null>(
    null
  )
  const [reason, setReason] = useState('')
  const [expires, setExpires] = useState('')

  const [submitting, setSubmitting] =
    useState(false)

  const [processingId, setProcessingId] =
    useState<number | null>(null)

  // --------------------------------------------------
  // Load findings
  // --------------------------------------------------

  const {
    data: findings = [],
    isLoading: findingsLoading,
    error: findingsError,
  } = useQuery({
    queryKey: ['findings', selectedAccountId],
    queryFn: () => getFindings(selectedAccountId),
  })

  // --------------------------------------------------
  // Load account-scoped exception requests
  // --------------------------------------------------

  const {
    data: exceptions = [],
    isLoading: exceptionsLoading,
    error: exceptionsError,
  } = useQuery<BackendExceptionRequest[]>({
    queryKey: ['exceptions', selectedAccountId],
    queryFn: () => getExceptions(selectedAccountId),
  })

  const isLoading =
    findingsLoading ||
    exceptionsLoading

  const error =
    findingsError ||
    exceptionsError

  // --------------------------------------------------
  // Submit exception request
  // --------------------------------------------------

  async function submit() {
    if (!findingId) {
      toast('Please select a finding.')
      return
    }

    if (reason.trim().length < 5) {
      toast(
        'Please provide a valid business justification.'
      )
      return
    }

    setSubmitting(true)

    try {
      await createException(
        findingId,
        {
          reason: reason.trim(),
          expiresAt: expires
            ? `${expires}T23:59:59`
            : null,
        }
      )

      toast(
        'Exception request submitted successfully.'
      )

      setOpen(false)
      setFindingId(null)
      setReason('')
      setExpires('')

      await queryClient.invalidateQueries({
        queryKey: ['exceptions'],
      })
      invalidateAccountData()
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : 'Failed to create exception request'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // --------------------------------------------------
  // Approve / reject exception
  // --------------------------------------------------

  async function decide(
    exceptionId: number,
    status: 'APPROVED' | 'REJECTED'
  ) {
    setProcessingId(exceptionId)

    try {
      await updateExceptionStatus(
        exceptionId,
        status
      )

      toast(
        `Exception ${status.toLowerCase()} successfully.`
      )

      await queryClient.invalidateQueries({
        queryKey: ['exceptions'],
      })
      invalidateAccountData()
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : `Failed to ${status.toLowerCase()} exception`
      )
    } finally {
      setProcessingId(null)
    }
  }

  if (isLoading) {
    return <LoadingState />
  }

  if (error) {
    return (
      <ErrorState
        message={
          error instanceof Error
            ? error.message
            : 'Failed to load exceptions'
        }
      />
    )
  }

  return (
    <>
      <div className="page-head">
        <h1>Exceptions</h1>

        <p>
          Review and manage security-risk
          exception requests.
        </p>
      </div>

      {/* REQUEST BUTTON */}

      <div className="toolbar">
        <button
          className="btn btn--primary"
          onClick={() => setOpen(true)}
        >
          Request exception
        </button>
      </div>

      {/* EXCEPTION TABLE */}

      <section className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Finding</th>
                <th>Reason</th>
                <th>Requester</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {exceptions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: 'center',
                      padding: 24,
                    }}
                  >
                    No exception requests found.
                  </td>
                </tr>
              ) : (
                exceptions.map((exception) => (
                  <tr key={exception.id}>
                    <td>
                      {exception.finding?.title ??
                        `Finding #${exception.finding?.id ?? 'Unknown'}`}

                      <div className="hint mono">
                        #
                        {exception.finding?.id ??
                          'N/A'}
                      </div>
                    </td>

                    <td>
                      {exception.reason}
                    </td>

                    <td>
                      {exception.requestedBy?.name ??
                        exception.requestedBy?.email ??
                        'Unknown'}
                    </td>

                    <td>
                      {exception.expiresAt
                        ? new Date(
                            exception.expiresAt
                          ).toLocaleDateString()
                        : 'No expiry'}
                    </td>

                    <td>
                      <span className="pill">
                        {exception.status}
                      </span>
                    </td>

                    <td>
                      {exception.status ===
                        'PENDING' && (
                        <div className="row">
                          <button
                            className="btn btn--primary"
                            disabled={
                              processingId ===
                              exception.id
                            }
                            onClick={() =>
                              decide(
                                exception.id,
                                'APPROVED'
                              )
                            }
                          >
                            Approve
                          </button>

                          <button
                            className="btn"
                            disabled={
                              processingId ===
                              exception.id
                            }
                            onClick={() =>
                              decide(
                                exception.id,
                                'REJECTED'
                              )
                            }
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* CREATE EXCEPTION MODAL */}

      <Modal
        open={open}
        title="Request exception"
        onClose={() => {
          if (!submitting) {
            setOpen(false)
          }
        }}
        footer={
          <>
            <button
              className="btn"
              disabled={submitting}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>

            <button
              className="btn btn--primary"
              disabled={
                submitting ||
                !findingId ||
                reason.trim().length < 5
              }
              onClick={submit}
            >
              {submitting
                ? 'Submitting...'
                : 'Submit request'}
            </button>
          </>
        }
      >
        <label className="field">
          Finding

          <select
            value={
              findingId === null
                ? ''
                : findingId
            }
            onChange={(event) => {
              const value =
                event.target.value

              setFindingId(
                value
                  ? Number(value)
                  : null
              )
            }}
          >
            <option value="">
              Select finding
            </option>

            {findings
              .filter((f) => f.status !== 'RESOLVED')
              .map((finding) => (
                <option
                  key={finding.id}
                  value={finding.id}
                >
                  {finding.id} · {finding.title} ({finding.severity})
                </option>
              ))}
          </select>
        </label>

        <label className="field">
          Business justification

          <textarea
            rows={4}
            value={reason}
            placeholder="Explain why this security finding requires an exception..."
            onChange={(event) =>
              setReason(event.target.value)
            }
          />
        </label>

        <label className="field">
          Expiration

          <input
            type="date"
            value={expires}
            min={
              new Date()
                .toISOString()
                .split('T')[0]
            }
            onChange={(event) =>
              setExpires(event.target.value)
            }
          />
        </label>
      </Modal>
    </>
  )
}