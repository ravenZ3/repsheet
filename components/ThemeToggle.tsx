'use client'

import { useEffect, useSyncExternalStore } from 'react'

// The <html> "dark" class is the source of truth for the theme. React reads it
// through useSyncExternalStore instead of mirroring it into state, so the icon
// can never drift from what the page actually shows.
const THEME_EVENT = 'themechange'

function subscribe(onChange: () => void) {
	window.addEventListener(THEME_EVENT, onChange)
	return () => window.removeEventListener(THEME_EVENT, onChange)
}

const getSnapshot = () => document.documentElement.classList.contains('dark')
const getServerSnapshot = () => false

function setTheme(dark: boolean) {
	document.documentElement.classList.toggle('dark', dark)
	window.dispatchEvent(new Event(THEME_EVENT))
}

export default function ThemeToggle() {
	const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

	useEffect(() => {
		if (localStorage.getItem('theme') === 'dark') setTheme(true)
	}, [])

	const toggle = () => {
		const next = !isDark
		localStorage.setItem('theme', next ? 'dark' : 'light')
		setTheme(next)
	}

	return (
		<button
			onClick={toggle}
			className="fixed top-40 right-4 p-2 rounded-md bg-gray-200 dark:bg-gray-700"
		>
			{isDark ? '🌞' : '🌙'}
		</button>
	)
}
