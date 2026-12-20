;(() => {
	const CIRCLE_RADIUS = 38
	const SQUIRCLE_RADIUS = 22.4
	const FRAME_PERIMETER = 2 * Math.PI * CIRCLE_RADIUS
	const CROSS_LEN = 25
	const NAV_FLAG_KEY = 'pt_internal_nav'

const SPEED_SCALE = 1.8

const TIMING = {
	drawMs: Math.round(420 * SPEED_SCALE),
	formMs: Math.round(420 * SPEED_SCALE),
	morphMs: Math.round(480 * SPEED_SCALE),
	holdMs: Math.round(140 * SPEED_SCALE),
	flightMs: Math.round(640 * SPEED_SCALE),
	reducedFadeMs: Math.round(260 * SPEED_SCALE),
}

	const easeOutCubic = t => 1 - Math.pow(1 - t, 3)
	const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
	const lerp = (a, b, t) => a + (b - a) * t

	const overlay = document.getElementById('preloader')
	const carrier = document.getElementById('morph-carrier')
	const orbit = document.getElementById('morph-orbit')
	const shape = document.getElementById('morph-shape')
	const dashed = document.getElementById('morph-dashed')
	const logoEl = document.getElementById('morph-logo')
	const crossGroup = document.getElementById('morph-cross')
	const crossV = document.getElementById('cross-v')
	const crossH = document.getElementById('cross-h')
	const beam = document.getElementById('preloader-beam')
	const targetSlot = document.querySelector('[data-logo-slot="true"]')

	if (!overlay || !carrier || !orbit || !shape || !dashed || !beam) {
		return
	}

	let activeRaf = 0
	let activeTimeout = 0
	let orbitAngle = 0

	const clearScheduled = () => {
		if (activeRaf) cancelAnimationFrame(activeRaf)
		if (activeTimeout) clearTimeout(activeTimeout)
		activeRaf = 0
		activeTimeout = 0
	}

	const finishPreloader = () => {
		clearScheduled()
		delete document.documentElement.dataset.ptFlight
		overlay.setAttribute('aria-busy', 'false')
		overlay.classList.add('is-hidden')
		overlay.classList.remove('is-active', 'is-revealing', 'is-flying', 'is-caption-visible')
	}

	const shouldSkipForInternalNav = () => {
		const navEntry = performance.getEntriesByType?.('navigation')?.[0]
		const isReload = navEntry?.type === 'reload'
		const cameFromInternalLink = sessionStorage.getItem(NAV_FLAG_KEY) === '1'
		sessionStorage.removeItem(NAV_FLAG_KEY)
		return !isReload && cameFromInternalLink
	}

	const resetVisualState = () => {
		clearScheduled()
		document.documentElement.dataset.ptFlight = 'active'
		overlay.classList.remove('is-hidden', 'is-revealing', 'is-flying', 'is-caption-visible')
		overlay.classList.add('is-active')
		overlay.setAttribute('aria-busy', 'true')
		beam.classList.remove('is-settled')

		carrier.style.transition = 'none'
		carrier.style.transform = 'translate3d(0, 0, 0) scale(1)'
		carrier.style.opacity = '1'

		orbit.style.opacity = '1'
		orbit.style.transform = 'rotate(0deg)'
		orbitAngle = 0

		shape.setAttribute('rx', String(CIRCLE_RADIUS))
		shape.setAttribute('ry', String(CIRCLE_RADIUS))
		shape.style.strokeDasharray = `${FRAME_PERIMETER}`
		shape.style.strokeDashoffset = `${FRAME_PERIMETER}`
		shape.style.opacity = '1'
		shape.setAttribute('stroke-width', '2')

		dashed.style.opacity = '0'

		if (logoEl) {
			logoEl.style.opacity = '0'
		}

		if (crossGroup) {
			crossGroup.style.opacity = '0'
		}
		if (crossV && crossH) {
			crossV.setAttribute('y1', '48')
			crossV.setAttribute('y2', '48')
			crossV.style.opacity = '0'
			crossH.setAttribute('x1', '48')
			crossH.setAttribute('x2', '48')
			crossH.style.opacity = '0'
		}
	}

	const computeFlightTransform = () => {
		const carrierRect = carrier.getBoundingClientRect()
		const targetRect = targetSlot?.getBoundingClientRect()
		if (!targetRect || targetRect.width === 0) {
			return { dx: 0, dy: -280, scale: 0.36 }
		}

		const fromCx = carrierRect.left + carrierRect.width / 2
		const fromCy = carrierRect.top + carrierRect.height / 2
		const toCx = targetRect.left + targetRect.width / 2
		const toCy = targetRect.top + targetRect.height / 2

		const renderedFramePx = carrierRect.width * (76 / 96)
		const targetFramePx = targetRect.width * (32 / 34)

		return {
			dx: toCx - fromCx,
			dy: toCy - fromCy,
			scale: targetFramePx / renderedFramePx,
		}
	}

	const runReducedMotionSequence = () => {
		resetVisualState()
		shape.style.strokeDashoffset = '0'
		shape.setAttribute('rx', String(SQUIRCLE_RADIUS))
		shape.setAttribute('ry', String(SQUIRCLE_RADIUS))
		shape.style.opacity = '0'
		dashed.style.opacity = '1'
		if (logoEl) {
			logoEl.style.opacity = '1'
		}
		orbit.style.opacity = '0'
		if (crossGroup) {
			crossGroup.style.opacity = '0'
		}
		overlay.classList.add('is-caption-visible')
		beam.classList.add('is-settled')

		activeTimeout = window.setTimeout(() => {
			overlay.classList.add('is-revealing')
			carrier.style.transition = `opacity ${TIMING.reducedFadeMs}ms ease`
			carrier.style.opacity = '0'
			activeTimeout = window.setTimeout(finishPreloader, TIMING.reducedFadeMs + 40)
		}, 340)
	}

	const startSequence = () => {
		if (shouldSkipForInternalNav()) {
			finishPreloader()
			return
		}

		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			runReducedMotionSequence()
			return
		}

		resetVisualState()

		const startTime = performance.now()
		const totalBeforeFlight = TIMING.drawMs + TIMING.formMs + TIMING.morphMs + TIMING.holdMs

		let lastStage = 'circle'
		let lastTs = startTime

		const tick = now => {
			const elapsed = now - startTime
			const dt = Math.min(48, now - lastTs)
			lastTs = now

			const drawT = Math.min(1, elapsed / TIMING.drawMs)
			const drawEased = easeOutCubic(drawT)
			if (elapsed < TIMING.drawMs + TIMING.formMs) {
				shape.style.strokeDashoffset = `${FRAME_PERIMETER * (1 - drawEased)}`
			} else {
				shape.style.strokeDashoffset = '0'
			}

			const slowStart = TIMING.drawMs + TIMING.formMs
			const orbitSpeed =
				elapsed < slowStart
					? 0.21
					: Math.max(0, 0.21 * (1 - (elapsed - slowStart) / TIMING.morphMs))
			orbitAngle += dt * orbitSpeed
			orbit.style.transform = `rotate(${orbitAngle.toFixed(2)}deg)`

			if (elapsed >= TIMING.drawMs * 0.58) {
				if (lastStage === 'circle' && elapsed >= TIMING.drawMs) {
					lastStage = 'forming'
					overlay.classList.add('is-caption-visible')
				}
				const formT = Math.min(1, (elapsed - TIMING.drawMs * 0.58) / TIMING.formMs)
				const formEased = easeOutCubic(formT)
				const halfArm = (CROSS_LEN / 2) * formEased
				if (crossGroup && crossV && crossH) {
					crossGroup.style.opacity = '1'
					crossV.style.opacity = '1'
					crossV.setAttribute('y1', (48 - halfArm).toFixed(2))
					crossV.setAttribute('y2', (48 + halfArm).toFixed(2))
					crossH.style.opacity = '1'
					crossH.setAttribute('x1', (48 - halfArm).toFixed(2))
					crossH.setAttribute('x2', (48 + halfArm).toFixed(2))
				}
			}

			const morphStart = TIMING.drawMs + TIMING.formMs
			if (elapsed >= morphStart) {
				if (lastStage !== 'morph') {
					lastStage = 'morph'
					beam.classList.add('is-settled')
				}
				const morphT = Math.min(1, (elapsed - morphStart) / TIMING.morphMs)
				const morphEased = easeInOutCubic(morphT)

				const rx = lerp(CIRCLE_RADIUS, SQUIRCLE_RADIUS, morphEased)
				shape.setAttribute('rx', rx.toFixed(2))
				shape.setAttribute('ry', rx.toFixed(2))
				shape.style.opacity = String(1 - morphEased)
				shape.setAttribute('stroke-width', lerp(2, 1.4, morphEased).toFixed(2))

				dashed.style.opacity = String(morphEased)
				if (logoEl) {
					logoEl.style.opacity = String(morphEased)
				}
				orbit.style.opacity = String(Math.max(0, 1 - morphEased * 1.25))
				if (crossGroup) {
					crossGroup.style.opacity = String(Math.max(0, 1 - morphEased * 2.2))
				}
			}

			if (elapsed < totalBeforeFlight) {
				activeRaf = requestAnimationFrame(tick)
				return
			}

			overlay.classList.add('is-flying', 'is-revealing')
			const { dx, dy, scale } = computeFlightTransform()

			carrier.style.transition = `transform ${TIMING.flightMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
			void carrier.offsetWidth
			carrier.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`

			activeTimeout = window.setTimeout(finishPreloader, TIMING.flightMs + 20)
		}

		activeRaf = requestAnimationFrame(tick)
	}

	document.addEventListener(
		'click',
		event => {
			const link = event.target instanceof Element ? event.target.closest('a[href]') : null
			if (!link) return
			const href = link.getAttribute('href') || ''
			if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
				return
			}
			const url = new URL(link.href, window.location.href)
			if (url.origin === window.location.origin) {
				sessionStorage.setItem(NAV_FLAG_KEY, '1')
			}
		},
		{ capture: true },
	)

	window.addEventListener('pageshow', event => {
		if (event.persisted) {
			finishPreloader()
		}
	})

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startSequence, { once: true })
	} else {
		startSequence()
	}
})()
