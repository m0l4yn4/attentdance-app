import React, { useState } from 'react'
import { LuCamera } from 'react-icons/lu'
import LoadingSpinner from '../LoadingSpinner'
import { ModalShell } from './HomeModals'
import api from '../../api/client'

function formatTime(isoString) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

export default function ScannerInvitationModal({
  invitation,
  onActionComplete,
  onError
}) {
  const [actionLoading, setActionLoading] = useState(null) // 'accept' | 'reject' | null
  const [errMessage, setErrMessage] = useState('')

  if (!invitation || invitation.logicalStatus !== 'PENDING') {
    return null
  }

  const roomName = invitation.room?.name || 'Room'
  const startTimeStr = formatTime(invitation.startTime)
  const endTimeStr = formatTime(invitation.endTime)
  const timeStr = startTimeStr && endTimeStr ? `${startTimeStr} - ${endTimeStr}` : ''

  const handleAccept = async () => {
    if (actionLoading) return
    setActionLoading('accept')
    setErrMessage('')
    try {
      await api.post(`/scanner-sessions/${invitation.id}/accept`)
      await onActionComplete?.('accept')
    } catch (err) {
      const status = err.response?.status
      const msg = err.response?.data?.error || 'Failed to accept invitation'
      
      // Stale / expired / forbidden invitation handling
      if ([401, 403, 409, 410].includes(status)) {
        await onActionComplete?.('stale', status, msg)
      } else {
        setErrMessage(msg)
        onError?.(msg)
      }
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (actionLoading) return
    setActionLoading('reject')
    setErrMessage('')
    try {
      await api.post(`/scanner-sessions/${invitation.id}/reject`)
      await onActionComplete?.('reject')
    } catch (err) {
      const status = err.response?.status
      const msg = err.response?.data?.error || 'Failed to reject invitation'
      
      // Stale / expired / forbidden invitation handling
      if ([401, 403, 409, 410].includes(status)) {
        await onActionComplete?.('stale', status, msg)
      } else {
        setErrMessage(msg)
        onError?.(msg)
      }
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <ModalShell
      isOpen={true}
      onClose={() => {}}
      labelledBy="scanner-invitation-title"
      describedBy="scanner-invitation-description"
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--surface-1)',
          border: '1px solid var(--primary-a22)',
          borderRadius: 20,
          padding: 28,
          position: 'relative',
          animation: 'popIn .3s cubic-bezier(0.16, 1, 0.3, 1)',
          textAlign: 'center',
          boxShadow: 'var(--shadow-panel)'
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            background: 'linear-gradient(90deg, transparent, var(--primary), var(--accent-cyan), transparent)',
            borderRadius: '20px 20px 0 0'
          }}
        />

        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            background: 'var(--primary-a10)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            color: 'var(--primary)'
          }}
        >
          <LuCamera size={32} />
        </div>

        <h2
          id="scanner-invitation-title"
          style={{ fontSize: 18, fontWeight: 800, marginBottom: 6, color: 'var(--text-main)' }}
        >
          📷 QR Scanner Invitation
        </h2>

        <p
          id="scanner-invitation-description"
          style={{ fontSize: 13, color: 'var(--secondary-text)', marginBottom: 20, lineHeight: 1.5 }}
        >
          Admin granted you temporary Scanner access.
        </p>

        <div
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-soft)',
            borderRadius: 14,
            padding: '14px 16px',
            marginBottom: 20,
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--secondary-text)' }}>
            <strong>Room:</strong> <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>{roomName}</span>
          </div>
          {timeStr && (
            <div style={{ fontSize: 13, color: 'var(--secondary-text)' }}>
              <strong>Time:</strong> <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>{timeStr}</span>
            </div>
          )}
        </div>

        {errMessage && (
          <div
            style={{
              marginBottom: 16,
              fontSize: 12,
              color: 'var(--accent-rose)',
              padding: '8px 12px',
              borderRadius: 8,
              background: 'var(--rose-a8)',
              border: '1px solid var(--rose-a20)'
            }}
          >
            {errMessage}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            type="button"
            onClick={handleReject}
            disabled={!!actionLoading}
            style={{
              flex: 1,
              padding: '11px 0',
              borderRadius: 12,
              fontSize: 14,
              fontWeight: 700,
              background: 'var(--surface-2)',
              color: 'var(--secondary-text)',
              border: '1px solid var(--border-soft)',
              cursor: actionLoading ? 'not-allowed' : 'pointer',
              opacity: actionLoading ? 0.6 : 1,
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              transition: 'all .2s'
            }}
          >
            {actionLoading === 'reject' ? (
              <>
                <LoadingSpinner size={14} color="currentColor" /> Rejecting...
              </>
            ) : (
              'Reject'
            )}
          </button>

          <button
            type="button"
            onClick={handleAccept}
            disabled={!!actionLoading}
            style={{
              flex: 1,
              padding: '11px 0',
              borderRadius: 12,
              fontSize: 14,
              fontWeight: 700,
              background: 'var(--primary)',
              color: 'var(--text-on-primary)',
              border: 'none',
              cursor: actionLoading ? 'not-allowed' : 'pointer',
              opacity: actionLoading ? 0.6 : 1,
              fontFamily: 'inherit',
              boxShadow: 'var(--shadow-action)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              transition: 'all .2s'
            }}
          >
            {actionLoading === 'accept' ? (
              <>
                <LoadingSpinner size={14} color="currentColor" /> Accepting...
              </>
            ) : (
              'Accept'
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}
