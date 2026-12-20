/* ==========================================================================
   PipirkaTalk · «Больше, чем просто переписка» — автономный модуль.
   ========================================================================== */
window.PTBeyond = (() => {
	'use strict'

	const init = root => {
		if (!root || root.dataset.ptBeyondReady) return null
		root.dataset.ptBeyondReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
		const grid = root.querySelector('.pt-beyond__grid')
		let tiltRaf = 0
		let activeCard = null

		const status = document.createElement('p')
		status.className = 'pt-beyond__hint'
		status.setAttribute('aria-live', 'polite')
		status.style.cssText =
			'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;'
		root.appendChild(status)
		cleanups.push(() => status.remove())

		/* ---------- 01 · Появление при скролле (per-element) ---------- */
		if ('IntersectionObserver' in window && !reduce.matches) {
			root.classList.add('is-armed')

			const revealTargets = root.querySelectorAll('.pt-beyond__intro, [data-pt-card]')

			const io = new IntersectionObserver(
				entries => {
					entries.forEach(entry => {
						if (entry.isIntersecting) {
							entry.target.classList.add('is-inview')
							io.unobserve(entry.target)
						}
					})
				},
				{
					threshold: 0.1,
					rootMargin: '0px 0px -8% 0px',
				},
			)

			revealTargets.forEach(el => io.observe(el))
			cleanups.push(() => io.disconnect())
		}
		// Fallback: нет IO или prefers-reduced-motion — is-armed не добавляем,
		// контент видим сразу, анимации отключены CSS-правилом.

		/* ---------- 02 · Карточки: наклон, свет, выбор ---------- */
		const cards = Array.from(root.querySelectorAll('[data-pt-card]')).map(el => ({
			el,
			stage: el.querySelector('[data-pt-stage]'),
			rx: 0,
			ry: 0,
			trx: 0,
			try_: 0,
			mx: 50,
			my: 30,
			tmx: 50,
			tmy: 30,
			hover: false,
		}))

		const settled = c =>
			Math.abs(c.trx - c.rx) < 0.02 &&
			Math.abs(c.try_ - c.ry) < 0.02 &&
			Math.abs(c.tmx - c.mx) < 0.1 &&
			Math.abs(c.tmy - c.my) < 0.1

		const tick = () => {
			let moving = false
			cards.forEach(c => {
				c.rx += (c.trx - c.rx) * 0.09
				c.ry += (c.try_ - c.ry) * 0.09
				c.mx += (c.tmx - c.mx) * 0.12
				c.my += (c.tmy - c.my) * 0.12
				if (c.stage) {
					c.stage.style.setProperty('--rx', c.rx.toFixed(2) + 'deg')
					c.stage.style.setProperty('--ry', c.ry.toFixed(2) + 'deg')
				}
				c.el.style.setProperty('--mx', c.mx.toFixed(1) + '%')
				c.el.style.setProperty('--my', c.my.toFixed(1) + '%')
				if (!settled(c) || c.hover) moving = true
			})
			tiltRaf = moving ? requestAnimationFrame(tick) : 0
		}
		const startTilt = () => {
			if (!tiltRaf) tiltRaf = requestAnimationFrame(tick)
		}

		const setActive = card => {
			const next = activeCard === card ? null : card
			activeCard = next
			cards.forEach(c => c.el.classList.toggle('is-active', c.el === next))
			const title = next ? next.querySelector('.pt-beyond__card-title') : null
			status.textContent = title ? title.textContent + ' — карточка выделена' : 'Выделение снято'
		}

		cards.forEach(c => {
			if (fine.matches && !reduce.matches) {
				on(c.el, 'pointerenter', () => {
					c.hover = true
					startTilt()
				})
				on(c.el, 'pointermove', e => {
					const r = c.el.getBoundingClientRect()
					const nx = (e.clientX - r.left) / r.width - 0.5
					const ny = (e.clientY - r.top) / r.height - 0.5
					c.try_ = nx * 14
					c.trx = -ny * 10
					c.tmx = (nx + 0.5) * 100
					c.tmy = (ny + 0.5) * 100
					c.hover = true
					startTilt()
				})
				on(c.el, 'pointerleave', () => {
					c.hover = false
					c.trx = 0
					c.try_ = 0
					c.tmx = 50
					c.tmy = 30
					startTilt()
				})
			}

			on(c.el, 'click', e => {
				if (e.target.closest('button, a, audio, [data-pt-beyond-wave]')) return
				setActive(c.el)
			})

			c.el.setAttribute('tabindex', '0')
			on(c.el, 'keydown', e => {
				if (e.target !== c.el) return
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					setActive(c.el)
				}
			})
		})

		on(document, 'keydown', e => {
			if (e.key === 'Escape' && activeCard) setActive(activeCard)
		})
		on(document, 'click', e => {
			if (activeCard && !root.contains(e.target)) setActive(activeCard)
		})
		cleanups.push(() => {
			if (tiltRaf) cancelAnimationFrame(tiltRaf)
		})

		/* ---------- 03 · Голосовое сообщение ---------- */
		const voice = root.querySelector('[data-pt-beyond-voice]')
		if (voice) {
			const audio = voice.querySelector('[data-pt-beyond-audio]')
			const playBtn = voice.querySelector('[data-pt-beyond-play]')
			const wave = voice.querySelector('[data-pt-beyond-wave]')
			const rail = voice.querySelector('[data-pt-beyond-rail]')
			const timeEl = voice.querySelector('[data-pt-beyond-time]')
			const hintEl = root.querySelector('[data-pt-beyond-hint]')
			const bars = Array.from(wave.querySelectorAll('i'))
			let playing = false,
				ready = false,
				failed = false,
				progRaf = 0,
				hintTimer = 0

			const fmt = s => {
				if (!isFinite(s) || s < 0) s = 0
				return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
			}
			const hasSource = () =>
				!!audio.currentSrc ||
				!!audio.getAttribute('src') ||
				audio.querySelectorAll('source').length > 0

			const showHint = msg => {
				if (!hintEl) return
				hintEl.textContent = msg
				hintEl.classList.add('is-visible')
				clearTimeout(hintTimer)
				hintTimer = setTimeout(() => hintEl.classList.remove('is-visible'), 2600)
			}

			const renderProgress = () => {
				const d = audio.duration
				const cur = audio.currentTime || 0
				const ratio = isFinite(d) && d > 0 ? Math.min(1, cur / d) : 0
				bars.forEach((b, i) =>
					b.classList.toggle('is-played', ratio > 0 && (i + 0.5) / bars.length <= ratio),
				)
				if (rail) rail.style.setProperty('--p', ratio.toFixed(4))
				if (isFinite(d) && d > 0)
					timeEl.textContent = cur > 0.05 ? fmt(cur) + ' / ' + fmt(d) : fmt(d)
			}

			const stopLoop = () => {
				if (progRaf) cancelAnimationFrame(progRaf)
				progRaf = 0
			}
			const loop = () => {
				renderProgress()
				progRaf = playing ? requestAnimationFrame(loop) : 0
			}

			const setPlaying = v => {
				playing = v
				voice.classList.toggle('is-playing', v)
				playBtn.setAttribute(
					'aria-label',
					v ? 'Приостановить голосовое сообщение' : 'Воспроизвести голосовое сообщение',
				)
				stopLoop()
				if (v && !reduce.matches) progRaf = requestAnimationFrame(loop)
				renderProgress()
			}

			const markEmpty = () => {
				ready = false
				voice.classList.add('is-empty')
				voice.classList.remove('is-ready')
				playBtn.setAttribute('aria-disabled', 'true')
			}

			if (!hasSource()) markEmpty()
			else audio.load()

			on(audio, 'loadedmetadata', () => {
				ready = true
				failed = false
				voice.classList.remove('is-empty')
				voice.classList.add('is-ready')
				playBtn.removeAttribute('aria-disabled')
				renderProgress()
			})
			on(
				audio,
				'error',
				() => {
					failed = true
					markEmpty()
				},
				true,
			)
			on(audio, 'play', () => setPlaying(true))
			on(audio, 'pause', () => setPlaying(false))
			on(audio, 'ended', () => {
				audio.currentTime = 0
				setPlaying(false)
				renderProgress()
			})
			if (reduce.matches) on(audio, 'timeupdate', renderProgress)

			on(playBtn, 'click', () => {
				if (!ready) {
					showHint(failed ? 'Не удалось загрузить аудио' : 'Аудиофайл ещё не подключён')
					return
				}
				if (playing) {
					audio.pause()
					return
				}
				const p = audio.play()
				if (p && typeof p.catch === 'function')
					p.catch(() => {
						setPlaying(false)
						showHint('Воспроизведение недоступно')
					})
			})

			on(playBtn, 'keydown', e => {
				if (!ready || !isFinite(audio.duration)) return
				if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
					e.preventDefault()
					audio.currentTime = Math.min(
						audio.duration,
						Math.max(0, audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5)),
					)
					renderProgress()
				}
			})

			on(wave, 'click', e => {
				if (!ready || !isFinite(audio.duration) || !audio.duration) return
				const r = wave.getBoundingClientRect()
				audio.currentTime =
					Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * audio.duration
				renderProgress()
			})

			on(document, 'visibilitychange', () => {
				if (document.hidden && playing) audio.pause()
			})
			cleanups.push(() => {
				stopLoop()
				clearTimeout(hintTimer)
				audio.pause()
				voice.classList.remove('is-playing')
			})
		}

		/* ---------- API ---------- */
		const destroy = () => {
			cleanups.forEach(fn => fn())
			if (tiltRaf) cancelAnimationFrame(tiltRaf)
			cards.forEach(c => {
				c.el.classList.remove('is-active')
				c.el.removeAttribute('tabindex')
				c.el.style.removeProperty('--mx')
				c.el.style.removeProperty('--my')
				if (c.stage) {
					c.stage.style.removeProperty('--rx')
					c.stage.style.removeProperty('--ry')
				}
			})
			root.querySelectorAll('.is-inview').forEach(el => el.classList.remove('is-inview'))
			root.classList.remove('is-armed')
			delete root.dataset.ptBeyondReady
		}
		return { destroy }
	}

	return { init }
})()

/* Автоинициализация (defer — DOM готов) */
;(() => {
	const root = document.querySelector('[data-pt-beyond]')
	if (root) window.ptBeyond = window.PTBeyond.init(root)
})()
