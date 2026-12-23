/* ==========================================================================
   PipirkaTalk — кнопка «Наверх».
   Сама создаёт разметку, следит за прокруткой и прогрессом страницы.
   ========================================================================== */
;(() => {
	'use strict'

	if (document.querySelector('[data-pt-to-top]')) return

	const root = document.documentElement
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'pt-to-top'
	button.dataset.ptToTop = ''
	button.setAttribute('aria-label', 'Наверх')
	button.title = 'Наверх'
	button.tabIndex = -1
	button.innerHTML = `
		<span class="pt-to-top__glow" aria-hidden="true"></span>
		<svg class="pt-to-top__ring" viewBox="0 0 56 56" aria-hidden="true">
			<defs>
				<linearGradient id="ptToTopGrad" x1="10" y1="46" x2="46" y2="10" gradientUnits="userSpaceOnUse">
					<stop offset="0" stop-color="#8b5cf6"></stop>
					<stop offset=".55" stop-color="#c4b5fd"></stop>
					<stop offset="1" stop-color="#e879f9"></stop>
				</linearGradient>
			</defs>
			<circle class="pt-to-top__ring-track" cx="28" cy="28" r="25"></circle>
			<circle class="pt-to-top__ring-progress" cx="28" cy="28" r="25" stroke="url(#ptToTopGrad)"></circle>
		</svg>
		<span class="pt-to-top__core">
			<svg class="pt-to-top__arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M12 19V5M6 11l6-6 6 6"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				></path>
			</svg>
		</span>
	`

	document.body.appendChild(button)

	const ring = button.querySelector('.pt-to-top__ring-progress')
	const radius = ring ? Number(ring.getAttribute('r')) || 25 : 25
	const ringLength = 2 * Math.PI * radius

	if (ring) {
		ring.style.strokeDasharray = `${ringLength} ${ringLength}`
		ring.style.strokeDashoffset = `${ringLength}`
	}

	let ticking = false
	let visible = false
	let lastProgress = -1

	const update = () => {
		ticking = false

		const y = window.scrollY || window.pageYOffset || 0
		const docHeight = Math.max(
			document.documentElement.scrollHeight,
			document.body ? document.body.scrollHeight : 0,
		)
		const maxScroll = Math.max(1, docHeight - window.innerHeight)
		const progress = Math.min(1, Math.max(0, y / maxScroll))
		const threshold = Math.max(320, window.innerHeight * 0.55)
		const shouldShow = y > threshold

		if (shouldShow !== visible) {
			visible = shouldShow
			button.classList.toggle('is-visible', visible)
			button.tabIndex = visible ? 0 : -1
		}

		if (ring && Math.abs(progress - lastProgress) > 0.001) {
			lastProgress = progress
			ring.style.strokeDashoffset = `${ringLength * (1 - progress)}`
		}
	}

	const requestUpdate = () => {
		if (ticking) return
		ticking = true
		window.requestAnimationFrame(update)
	}

	const scrollToTop = () => {
		const behavior = reduceMotion.matches ? 'auto' : 'smooth'
		window.scrollTo({ top: 0, left: 0, behavior })
	}

	button.addEventListener('click', scrollToTop)
	window.addEventListener('scroll', requestUpdate, { passive: true })
	window.addEventListener('resize', requestUpdate, { passive: true })
	window.addEventListener('pageshow', requestUpdate)

	update()
})()