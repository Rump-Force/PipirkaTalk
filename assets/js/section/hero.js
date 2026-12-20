/* ======================================================================
 * Курсор двигается → круг (--hero-mask-x/y) плавно следует за ним.
 * Слушаем НА .hero (а не на .hero__media), чтобы ловить pointermove
 * и когда курсор над контентом (текстом, кнопками).
 * ====================================================================== */
;(() => {
	'use strict'

	const hero = document.querySelector('.hero')
	const media = document.querySelector('[data-hero-media]')
	if (!hero || !media) return

	let rafId = null
	let targetX = 0
	let targetY = 0
	let currentX = 0
	let currentY = 0
	let initialized = false

	const lerp = (a, b, t) => a + (b - a) * t

	const tick = () => {
		currentX = lerp(currentX, targetX, 0.2)
		currentY = lerp(currentY, targetY, 0.2)

		media.style.setProperty('--hero-mask-x', currentX + 'px')
		media.style.setProperty('--hero-mask-y', currentY + 'px')

		const dx = Math.abs(currentX - targetX)
		const dy = Math.abs(currentY - targetY)

		if (dx > 0.5 || dy > 0.5) {
			rafId = requestAnimationFrame(tick)
		} else {
			rafId = null
		}
	}

	const startLoop = () => {
		if (!rafId) rafId = requestAnimationFrame(tick)
	}

	// КЛЮЧЕВОЕ: слушаем на .hero, а не на media
	hero.addEventListener('pointermove', e => {
		const rect = media.getBoundingClientRect()
		targetX = e.clientX - rect.left
		targetY = e.clientY - rect.top

		if (!initialized) {
			currentX = targetX
			currentY = targetY
			media.style.setProperty('--hero-mask-x', currentX + 'px')
			media.style.setProperty('--hero-mask-y', currentY + 'px')
			initialized = true
		}

		startLoop()
	})
})()

document.addEventListener('click', e => {
	const link = e.target.closest('[data-launch-url]')
	if (!link) return

	const launchUrl = link.dataset.launchUrl
	const downloadUrl = link.dataset.downloadUrl
	let opened = false

	const onBlur = () => {
		opened = true
	}

	window.addEventListener('blur', onBlur, { once: true })
	window.location.href = launchUrl

	setTimeout(() => {
		window.removeEventListener('blur', onBlur)
		if (!opened && downloadUrl) {
			window.location.href = downloadUrl
		}
	}, 1400)
})
