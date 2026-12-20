/* ==========================================================================
    «Всё начинается с общения» — автономный модуль.
   ========================================================================== */
window.PTStory = (() => {
	'use strict'

	const init = root => {
		if (!root || root.dataset.ptStoryReady) return null
		root.dataset.ptStoryReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
		const stage = root.querySelector('.pt-story__stage')
		const floats = Array.from(root.querySelectorAll('[data-pt-win]'))
		const wins = Array.from(root.querySelectorAll('.pt-story__win'))
		const ideas = Array.from(root.querySelectorAll('[data-pt-idea]'))
		let popTimer = 0
		let parallaxRaf = 0
		let activeIdea = null
		let activeWin = null

		/* Скрытый live-регион для announcements о переднем плане */
		const status = document.createElement('p')
		status.className = 'pt-story__sr'
		status.setAttribute('aria-live', 'polite')
		root.appendChild(status)
		cleanups.push(() => status.remove())

		/* ---------- 01 · Появление при скролле ---------- */
		if ('IntersectionObserver' in window && !reduce.matches) {
			root.classList.add('is-armed')
			const io = new IntersectionObserver(
				([entry]) => {
					if (entry.isIntersecting) {
						root.classList.add('is-inview')
						io.disconnect()
					}
				},
				{ threshold: 0.18 },
			)
			io.observe(stage || root)
			cleanups.push(() => io.disconnect())
		} else {
			root.classList.add('is-inview')
		}

		/* ---------- 02 · Единое состояние выделения ---------- */
		const popReacts = scope => {
			const reacts = scope.querySelectorAll('.pt-story__react')
			if (!reacts.length) return
			reacts.forEach(r => r.classList.remove('is-pop'))
			void root.offsetWidth /* перезапуск анимации */
			reacts.forEach(r => r.classList.add('is-pop'))
			clearTimeout(popTimer)
			popTimer = setTimeout(() => reacts.forEach(r => r.classList.remove('is-pop')), 950)
		}

		const applyState = () => {
			const targets = activeWin
				? [activeWin.dataset.ptWin]
				: activeIdea
					? activeIdea.dataset.target.split(' ')
					: []
			const hasSelection = !!(activeWin || activeIdea)
			floats.forEach(f => {
				const hit = targets.includes(f.dataset.ptWin)
				f.classList.toggle('is-focus', hit)
				f.classList.toggle('is-dim', hasSelection && !hit)
				f.classList.toggle('is-active', f === activeWin)
			})
			ideas.forEach(b => b.setAttribute('aria-pressed', String(b === activeIdea)))
		}

		const clearSelection = announce => {
			activeWin = null
			activeIdea = null
			applyState()
			if (announce) status.textContent = 'Выделение снято'
		}

		const selectWin = float => {
			if (!float) return
			const next = activeWin === float ? null : float
			activeWin = next
			activeIdea = null
			applyState()
			if (next) {
				popReacts(next)
				const win = next.querySelector('.pt-story__win')
				const label = ((win && win.getAttribute('aria-label')) || 'Окно').replace(/^Окно:\s*/, '')
				status.textContent = label + ' — на переднем плане'
			} else {
				status.textContent = 'Выделение снято'
			}
		}

		/* Легенда идей */
		ideas.forEach(btn => {
			on(btn, 'click', () => {
				activeIdea = activeIdea === btn ? null : btn
				activeWin = null
				applyState()
				if (activeIdea && activeIdea.hasAttribute('data-pop')) popReacts(root)
				status.textContent = activeIdea
					? 'Идея: ' + activeIdea.textContent.trim()
					: 'Выделение снято'
			})
		})

		/* Клик по самому окну/чипу: подсветка + передний план.
       Внутренние контролы (кнопки, ссылки, аудио, волна) работают сами. */
		floats.forEach(f => {
			f.classList.add('is-clickable')
			on(f, 'click', e => {
				if (e.target.closest('button, a, audio, [data-pt-voice-wave]')) return
				e.stopPropagation()
				selectWin(f)
			})
		})

		/* Клавиатура: окна фокусируемы, Enter/Space выводят на передний план */
		wins.forEach(w => {
			w.setAttribute('tabindex', '0')
			on(w, 'keydown', e => {
				if (e.target !== w) return
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					selectWin(w.closest('[data-pt-win]'))
				}
			})
		})

		/* Сброс: клик по пустому месту сцены, вне секции, Escape */
		if (stage) {
			on(stage, 'click', e => {
				if (e.target === stage && (activeWin || activeIdea)) clearSelection(true)
			})
		}
		on(document, 'click', e => {
			if ((activeWin || activeIdea) && !root.contains(e.target)) clearSelection(true)
		})
		on(document, 'keydown', e => {
			if (e.key === 'Escape' && (activeWin || activeIdea)) clearSelection(true)
		})

		/* ---------- 03 · Профиль: доступ к доп. информации не только по hover ---------- */
		const profile = root.querySelector('[data-pt-profile]')
		const moreBtn = root.querySelector('[data-pt-more]')
		if (profile && moreBtn) {
			on(moreBtn, 'click', () => {
				const open = moreBtn.getAttribute('aria-expanded') !== 'true'
				moreBtn.setAttribute('aria-expanded', String(open))
				profile.classList.toggle('is-open', open)
			})
		}

		/* ---------- 04 · Послойный параллакс (активное окно стоит стабильно) ---------- */
		if (stage && fine.matches && !reduce.matches) {
			const layers = floats.map(el => ({
				el,
				depth: parseFloat(el.dataset.depth) || 0.6,
				x: 0,
				y: 0,
			}))
			let tx = 0,
				ty = 0,
				hovering = false
			const AMP_X = 9,
				AMP_Y = 6

			const tick = () => {
				let moving = false
				layers.forEach(l => {
					const steady = l.el === activeWin
					const gx = steady ? 0 : tx * l.depth
					const gy = steady ? 0 : ty * l.depth
					l.x += (gx - l.x) * 0.08
					l.y += (gy - l.y) * 0.08
					if (Math.abs(gx - l.x) > 0.05 || Math.abs(gy - l.y) > 0.05) moving = true
					l.el.style.setProperty('--px', l.x.toFixed(2) + 'px')
					l.el.style.setProperty('--py', l.y.toFixed(2) + 'px')
				})
				parallaxRaf = hovering || moving ? requestAnimationFrame(tick) : 0
			}
			const start = () => {
				if (!parallaxRaf) parallaxRaf = requestAnimationFrame(tick)
			}

			on(stage, 'pointermove', e => {
				const r = stage.getBoundingClientRect()
				tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * AMP_X
				ty = ((e.clientY - r.top) / r.height - 0.5) * 2 * AMP_Y
				hovering = true
				start()
			})
			on(stage, 'pointerleave', () => {
				hovering = false
				tx = 0
				ty = 0
				start()
			})
			cleanups.push(() => {
				if (parallaxRaf) cancelAnimationFrame(parallaxRaf)
			})
		}

		/* ---------- 05 · Голосовое сообщение: реальное аудио ---------- */
		const voice = root.querySelector('[data-pt-voice]')
		if (voice) {
			const audio = voice.querySelector('[data-pt-voice-audio]')
			const playBtn = voice.querySelector('[data-pt-voice-play]')
			const wave = voice.querySelector('[data-pt-voice-wave]')
			const timeEl = voice.querySelector('[data-pt-voice-time]')
			const hintEl = root.querySelector('[data-pt-voice-hint]')
			const bars = Array.from(wave.querySelectorAll('i'))
			let playing = false
			let ready = false
			let failed = false
			let progRaf = 0
			let hintTimer = 0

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
				hintTimer = setTimeout(() => hintEl.classList.remove('is-visible'), 2400)
			}

			const renderProgress = () => {
				const d = audio.duration
				const cur = audio.currentTime || 0
				const ratio = isFinite(d) && d > 0 ? Math.min(1, cur / d) : 0
				bars.forEach((b, i) =>
					b.classList.toggle('is-played', ratio > 0 && (i + 0.5) / bars.length <= ratio),
				)
				if (isFinite(d) && d > 0) {
					timeEl.textContent = cur > 0.05 ? fmt(cur) + ' / ' + fmt(d) : fmt(d)
				}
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

			if (!hasSource()) {
				markEmpty()
			} else {
				audio.load()
			}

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
				if (p && typeof p.catch === 'function') {
					p.catch(() => {
						setPlaying(false)
						showHint('Воспроизведение недоступно')
					})
				}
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
			clearTimeout(popTimer)
			if (parallaxRaf) cancelAnimationFrame(parallaxRaf)
			floats.forEach(f => f.classList.remove('is-clickable', 'is-focus', 'is-dim', 'is-active'))
			wins.forEach(w => w.removeAttribute('tabindex'))
			root.classList.remove('is-armed', 'is-inview')
			delete root.dataset.ptStoryReady
		}
		return { destroy, clearSelection: () => clearSelection(true) }
	}

	return { init }
})()

/* Автоинициализация (defer — DOM готов) */
;(() => {
	const root = document.querySelector('[data-pt-story]')
	if (root) window.ptStory = window.PTStory.init(root)
})()
