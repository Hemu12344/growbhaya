import {bindBrief} from '../../v2/paths.mjs'
import {clearPreview,keepPreview} from '../../simple/shopHandoff.mjs'
import { AuthContext } from './authState'
import { scheduleEffect } from '../../scheduleEffect.js'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import api from '../services/api'
import { usableToken, sameSession } from '../../sessionPolicy.mjs'



export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [workspace, setWorkspace] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionUnavailable, setSessionUnavailable] = useState(false)
  const requestGeneration = useRef(0)

  const logout = useCallback(() => {
    requestGeneration.current += 1
    setSessionUnavailable(false)
    setLoading(false)
    clearPreview(sessionStorage)
    localStorage.removeItem('rankai_token')
    localStorage.removeItem('rankai_onboarding_pending')

    setUser(null)
    setWorkspace(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('rankai_token')

    if (!usableToken(token)) {
      logout()
      setLoading(false)
      return null
    }

    const generation = ++requestGeneration.current
    const current = () => requestGeneration.current === generation && sameSession(token, localStorage.getItem('rankai_token'))
    try {
      const response = await api.get('/auth/me', {
        params: { _t: Date.now() },
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      })

      const payload = response.data?.data ?? response.data

      const currentUser = payload?.user ?? null
      const currentWorkspace = payload?.workspace ?? null

      if (!current()) return null
      setSessionUnavailable(false)
      setUser(currentUser)
      setWorkspace(currentWorkspace)

      return currentUser
    } catch (error) {
      if (!current()) return null
      const status = error.response?.status
      if (status === 401 || status === 403) logout()
      else {
        // A network outage or rate limit is not evidence that the token expired.
        // Hide authenticated data until the session is verified again.
        setUser(null)
        setWorkspace(null)
        setSessionUnavailable(true)
      }
      return null
    } finally {
      if (current()) setLoading(false)
    }
  }, [logout])

  useEffect(() => scheduleEffect(() => {
    refreshUser()

    const expired = () => {
      logout()
      setLoading(false)
    }

    window.addEventListener(
      'rankai:session-expired',
      expired
    )

    return () => {
      window.removeEventListener(
        'rankai:session-expired',
        expired
      )
    }
  }), [refreshUser, logout])

  const login = async (credentials,{byCode=false,signal}={}) => {
    const previous=localStorage.getItem('rankai_token')
    const response = await api.post(
      byCode?'/auth/login/code/verify':'/auth/login',
      credentials,{signal}
    )
    if(signal?.aborted||localStorage.getItem('rankai_token')!==previous)throw Error('Session changed')

    const payload = response.data?.data ?? response.data

    if(payload?.mfaRequired&&payload.challenge)return payload

    if (!payload?.token) {
      throw new Error(
        'Login response did not contain a token.'
      )
    }

    localStorage.setItem('rankai_token', payload.token)

    const currentUser = await refreshUser()

    if (!currentUser) {
      throw new Error(
        'Unable to establish login session.'
      )
    }

    return payload
  }

  const register = async (details,preview) => {
    const response = await api.post(
      '/auth/register',
      details
    )

    const payload = response.data?.data ?? response.data

    if (!payload?.token) {
      throw new Error(
        'Registration response did not contain a token.'
      )
    }

    localStorage.setItem('rankai_token', payload.token)

    if(details.signup?.intent)bindBrief(sessionStorage,payload,details.signup.intent)
      if(preview)keepPreview(sessionStorage,payload,preview)
    localStorage.setItem(
      'rankai_onboarding_pending',
      'true'
    )

    const currentUser = await refreshUser()

    if (!currentUser) {
      throw new Error(
        'Unable to establish registration session.'
      )
    }

    return payload
  }

  const verifyMobile = async (purpose,details,signal) => {
    if (usableToken(localStorage.getItem('rankai_token'))) throw Error('Session changed')
    const response = await api.post('/auth/mobile/'+purpose+'/verify', details,{signal})
    const payload=response.data?.data
    if(payload?.mfaRequired)return payload
    if(!payload?.token || usableToken(localStorage.getItem('rankai_token')))throw Error('Session changed')
    localStorage.setItem('rankai_token',payload.token)
    if(payload.created)localStorage.setItem('rankai_onboarding_pending','true')
    else localStorage.removeItem('rankai_onboarding_pending')
    if(!await refreshUser())throw Error('Session unavailable')
    return payload
  }

  const value = {
    user,
    workspace,
    loading,
    sessionUnavailable,
    isAuthenticated: Boolean(user),
    login,
    register,
    verifyMobile,
    logout,
    refreshUser,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}


