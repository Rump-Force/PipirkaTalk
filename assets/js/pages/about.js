/* ==========================================================================
    «О проекте».
   ========================================================================== */
window.PTAbout = (() => {
	'use strict'

	const REPLIES = [
		'Реванш принят. Кружки беру на себя 💜',
		'Согласен, маршрут перестроен 🍻',
		'Трагедия века',
	]

	const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

	const init = root => {
		if (!root || root.dataset.ptaReady) return null
		root.dataset.ptaReady = '1'

		const cleanups = []
		const timers = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const later = (fn, ms) => {
			const id = window.setTimeout(fn, ms)
			timers.push(id)
			return id
		}
		const $ = (s, c = root) => c.querySelector(s)
		const $$ = (s, c = root) => Array.from(c.querySelectorAll(s))
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const fine = window.matchMedia('(hover: hover) and (pointer: fine)')

		/* ---------- 01 · Манифест: вход строк ---------- */
		if (!reduce.matches) {
			root.classList.add('is-armed')
			requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-loaded')))
		}

		/* ---------- 02 · Появление блоков ---------- */
		const items = $$('[data-pta-reveal]')
		if ('IntersectionObserver' in window && !reduce.matches) {
			const io = new IntersectionObserver(
				entries => {
					entries.forEach(e => {
						if (!e.isIntersecting) return
						e.target.classList.add('is-inview')
						io.unobserve(e.target)
					})
				},
				{ threshold: 0.12, rootMargin: '0px 0px -40px' },
			)
			items.forEach(el => io.observe(el))
			cleanups.push(() => io.disconnect())
		} else {
			items.forEach(el => el.classList.add('is-inview'))
		}

		/* ---------- 03 · Параллакс живого объекта ---------- */
		const echo = $('[data-pta-echo]')
		if (echo && fine.matches && !reduce.matches) {
			const layers = $$('[data-pta-depth]', echo)
			let tx = 0,
				ty = 0,
				cx = 0,
				cy = 0,
				hover = false,
				raf = 0
			const tick = () => {
				cx += (tx - cx) * 0.065
				cy += (ty - cy) * 0.065
				layers.forEach(l => {
					l.style.setProperty('--k', l.dataset.ptaDepth || '1')
					l.style.setProperty('--px', cx.toFixed(2) + 'px')
					l.style.setProperty('--py', cy.toFixed(2) + 'px')
				})
				const moving = Math.abs(tx - cx) > 0.04 || Math.abs(ty - cy) > 0.04
				raf = hover || moving ? requestAnimationFrame(tick) : 0
			}
			const start = () => {
				if (!raf) raf = requestAnimationFrame(tick)
			}
			on(echo, 'pointermove', e => {
				const r = echo.getBoundingClientRect()
				if (!r.width || !r.height) return
				tx = ((e.clientX - r.left) / r.width - 0.5) * 22
				ty = ((e.clientY - r.top) / r.height - 0.5) * 15
				hover = true
				start()
			})
			on(echo, 'pointerleave', () => {
				hover = false
				tx = 0
				ty = 0
				start()
			})
			cleanups.push(() => {
				if (raf) cancelAnimationFrame(raf)
			})
		}

		/* ---------- 04 · Фаза страницы + метафора шума ---------- */
		const noiseSection = $('[data-pta-noise]')
		const noiseStage = noiseSection && $('[data-pta-stage]', noiseSection)
		let frameRaf = 0,
			noiseVisible = false

		const paint = () => {
			frameRaf = 0
			const doc = document.documentElement
			const max = Math.max(1, doc.scrollHeight - window.innerHeight)
			root.style.setProperty('--phase', clamp(window.scrollY / max, 0, 1).toFixed(4))

			if (!noiseSection || !noiseStage) return
			if (reduce.matches) {
				noiseStage.style.setProperty('--p', '1')
				return
			}
			if (!noiseVisible) return
			const r = noiseSection.getBoundingClientRect()
			const anchor = window.innerHeight * 0.72
			const span = Math.max(1, r.height * 0.72)
			const p = clamp((anchor - r.top) / span, 0, 1)
			noiseStage.style.setProperty('--p', p.toFixed(4))
		}
		const requestPaint = () => {
			if (!frameRaf) frameRaf = requestAnimationFrame(paint)
		}

		if (noiseSection && 'IntersectionObserver' in window) {
			const nio = new IntersectionObserver(
				([e]) => {
					noiseVisible = e.isIntersecting
					if (noiseVisible) requestPaint()
				},
				{ rootMargin: '160px 0px' },
			)
			nio.observe(noiseSection)
			cleanups.push(() => nio.disconnect())
		} else {
			noiseVisible = true
		}

		on(window, 'scroll', requestPaint, { passive: true })
		on(window, 'resize', requestPaint)
		paint()

		/* ---------- 05 · Sticky-принципы ---------- */
		const words = $$('[data-pta-word]')
		const blocks = $$('[data-pta-block]')
		if (words.length && blocks.length && 'IntersectionObserver' in window) {
			const setActive = i => words.forEach((w, n) => w.classList.toggle('is-active', n === i))
			const wio = new IntersectionObserver(
				entries => {
					entries.forEach(e => {
						if (!e.isIntersecting) return
						const i = parseInt(e.target.dataset.ptaBlock, 10)
						if (!Number.isNaN(i)) setActive(i)
					})
				},
				{ threshold: 0, rootMargin: '-45% 0px -45% 0px' },
			)
			blocks.forEach(b => wio.observe(b))
			cleanups.push(() => wio.disconnect())
		}

		/* ---------- 06 · Строки возможностей ---------- */
		const rows = $$('[data-pta-row]')
		const openRow = (index, scroll) => {
			rows.forEach((row, i) => {
				const open = i === index
				row.classList.toggle('is-open', open)
				const head = row.querySelector('.pta-row__head')
				if (head) head.setAttribute('aria-expanded', String(open))
			})
			if (scroll && rows[index]) {
				const top = rows[index].getBoundingClientRect().top + window.scrollY - headerOffset()
				window.scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' })
			}
		}
		rows.forEach((row, i) => {
			const head = row.querySelector('.pta-row__head')
			if (!head) return
			on(head, 'click', () => openRow(row.classList.contains('is-open') ? -1 : i, false))
		})

		/* ---------- 07 · Демо: диалог ---------- */
		const feed = $('[data-pta-chat-feed]')
		const initialFeed = feed ? feed.innerHTML : ''
		const toBottom = () => {
			if (feed) feed.scrollTop = feed.scrollHeight
		}
		let replyIndex = 0
		const pushMsg = (side, html) => {
			if (!feed) return
			const el = document.createElement('div')
			el.className = 'pta-msg pta-msg--' + side
			el.innerHTML = '<p>' + html + '</p>'
			feed.appendChild(el)
			toBottom()
		}
		$$('[data-pta-reply]').forEach(btn => {
			on(btn, 'click', () => {
				pushMsg('out', btn.dataset.ptaReply)
				const answer = REPLIES[replyIndex % REPLIES.length]
				replyIndex++
				later(() => pushMsg('in', answer), reduce.matches ? 0 : 700)
			})
		})
		const chatReset = $('[data-pta-chat-reset]')
		if (chatReset && feed)
			on(chatReset, 'click', () => {
				feed.innerHTML = initialFeed
				replyIndex = 0
				toBottom()
			})

		/* ---------- 08 · Демо: голосовое ---------- */
		const voice = $('[data-pta-voice]')
		if (voice) {
			const audio = $('[data-pta-audio]', voice)
			const playBtn = $('[data-pta-play]', voice)
			const wave = $('[data-pta-wave]', voice)
			const timeEl = $('[data-pta-time]', voice)
			const noteEl = $('[data-pta-voice-note]')
			const bars = wave ? Array.from(wave.querySelectorAll('i')) : []
			let playing = false,
				ready = false,
				failed = false,
				progRaf = 0,
				noteTimer = 0

			const fmt = s => {
				if (!isFinite(s) || s < 0) s = 0
				return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
			}
			const note = text => {
				if (!noteEl) return
				noteEl.textContent = text
				noteEl.classList.add('is-visible')
				window.clearTimeout(noteTimer)
				noteTimer = window.setTimeout(() => noteEl.classList.remove('is-visible'), 3600)
			}
			const hasSource = () =>
				!!audio.currentSrc ||
				!!audio.getAttribute('src') ||
				audio.querySelectorAll('source').length > 0
			const renderProgress = () => {
				const d = audio.duration,
					cur = audio.currentTime || 0
				const ratio = isFinite(d) && d > 0 ? clamp(cur / d, 0, 1) : 0
				bars.forEach((b, i) =>
					b.classList.toggle('is-played', ratio > 0 && (i + 0.5) / bars.length <= ratio),
				)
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
					note(failed ? 'Не удалось загрузить аудиофайл.' : 'Аудиофайл не найден в проекте.')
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
						note('Воспроизведение недоступно.')
					})
			})
			on(playBtn, 'keydown', e => {
				if (!ready || !isFinite(audio.duration)) return
				if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
					e.preventDefault()
					audio.currentTime = clamp(
						audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5),
						0,
						audio.duration,
					)
					renderProgress()
				}
			})
			if (wave)
				on(wave, 'click', e => {
					if (!ready || !isFinite(audio.duration) || !audio.duration) return
					const r = wave.getBoundingClientRect()
					audio.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * audio.duration
					renderProgress()
				})
			on(document, 'visibilitychange', () => {
				if (document.hidden && playing) audio.pause()
			})
			cleanups.push(() => {
				stopLoop()
				window.clearTimeout(noteTimer)
				audio.pause()
				voice.classList.remove('is-playing')
			})
		}

		/* ---------- 09 · Демо: друзья ---------- */
		$$('[data-pta-friend]').forEach(btn => {
			on(btn, 'click', () => {
				const open = btn.getAttribute('aria-expanded') !== 'true'
				$$('[data-pta-friend]').forEach(b => {
					b.setAttribute('aria-expanded', 'false')
					b.classList.remove('is-active')
				})
				btn.setAttribute('aria-expanded', String(open))
				btn.classList.toggle('is-active', open)
			})
		})

		/* ---------- 10 · Демо: группа ---------- */
		const goBtn = $('[data-pta-go]')
		if (goBtn) {
			const countEl = $('[data-pta-go-count]', goBtn)
			const labelEl = $('[data-pta-go-label]', goBtn)
			const presence = $('[data-pta-presence]')
			const base = parseInt(countEl.textContent, 10) || 0
			on(goBtn, 'click', () => {
				const on2 = goBtn.getAttribute('aria-pressed') !== 'true'
				goBtn.setAttribute('aria-pressed', String(on2))
				countEl.textContent = String(on2 ? base + 1 : base)
				if (labelEl) labelEl.textContent = on2 ? 'Иду ✓' : 'Иду'
				if (presence)
					presence.textContent = on2
						? 'Сейчас в чате: Марк, Соня и ты'
						: 'Сейчас в чате: Марк, Соня'
			})
		}

		/* ---------- 11 · Якоря ---------- */
		function headerOffset() {
			const h = document.querySelector('.header')
			return (h ? h.getBoundingClientRect().height : 64) + 22
		}
		$$('a[href^="#"]').forEach(a => {
			const id = a.getAttribute('href')
			if (!id || id === '#') return
			on(a, 'click', e => {
				const t = document.querySelector(id)
				if (!t) return
				e.preventDefault()
				if (a.hasAttribute('data-pta-open-row')) {
					const i = parseInt(a.dataset.ptaOpenRow, 10)
					if (!Number.isNaN(i)) openRow(i, false)
				}
				const top =
					id === '#top'
						? 0
						: Math.max(0, t.getBoundingClientRect().top + window.scrollY - headerOffset())
				window.scrollTo({ top, behavior: reduce.matches ? 'auto' : 'smooth' })
				const menu = document.querySelector('.mobile-menu--open')
				if (menu) {
					menu.classList.remove('mobile-menu--open')
					const b = document.querySelector('.burger[aria-expanded="true"]')
					if (b) b.setAttribute('aria-expanded', 'false')
				}
			})
		})

		/* ---------- API ---------- */
		const destroy = () => {
			cleanups.forEach(fn => fn())
			timers.forEach(id => window.clearTimeout(id))
			if (frameRaf) cancelAnimationFrame(frameRaf)
			root.classList.remove('is-armed', 'is-loaded')
			delete root.dataset.ptaReady
		}
		return { destroy, openRow }
	}

	return { init }
})()

;(() => {
	const root = document.querySelector('[data-pt-about]')
	if (root) window.ptAbout = window.PTAbout.init(root)
})()
