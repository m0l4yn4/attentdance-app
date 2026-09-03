import { useState, useEffect } from 'react'

export default function FacebookLoginButton({ onSuccess, onError, loading: externalLoading }) {
  const [loading, setLoading] = useState(false)
  const [sdkReady, setSdkReady] = useState(false)

  const fbAppId = import.meta.env.VITE_FACEBOOK_APP_ID

  useEffect(() => {
    if (!fbAppId || fbAppId === 'YOUR_FACEBOOK_APP_ID') {
      setSdkReady(false)
      return
    }

    if (window.FB) {
      setSdkReady(true)
      return
    }

    window.fbAsyncInit = function () {
      window.FB.init({
        appId: fbAppId,
        cookie: true,
        xfbml: true,
        version: 'v19.0'
      })
      setSdkReady(true)
    }

    // Load SDK script
    const id = 'facebook-jssdk'
    if (!document.getElementById(id)) {
      const js = document.createElement('script')
      js.id = id
      js.src = 'https://connect.facebook.net/en_US/sdk.js'
      js.async = true
      js.defer = true
      document.body.appendChild(js)
    }
  }, [fbAppId])

  const handleClick = () => {
    if (externalLoading || loading) return

    setErrorState('')

    // Real SDK Flow
    if (sdkReady && window.FB) {
      setLoading(true)
      window.FB.login(
        (response) => {
          setLoading(false)
          if (response.authResponse?.accessToken) {
            onSuccess({ accessToken: response.authResponse.accessToken })
          } else {
            onError?.('Facebook sign in was cancelled or failed')
          }
        },
        { scope: 'public_profile,email' }
      )
      return
    }

    // Fallback Flow for dev/demo mode when FB App ID is not configured
    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      const devMockToken = `mock-fb-${Date.now()}`
      onSuccess({ accessToken: devMockToken })
    }, 400)
  }

  const [errorState, setErrorState] = useState('')

  const isLoading = loading || externalLoading

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isLoading}
      aria-label="Sign in with Facebook"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        width: 240,
        height: 40,
        padding: '0 16px',
        backgroundColor: '#1877F2',
        color: '#FFFFFF',
        border: 'none',
        borderRadius: 20,
        fontSize: 14,
        fontWeight: 600,
        fontFamily: 'Roboto, -apple-system, sans-serif',
        cursor: isLoading ? 'not-allowed' : 'pointer',
        opacity: isLoading ? 0.7 : 1,
        transition: 'background-color 0.2s ease, transform 0.1s ease, box-shadow 0.2s ease',
        boxShadow: '0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)',
        outline: 'none',
        userSelect: 'none'
      }}
      onMouseEnter={(e) => {
        if (!isLoading) e.currentTarget.style.backgroundColor = '#166FE5'
      }}
      onMouseLeave={(e) => {
        if (!isLoading) e.currentTarget.style.backgroundColor = '#1877F2'
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {isLoading ? 'Connecting...' : 'Sign in with Facebook'}
      </span>
    </button>
  )
}
