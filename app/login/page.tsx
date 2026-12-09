'use client'

import React, { useState, FormEvent } from 'react'
import { Eye, EyeOff, Github, Chrome, Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const FormInput = ({
  id,
  type,
  placeholder,
  value,
  onChange,
  icon: Icon,
}: {
  id: string
  type: string
  placeholder: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  icon: React.ElementType
}) => (
  <div className="relative flex items-center">
    <Icon className="absolute left-3 w-4 h-4 text-muted-foreground" />
    <Input
      id={id}
      name={id}
      type={type}
      required
      className="pl-10 h-10"
      placeholder={placeholder}
      value={value}
      onChange={onChange}
    />
  </div>
)

// Where to go after signing in: the callbackUrl NextAuth put in the query
// string, but only if it points back at this site, so a crafted link cannot
// bounce users to another domain.
function postLoginPath(): string {
  const raw = new URLSearchParams(window.location.search).get('callbackUrl')
  if (!raw) return '/dashboard'
  try {
    const url = new URL(raw, window.location.origin)
    if (url.origin !== window.location.origin) return '/dashboard'
    const path = url.pathname + url.search + url.hash
    return path === '/' || path.startsWith('/login') ? '/dashboard' : path
  } catch {
    return '/dashboard'
  }
}

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isSocialLoading, setIsSocialLoading] = useState<'github' | 'google' | null>(null)
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login')
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }))
  }

  const handleSocialLogin = async (provider: 'github' | 'google') => {
    setIsSocialLoading(provider)
    try {
      await signIn(provider, { callbackUrl: '/dashboard' })
    } catch {
      toast.error(`Failed to sign in with ${provider}`)
      setIsSocialLoading(null)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsLoading(true)

    try {
      if (activeTab === 'signup') {
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        })
        if (!response.ok) {
          // Show the server's reason ("Password must be at least 8
          // characters", "Email already in use") instead of a generic message.
          const body = await response.json().catch(() => null)
          throw new Error(body?.error || 'Signup failed')
        }
      }

      // Sign in right away after signup too, instead of asking for the
      // password a second time.
      const result = await signIn('credentials', {
        redirect: false,
        email: formData.email,
        password: formData.password,
      })
      if (result?.error) {
        throw new Error(result.error)
      }
      toast.success(activeTab === 'signup' ? 'Account created. Welcome!' : 'Logged in')
      router.replace(postLoginPath())
      router.refresh()
      return
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : `Failed to ${activeTab}`
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex justify-center px-4 py-4 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="w-full max-w-md"
      >
        <div
          className="h-32 w-full border-4 border-b-0 border-black bg-cover"
          // The figure sits low in the scene, so crop toward it rather than the sky.
          style={{ backgroundImage: "url(/textures/sunset-bg.gif)", backgroundPosition: "45% 82%", imageRendering: "pixelated" }}
          aria-hidden="true"
        />
        <Card className="shadow-lg rounded-none border-4 border-black">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl">
              {activeTab === 'login' ? 'Welcome back' : 'Create an account'}
            </CardTitle>
            <CardDescription>
              {activeTab === 'login'
                ? 'Sign in to keep your review streak going'
                : 'Start tracking your coding journey'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                aria-pressed={activeTab === 'login'}
                className={cn(
                  'rounded-md py-1.5 text-sm font-medium transition-colors',
                  activeTab === 'login'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('signup')}
                aria-pressed={activeTab === 'signup'}
                className={cn(
                  'rounded-md py-1.5 text-sm font-medium transition-colors',
                  activeTab === 'signup'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Sign Up
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialLogin('github')}
                disabled={!!isSocialLoading}
                aria-label="Sign in with GitHub"
                aria-busy={isSocialLoading === 'github'}
              >
                {isSocialLoading === 'github' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Github aria-hidden="true" />
                )}
                GitHub
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialLogin('google')}
                disabled={!!isSocialLoading}
                aria-label="Sign in with Google"
                aria-busy={isSocialLoading === 'google'}
              >
                {isSocialLoading === 'google' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Chrome aria-hidden="true" />
                )}
                Google
              </Button>
            </div>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-border" />
              <span className="mx-3 text-xs uppercase tracking-wide text-muted-foreground">
                or
              </span>
              <div className="flex-grow border-t border-border" />
            </div>

            <form className="space-y-3" onSubmit={handleSubmit}>
              {activeTab === 'signup' && (
                <FormInput
                  id="name"
                  type="text"
                  placeholder="Full Name"
                  value={formData.name}
                  onChange={handleInputChange}
                  icon={User}
                />
              )}

              <FormInput
                id="email"
                type="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={handleInputChange}
                icon={Mail}
              />

              <div className="relative flex items-center">
                <Lock className="absolute left-3 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="pl-10 pr-10 h-10"
                  placeholder="Password"
                  value={formData.password}
                  onChange={handleInputChange}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {activeTab === 'login' && (
                <div className="flex justify-end">
                  <Link href="/forgot-password" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
                    Forgot password?
                  </Link>
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading || !!isSocialLoading}
                className="w-full"
                aria-label={activeTab === 'login' ? 'Log in' : 'Create account'}
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    {activeTab === 'login' ? 'Login' : 'Create Account'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
