/* ======================================================================
 * PipirkaTalk — Download page
 * ----------------------------------------------------------------------
 * 1. Reveal при скролле (IntersectionObserver)
 * 2. Параллакс мокапов (desktop / phone / chip)
 * 3. Реакции (переключение активной)
 * ====================================================================== */
;(() => {
	'use strict'

	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	/* ---------- 1. REVEAL ---------- */
	const revealEls = document.querySelectorAll('.dl-reveal')

	if ('IntersectionObserver' in window && !reduce) {
		const io = new IntersectionObserver(
			entries => {
				entries.forEach(entry => {
					if (entry.isIntersecting) {
						entry.target.classList.add('is-inview')
						io.unobserve(entry.target)
					}
				})
			},
			{ threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
		)

		revealEls.forEach(el => io.observe(el))
	} else {
		revealEls.forEach(el => el.classList.add('is-inview'))
	}

	/* ---------- 2. ПАРАЛЛАКС ---------- */
	const hero = document.querySelector('.dl-hero')
	const parallaxEls = document.querySelectorAll('.dl-parallax')

	if (
		hero &&
		parallaxEls.length &&
		!reduce &&
		window.matchMedia('(hover: hover) and (pointer: fine)').matches
	) {
		let rafId = 0
		let targetX = 0
		let targetY = 0
		let currentX = 0
		let currentY = 0

		const lerp = (a, b, t) => a + (b - a) * t

		const tick = () => {
			currentX = lerp(currentX, targetX, 0.12)
			currentY = lerp(currentY, targetY, 0.12)

			parallaxEls.forEach(el => {
				const depth = parseFloat(el.dataset.parallaxDepth || '10')
				const tx = currentX * depth
				const ty = currentY * depth
				el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
			})

			if (Math.abs(currentX - targetX) > 0.001 || Math.abs(currentY - targetY) > 0.001) {
				rafId = requestAnimationFrame(tick)
			} else {
				rafId = 0
			}
		}

		const start = () => {
			if (!rafId) rafId = requestAnimationFrame(tick)
		}

		hero.addEventListener('pointermove', e => {
			const rect = hero.getBoundingClientRect()
			const nx = (e.clientX - rect.left) / rect.width - 0.5
			const ny = (e.clientY - rect.top) / rect.height - 0.5
			targetX = nx
			targetY = ny
			start()
		})

		hero.addEventListener('pointerleave', () => {
			targetX = 0
			targetY = 0
			start()
		})
	}

	/* ---------- 3. РЕАКЦИИ ---------- */
	document.querySelectorAll('.dl-reaction').forEach(btn => {
		btn.addEventListener('click', () => {
			const pressed = btn.getAttribute('aria-pressed') === 'true'
			btn.setAttribute('aria-pressed', String(!pressed))
			btn.classList.toggle('dl-reaction--active', !pressed)
		})
	})
})()
