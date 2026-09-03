import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Sparkles, ShieldCheck, UserCheck, RefreshCw, X, Clock, AlertCircle } from 'lucide-react'

import LoadingSpinner from './LoadingSpinner'

export default function DemoModeDialog({ onClose }) {
  const { user, loginDemo, resetDemo } = useAuth()
  const navigate = useNavigate()

  const [loadingRole, setLoadingRole] = useState(null)
  const [resetting, setResetting] = useState(false)
  const [notice, setNotice] = useState(null)
  const canResetDemo = user?.role === 'admin' && user?.roomCode === 'DEMO01'
  const [error, setError] = useState('')

  const handleSelectRole = async (role) => {
    setError('')
    setNotice(null)
    setLoadingRole(role)

    try {
      const result = await loginDemo(role)

      if (result?.code === 'MEMBER_PENDING' || result?.accountStatus === 'pending') {
        setNotice({
          type: 'pending',
          title: 'Demo User is Pending Approval',
          message: 'Demo User (DEMO-USER) starts in Pending state to test the approval flow. Switch to Demo Admin to approve this user, or reset the demo environment.'
        })
        return
      }

      if (result?.code === 'MEMBER_REJECTED' || result?.accountStatus === 'rejected') {
        setNotice({
          type: 'rejected',
          title: 'Demo User Access Rejected',
          message: result?.reason || 'Demo User has been rejected by Admin. Click "Reset Demo Environment" to restore initial state.'
        })
        return
      }

      if (result?.role) {
        onClose()
        navigate(result.role === 'admin' ? '/dashboard' : '/scan')
      } else {
        setError(result?.error || 'Failed to authenticate Demo user')
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to process Demo login request')
    } finally {
      setLoadingRole(null)
    }
  }

  const handleResetDemo = async () => {
    if (!window.confirm('Reset Demo Environment?\nThis will set Demo User to Pending status and clean up Demo attendance records.')) {
      return
    }

    setResetting(true)
    setError('')
    setNotice(null)
    try {
      const res = await resetDemo()
      if (res?.ok) {
        setNotice({
          type: 'info',
          title: 'Demo Environment Reset',
          message: 'Demo Admin is Approved, Demo User is Pending. You can now test the complete registration and approval flow again.'
        })
      } else {
        setError(res?.error || 'Failed to reset Demo environment')
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error resetting Demo environment')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="surface-panel animate-scale-in relative w-full max-w-[480px] overflow-hidden rounded-[20px] bg-[var(--surface-1)] p-6 shadow-2xl border border-indigo-500/30 dark:border-indigo-400/30"
      >
        {/* Header Banner */}
        <div className="-mx-6 -mt-6 mb-6 bg-gradient-to-r from-amber-500/15 via-indigo-500/15 to-purple-500/15 p-6 pb-5 border-b border-indigo-500/20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">
                <Sparkles size={22} />
              </span>
              <div>
                <span className="inline-block rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase text-amber-700 dark:text-amber-300">
                  Development Mode
                </span>
                <h2 id="demo-dialog-title" className="mt-1 text-[20px] font-bold text-[var(--text-main)]">
                  Try Demo Mode
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-500/10 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={20} />
            </button>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            Simulates Google login without requiring Google OAuth Client ID credentials. Enters the real application backend authorization and session flow.
          </p>
        </div>

        {/* Role Select Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => handleSelectRole('admin')}
            disabled={loadingRole !== null || resetting}
            className="flex w-full items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-left transition-all hover:bg-amber-500/15 hover:border-amber-500/50 focus:outline-none focus:ring-2 focus:ring-amber-500/50 disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white font-bold shadow-md shadow-amber-500/20">
                <ShieldCheck size={22} />
              </span>
              <div>
                <span className="text-[15px] font-bold text-[var(--text-main)]">Demo Admin</span>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Role: ADMIN • Room: DEMO01 • demo.admin@example.com
                </p>
              </div>
            </div>
            {loadingRole === 'admin' && <LoadingSpinner size={20} color="var(--primary)" />}
          </button>

          <button
            type="button"
            onClick={() => handleSelectRole('member')}
            disabled={loadingRole !== null || resetting}
            className="flex w-full items-center justify-between gap-4 rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 text-left transition-all hover:bg-teal-500/15 hover:border-teal-500/50 focus:outline-none focus:ring-2 focus:ring-teal-500/50 disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-500 text-white font-bold shadow-md shadow-teal-500/20">
                <UserCheck size={22} />
              </span>
              <div>
                <span className="text-[15px] font-bold text-[var(--text-main)]">Demo User</span>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Role: MEMBER • Room: DEMO01 • demo.user@example.com
                </p>
              </div>
            </div>
            {loadingRole === 'member' && <LoadingSpinner size={20} color="var(--primary)" />}
          </button>
        </div>

        {/* Notices */}
        {notice && (
          <div
            className={`mt-4 flex items-start gap-3 rounded-xl p-3.5 text-[13px] leading-snug border ${
              notice.type === 'rejected'
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                : notice.type === 'pending'
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30'
            }`}
          >
            {notice.type === 'pending' ? (
              <Clock size={18} className="mt-0.5 shrink-0" />
            ) : notice.type === 'rejected' ? (
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
            ) : (

              <Sparkles size={18} className="mt-0.5 shrink-0" />
            )}
            <div>
              <strong className="block font-bold">{notice.title}</strong>
              {notice.message}
            </div>
          </div>
        )}

        {/* Error alert */}
        {error && (
          <div className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-[13px] text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-between border-t border-slate-200/60 dark:border-slate-700/60 pt-4">
          {canResetDemo ? (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={loadingRole !== null || resetting}
              className="flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={resetting ? 'animate-spin' : ''} />
              {resetting ? 'Resetting...' : 'Reset Demo Environment'}
            </button>
          ) : <span />}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
        </div>
      </section>
    </div>
  )
}
