/* ==========================================================================
   PipirkaTalk — Page Transition
   Плавный переход между внутренними HTML-страницами:
   клик → контент уходит в размытие → поднимается фиолетовая штора →
   на новой странице штора открывается вверх, а контент возвращается из
   размытия. Не перехватывает якоря, скачивания, внешние ссылки и новые
   вкладки. При prefers-reduced-motion переходы отключены.
   ========================================================================== */
;(() => {
	'use strict'

	const STORAGE_KEY = 'pt_page_transition'
	const PRELOADER_FLAG_KEY = 'pt_internal_nav'
	const LEAVE_DELAY_MS = 600
	const ENTER_CLEANUP_MS = 900

	const root = document.documentElement
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

	const PAGE_NAMES = {
		'': 'Главная',
		'index.html': 'Главная',
		'about.html': 'О проекте',
		'features.html': 'Возможности',
		'contacts.html': 'Контакты',
		'download.html': 'Скачать',
	}

	let overlay = null
	let label = null
	let busy = false
	let leaveTimer = 0
	let resetTimer = 0
	let enterTimer = 0

	const buildOverlay = () => {
		if (overlay) return overlay

		overlay = document.createElement('div')
		overlay.className = 'pt-transition'
		overlay.setAttribute('aria-hidden', 'true')
		overlay.innerHTML = `
			<div class="pt-transition__curtain">
				<div class="pt-transition__content">
					<span class="pt-transition__mark" aria-hidden="true">
						<svg class="pt-transition__ring" viewBox="0 0 72 72" fill="none">
							<circle cx="36" cy="36" r="30" stroke="currentColor" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="5 9" stroke-linecap="round" />
						</svg>
						<svg class="pt-transition__badge" viewBox="0 0 64 64" fill="none">
							<defs>
								<linearGradient id="ptTransitionGrad" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
									<stop stop-color="#e9e4ff" />
									<stop offset=".55" stop-color="#a78bfa" />
									<stop offset="1" stop-color="#e879f9" />
								</linearGradient>
							</defs>
							<rect x="11" y="11" width="42" height="42" rx="16" stroke="url(#ptTransitionGrad)" stroke-width="2.4" />
							<path d="M32 23v18M23 32h18" stroke="#f4f2fb" stroke-width="2.6" stroke-linecap="round" />
						</svg>
					</span>
					<span class="pt-transition__word">Pipirka<span class="pt-transition__accent">Talk</span></span>
					<span class="pt-transition__label" data-pt-transition-label>Главная</span>
					<span class="pt-transition__beam" aria-hidden="true"><span></span></span>
				</div>
			</div>
		`
		document.body.appendChild(overlay)
		label = overlay.querySelector('[data-pt-transition-label]')
		return overlay
	}

	const pageNameOf = url => {
		const parts = url.pathname.split('/').filter(Boolean)
		const file = (parts[parts.length - 1] || '').toLowerCase()
		return PAGE_NAMES[file] || 'PipirkaTalk'
	}

	const resetState = () => {
		busy = false
		window.clearTimeout(leaveTimer)
		window.clearTimeout(resetTimer)
		window.clearTimeout(enterTimer)
		root.classList.remove('pt-page-pending', 'pt-page-leaving', 'pt-page-entering')
		if (overlay) {
			overlay.classList.remove('is-active', 'is-covering', 'is-revealing', 'is-instant')
		}
	}

	const playEnter = () => {
		const el = buildOverlay()
		el.classList.add('is-active', 'is-covering', 'is-instant')
		void el.offsetWidth
		el.classList.remove('is-instant')

		root.classList.remove('pt-page-pending')
		root.classList.add('pt-page-entering')

		requestAnimationFrame(() => {
			el.classList.add('is-revealing')
		})

		enterTimer = window.setTimeout(() => {
			root.classList.remove('pt-page-entering')
			el.classList.remove('is-active', 'is-covering', 'is-revealing')
		}, ENTER_CLEANUP_MS)
	}

	const playLeave = url => {
		if (busy) return
		busy = true
		window.clearTimeout(enterTimer)

		try {
			sessionStorage.setItem(STORAGE_KEY, '1')
			// Сообщаем прелоадеру главной, что переход уже анимирован нами.
			sessionStorage.setItem(PRELOADER_FLAG_KEY, '1')
		} catch (_) {}

		const el = buildOverlay()
		if (label) label.textContent = pageNameOf(url)

		root.classList.remove('pt-page-entering', 'pt-page-pending')
		root.classList.add('pt-page-leaving')

		el.classList.remove('is-revealing', 'is-instant')
		el.classList.add('is-active')
		void el.offsetWidth
		requestAnimationFrame(() => {
			el.classList.add('is-covering')
		})

		leaveTimer = window.setTimeout(() => {
			window.location.href = url.href
			// Если навигация не состоялась (например, скачивание/ошибка) —
			// возвращаем страницу в исходное состояние.
			resetTimer = window.setTimeout(resetState, 3500)
		}, LEAVE_DELAY_MS)
	}

	const onClick = event => {
		if (event.defaultPrevented || reduceMotion.matches) return
		if (event.button && event.button !== 0) return
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

		const link = event.target instanceof Element ? event.target.closest('a[href]') : null
		if (!link) return
		if (link.hasAttribute('download')) return

		const target = link.getAttribute('target')
		if (target && target !== '_self') return
		if (link.dataset.ptNoTransition !== undefined) return

		const rel = (link.getAttribute('rel') || '').toLowerCase().split(/\s+/)
		if (rel.includes('external')) return

		const href = link.getAttribute('href') || ''
		if (!href || href.startsWith('#') || /^(mailto|tel|sms|javascript):/i.test(href)) return

		let url
		try {
			url = new URL(link.href, window.location.href)
		} catch (_) {
			return
		}
		if (url.origin !== window.location.origin) return
		if (!/\.html?$/i.test(url.pathname) && !url.pathname.endsWith('/')) return

		const samePage = url.pathname === window.location.pathname && url.search === window.location.search
		if (samePage) return

		event.preventDefault()
		playLeave(url)
	}

	if (reduceMotion.matches) {
		resetState()
		try {
			sessionStorage.removeItem(STORAGE_KEY)
		} catch (_) {}
		window.addEventListener('pageshow', event => {
			if (event.persisted) resetState()
		})
		return
	}

	if (root.classList.contains('pt-page-pending')) {
		playEnter()
	}

	document.addEventListener('click', onClick)

	window.addEventListener('pageshow', event => {
		if (event.persisted) resetState()
	})
})()
