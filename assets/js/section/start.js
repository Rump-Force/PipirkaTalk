/* ==========================================================================
    «Начни общаться» — автономный модуль Timeline.
   ========================================================================== */
window.PTStart = (() => {
	'use strict'

	const CONFIG = {
		download: null, // напр. 'https://…' или '/download'
		downloadLabel: 'Скачать приложение',
		pendingNote: 'Ссылка на скачивание скоро появится',
		anchor: 0.6, // доля высоты экрана, где «проходит» линия
	}

	const init = root => {
		if (!root || root.dataset.ptStartReady) return null
		root.dataset.ptStartReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

		const track = root.querySelector('[data-pt-track]')
		const counter = root.querySelector('[data-pt-counter]')
		const counterFill = root.querySelector('[data-pt-counter-fill]')
		const finish = root.querySelector('[data-pt-finish]')
		const note = root.querySelector('[data-pt-note]')
		const downloadBtn = root.querySelector('[data-pt-download]')
		const downloadLabel = root.querySelector('[data-pt-download-label]')
		const steps = Array.from(root.querySelectorAll('[data-pt-step]'))

		let raf = 0
		let measureRaf = 0
		let noteTimer = 0
		let inView = false
		let trackHeight = 1
		let thresholds = []
		let currentIndex = -1
		let lastP = -1

		if (!track || !steps.length) return null

		/* ---------- 01 · Метрики (кэш, пересчёт только при изменении раскладки) ---------- */
		const measure = () => {
			trackHeight = Math.max(1, track.offsetHeight)
			thresholds = steps.map(step => {
				const node = step.querySelector('.pt-start__node')
				const offset = step.offsetTop + (node ? node.offsetTop : 0)
				return clamp(offset / trackHeight, 0, 1)
			})
			lastP = -1
			update()
		}
		const scheduleMeasure = () => {
			if (measureRaf) return
			measureRaf = requestAnimationFrame(() => {
				measureRaf = 0
				measure()
			})
		}

		/* ---------- 02 · Прогресс прокрутки ---------- */
		const setCurrent = index => {
			if (index === currentIndex) return
			currentIndex = index
			steps.forEach((step, i) => {
				step.classList.toggle('is-current', i === index)
				if (i === index) step.setAttribute('aria-current', 'step')
				else step.removeAttribute('aria-current')
			})
			if (counter) {
				const n = String(Math.max(1, index + 1)).padStart(2, '0')
				counter.textContent = 'ШАГ ' + n + ' / ' + String(steps.length).padStart(2, '0')
			}
		}

		function update() {
			raf = 0
			const rect = track.getBoundingClientRect()
			const anchorY = window.innerHeight * CONFIG.anchor
			const p = clamp((anchorY - rect.top) / trackHeight, 0, 1)
			if (Math.abs(p - lastP) < 0.0005) return
			lastP = p

			track.style.setProperty('--p', p.toFixed(4))
			if (counterFill) counterFill.style.setProperty('--p', p.toFixed(4))

			let reached = -1
			steps.forEach((step, i) => {
				if (p >= thresholds[i] - 0.001) {
					step.classList.add('is-reached') // однажды появившись, карточка остаётся
					reached = i
				}
			})
			setCurrent(reached)
			if (finish) finish.classList.toggle('is-reached', p >= 0.985)
		}

		const onScroll = () => {
			if (!inView || raf) return
			raf = requestAnimationFrame(update)
		}

		/* ---------- 03 · Наблюдатели ---------- */
		if ('IntersectionObserver' in window) {
			const io = new IntersectionObserver(
				([entry]) => {
					inView = entry.isIntersecting
					if (inView) onScroll()
				},
				{ rootMargin: '240px 0px', threshold: 0 },
			)
			io.observe(root)
			cleanups.push(() => io.disconnect())
		} else {
			inView = true
		}

		on(window, 'scroll', onScroll, { passive: true })
		on(window, 'resize', scheduleMeasure)
		on(window, 'orientationchange', scheduleMeasure)
		if (document.fonts && document.fonts.ready)
			document.fonts.ready.then(() => {
				if (root.dataset.ptStartReady) scheduleMeasure()
			})
		if ('ResizeObserver' in window) {
			const ro = new ResizeObserver(scheduleMeasure)
			ro.observe(track)
			cleanups.push(() => ro.disconnect())
		}

		/* ---------- 04 · Узлы: переход к шагу ---------- */
		const headerOffset = () => {
			const header = document.querySelector('.pt-header')
			return (header ? header.getBoundingClientRect().height : 72) + 24
		}
		steps.forEach(step => {
			const node = step.querySelector('[data-pt-goto]')
			if (!node) return
			on(node, 'click', () => {
				const top = step.getBoundingClientRect().top + window.scrollY - headerOffset()
				window.scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' })
			})
		})

		/* ---------- 05 · Ссылка на скачивание ---------- */
		const showNote = msg => {
			if (!note) return
			note.textContent = msg
			note.classList.add('is-visible')
			clearTimeout(noteTimer)
			noteTimer = setTimeout(() => note.classList.remove('is-visible'), 2800)
		}
		const applyDownload = () => {
			if (!downloadBtn) return
			if (downloadLabel) downloadLabel.textContent = CONFIG.downloadLabel
			if (CONFIG.download) {
				downloadBtn.setAttribute('href', CONFIG.download)
				downloadBtn.removeAttribute('aria-disabled')
				downloadBtn.removeAttribute('tabindex')
				if (!CONFIG.download.startsWith('#')) {
					downloadBtn.setAttribute('target', '_blank')
					downloadBtn.setAttribute('rel', 'noopener noreferrer')
				}
			} else {
				downloadBtn.removeAttribute('href')
				downloadBtn.removeAttribute('target')
				downloadBtn.removeAttribute('rel')
				downloadBtn.setAttribute('aria-disabled', 'true')
				downloadBtn.setAttribute('tabindex', '0')
			}
		}
		const activateDownload = () => {
			if (CONFIG.download) {
				if (CONFIG.download.startsWith('#')) {
					const target = document.querySelector(CONFIG.download)
					if (target) {
						const top = target.getBoundingClientRect().top + window.scrollY - headerOffset()
						window.scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' })
					}
				}
				return
			}
			showNote(CONFIG.pendingNote)
		}
		if (downloadBtn) {
			applyDownload()
			on(downloadBtn, 'click', e => {
				if (!CONFIG.download || CONFIG.download.startsWith('#')) e.preventDefault()
				activateDownload()
			})
			on(downloadBtn, 'keydown', e => {
				if (CONFIG.download) return
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					activateDownload()
				}
			})
		}

		/* ---------- 06 · Reduced motion: весь путь показан сразу ---------- */
		const applyReduced = () => {
			if (!reduce.matches) return
			track.style.setProperty('--p', '1')
			if (counterFill) counterFill.style.setProperty('--p', '1')
			steps.forEach(step => step.classList.add('is-reached'))
			if (finish) finish.classList.add('is-reached')
			setCurrent(steps.length - 1)
		}

		measure()
		applyReduced()
		if (reduce.addEventListener) {
			const onReduce = () => {
				applyReduced()
				if (!reduce.matches) {
					lastP = -1
					update()
				}
			}
			reduce.addEventListener('change', onReduce)
			cleanups.push(() => reduce.removeEventListener('change', onReduce))
		}

		/* ---------- API ---------- */
		const destroy = () => {
			cleanups.forEach(fn => fn())
			if (raf) cancelAnimationFrame(raf)
			if (measureRaf) cancelAnimationFrame(measureRaf)
			clearTimeout(noteTimer)
			steps.forEach(step => step.classList.remove('is-reached', 'is-current'))
			if (finish) finish.classList.remove('is-reached')
			track.style.removeProperty('--p')
			delete root.dataset.ptStartReady
		}

		return {
			destroy,
			refresh: scheduleMeasure,
			setDownload: (url, label) => {
				CONFIG.download = url || null
				if (label) CONFIG.downloadLabel = label
				applyDownload()
			},
		}
	}

	return { init, config: CONFIG }
})()

/* Автоинициализация (defer — DOM готов) */
;(() => {
	const root = document.querySelector('[data-pt-start]')
	if (root) window.ptStart = window.PTStart.init(root)
})()
