/* ==========================================================================
   Панель авторизации и регистрации.
'========================================================================== */
window.PTAuth = (() => {
	'use strict'

	const CONFIG = {
		handler: null,
		termsUrl: null,
		privacyUrl: null,
		demoDelay: 420,
	}

	const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
	const LOGIN_RE = /^[a-zA-Z][a-zA-Z0-9._-]{2,19}$/

	const init = root => {
		if (!root || root.dataset.ptAuthReady) return null
		root.dataset.ptAuthReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const $ = (s, c = root) => c.querySelector(s)
		const $$ = (s, c = root) => Array.from(c.querySelectorAll(s))

		const dialog = $('[data-pt-auth-dialog]')
		const viewport = $('[data-pt-auth-viewport]')
		const scrollBox = $('[data-pt-auth-scroll]')
		const tabs = $('[data-pt-auth-tabs]')
		const notice = $('[data-pt-auth-notice]')
		const panels = {
			login: $('[data-pt-auth-panel="login"]'),
			register: $('[data-pt-auth-panel="register"]'),
		}
		const titles = { login: 'ptAuthTitleLogin', register: 'ptAuthTitleRegister' }
		const forms = {
			login: $('[data-pt-auth-form="login"]'),
			register: $('[data-pt-auth-form="register"]'),
		}
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const coarse = window.matchMedia('(pointer: coarse)')
		const vv = window.visualViewport || null

		let isOpen = false
		let mode = 'login'
		let trigger = null
		let busy = false
		let ro = null
		let demoTimer = 0
		let focusTimer = 0
		let lastHeight = -1

		let scrollOn = null
		let scrollRaf = 0
		let settleRaf = 0
		let settleUntil = 0

		/* ---------- 01 · Визуальный вьюпорт (клавиатура ничего не перекрывает) ---------- */
		const syncViewport = () => {
			const h = vv ? vv.height : window.innerHeight
			root.style.setProperty('--pt-auth-vh', Math.round(h) + 'px')
			if (vv) {
				root.classList.add('pt-auth--vv')
				root.style.setProperty('--pt-auth-vv-top', Math.round(vv.offsetTop) + 'px')
			}
		}

		/* ---------- 02 · Состояние прокрутки: включаем только по факту переполнения ---------- */
		/* ---------- 02 · Состояние прокрутки: политика зависит от режима и устройства ---------- */
		const isMobile = () => coarse.matches || window.matchMedia('(max-width: 720px)').matches

		/* Разрешение на прокрутку по режиму и устройству:
   - Desktop + login      → запрещено (полоса скрыта, контент центрируется)
   - Desktop + register   → разрешено при переполнении
   - Mobile  + login      → разрешено при переполнении
   - Mobile  + register   → разрешено всегда (полноценная прокрутка) */
		const scrollAllowed = () => {
			if (!scrollBox) return false
			const active = panels[mode]
			if (!active) return false
			const contentHeight = active.scrollHeight + 24
			return contentHeight > scrollBox.clientHeight + 4
		}

		const readScroll = () => {
			if (!scrollBox) return
			const allowed = scrollAllowed()
			const diff = scrollBox.scrollHeight - scrollBox.clientHeight
			const need = allowed && (scrollOn === null ? diff > 2 : scrollOn ? diff > -6 : diff > 2)

			if (need === scrollOn) return
			scrollOn = need
			scrollBox.dataset.scroll = need ? 'on' : 'off'
			if (!need) scrollBox.scrollTop = 0
		}

		const syncScroll = () => {
			if (scrollRaf) return
			scrollRaf = requestAnimationFrame(() => {
				scrollRaf = 0
				readScroll()
			})
		}

		/* следить за состоянием, пока идёт анимация увеличения панели */
		const settleScroll = ms => {
			const span = reduce.matches ? 0 : ms
			settleUntil = Math.max(settleUntil, performance.now() + span)
			readScroll()
			if (settleRaf) return
			const loop = () => {
				readScroll()
				if (performance.now() < settleUntil) settleRaf = requestAnimationFrame(loop)
				else {
					settleRaf = 0
					settleUntil = 0
				}
			}
			settleRaf = requestAnimationFrame(loop)
		}

		const resetScroll = () => {
			if (!scrollBox) return
			scrollBox.scrollTop = 0
			scrollOn = null
			scrollBox.dataset.scroll = 'off'
		}

		/* ---------- 03 · Высота активной панели (анимация увеличения сохранена) ---------- */
		const measure = () => {
			const active = panels[mode]
			if (!active || !viewport) return
			const h = Math.ceil(active.offsetHeight)
			if (!h || h === lastHeight) return
			lastHeight = h
			viewport.style.setProperty('--pt-auth-h', h + 'px')
			syncScroll()
		}
		const remeasure = () => {
			lastHeight = -1
			measure()
		}

		if ('ResizeObserver' in window) {
			ro = new ResizeObserver(() => {
				measure()
				syncScroll()
			})
			Object.values(panels).forEach(p => p && ro.observe(p))
			if (scrollBox) ro.observe(scrollBox)
			cleanups.push(() => ro.disconnect())
		}
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(() => {
				if (!root.dataset.ptAuthReady) return
				remeasure()
				settleScroll(120)
			})
		}

		/* ---------- 04 · Активное поле всегда в видимой зоне ---------- */
		const ensureVisible = el => {
			if (!el || !scrollBox || !isOpen || !scrollOn) return
			if (!scrollBox.contains(el)) return
			const box = scrollBox.getBoundingClientRect()
			const r = el.getBoundingClientRect()
			const pad = 20
			if (r.bottom > box.bottom - pad) {
				scrollBox.scrollTop += r.bottom - box.bottom + pad + 12
			} else if (r.top < box.top + pad) {
				scrollBox.scrollTop -= box.top - r.top + pad
			}
		}
		const revealActive = () => {
			const el = document.activeElement
			if (el && el !== dialog && scrollBox && scrollBox.contains(el)) ensureVisible(el)
		}

		/* ---------- 05 · Уведомление ---------- */
		const showNotice = (text, tone) => {
			if (!notice) return
			notice.textContent = text
			notice.className = 'pt-auth__notice is-visible' + (tone ? ' is-' + tone : '')
			remeasure()
			settleScroll(520)
			requestAnimationFrame(() => ensureVisible(notice))
		}
		const hideNotice = () => {
			if (notice) notice.className = 'pt-auth__notice'
			remeasure()
			syncScroll()
		}

		/* ---------- 06 · Ошибки полей ---------- */
		const fieldOf = input => input.closest('.pt-auth__field')
		const setError = (input, msg) => {
			const field = fieldOf(input)
			if (!field) return
			const box = $('[data-error]', field)
			field.classList.add('is-invalid')
			field.classList.remove('is-valid')
			input.setAttribute('aria-invalid', 'true')
			if (box) {
				box.textContent = msg
				box.classList.add('is-visible')
			}
			remeasure()
			settleScroll(320)
		}
		const clearError = (input, markValid) => {
			const field = fieldOf(input)
			if (!field) return
			const box = $('[data-error]', field)
			field.classList.remove('is-invalid')
			if (markValid) field.classList.add('is-valid')
			else field.classList.remove('is-valid')
			input.removeAttribute('aria-invalid')
			if (box) {
				box.textContent = ''
				box.classList.remove('is-visible')
			}
			remeasure()
			settleScroll(320)
		}

		/* ---------- 07 · Правила ---------- */
		const rules = {
			login: {
				identifier: v => (v.trim() ? '' : 'Введите логин или email.'),
				password: v => (v ? '' : 'Введите пароль.'),
			},
			register: {
				firstName: v => (v.trim().length >= 2 ? '' : 'Укажите имя — минимум 2 символа.'),
				lastName: v => (v.trim().length >= 2 ? '' : 'Укажите фамилию — минимум 2 символа.'),
				middleName: v =>
					!v.trim() || v.trim().length >= 2
						? ''
						: 'Отчество слишком короткое — или оставьте поле пустым.',
				username: v =>
					LOGIN_RE.test(v.trim())
						? ''
						: 'Логин: 3–20 символов, начинается с буквы, латиница, цифры, . _ -',
				password: v => {
					if (v.length < 8) return 'Пароль должен содержать минимум 8 символов.'
					if (!/[a-zA-Zа-яА-ЯёЁ]/.test(v)) return 'Добавьте в пароль хотя бы одну букву.'
					if (!/\d/.test(v)) return 'Добавьте в пароль хотя бы одну цифру.'
					return ''
				},
				email: v =>
					EMAIL_RE.test(v.trim()) ? '' : 'Проверьте адрес почты: например, anya@mail.ru',
				consent: input => (input.checked ? '' : 'Нужно подтвердить согласие.'),
			},
		}

		const validateInput = (input, m) => {
			const rule = rules[m][input.name]
			if (!rule) return true
			const msg = input.type === 'checkbox' ? rule(input) : rule(input.value)
			if (msg) {
				setError(input, msg)
				return false
			}
			const filled = input.type === 'checkbox' ? input.checked : input.value.trim().length > 0
			clearError(input, filled && input.name !== 'middleName')
			return true
		}

		const validateForm = m => {
			const form = forms[m]
			let firstBad = null
			let ok = true
			Array.from(form.elements).forEach(input => {
				if (!input.name || !rules[m][input.name]) return
				const good = validateInput(input, m)
				if (!good) {
					ok = false
					if (!firstBad) firstBad = input
				}
			})
			if (firstBad) {
				firstBad.focus({ preventScroll: true })
				requestAnimationFrame(() => ensureVisible(firstBad.closest('.pt-auth__field') || firstBad))
			}
			return ok
		}

		/* ---------- 08 · Поля: поведение ---------- */
		Object.keys(forms).forEach(m => {
			const form = forms[m]
			Array.from(form.elements).forEach(input => {
				if (!input.name) return
				if (input.type === 'checkbox') {
					on(input, 'change', () => {
						if (fieldOf(input).classList.contains('is-invalid')) validateInput(input, m)
					})
					return
				}
				on(input, 'blur', () => {
					if (input.value.trim() || fieldOf(input).classList.contains('is-invalid'))
						validateInput(input, m)
				})
				on(input, 'input', () => {
					if (fieldOf(input).classList.contains('is-invalid')) validateInput(input, m)
					const clear = $('[data-clear]', fieldOf(input))
					if (clear) clear.hidden = !input.value
				})
			})
		})

		$$('[data-clear]').forEach(btn => {
			on(btn, 'click', () => {
				const input = $('input', btn.closest('.pt-auth__control'))
				if (!input) return
				input.value = ''
				btn.hidden = true
				clearError(input, false)
				input.focus()
			})
		})

		$$('[data-toggle-password]').forEach(btn => {
			on(btn, 'click', () => {
				const input = $('input', btn.closest('.pt-auth__control'))
				if (!input) return
				const show = input.type === 'password'
				input.type = show ? 'text' : 'password'
				btn.setAttribute('aria-pressed', String(show))
				btn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль')
				input.focus({ preventScroll: true })
				ensureVisible(input)
			})
		})

		if (dialog)
			on(dialog, 'focusin', e => {
				const el = e.target
				if (!el || el === dialog) return
				clearTimeout(focusTimer)
				ensureVisible(el)
				focusTimer = window.setTimeout(() => ensureVisible(el), coarse.matches ? 320 : 60)
			})

		/* Надёжность пароля */
		const regPass = $('#ptAuthRegPassword')
		const meter = $('[data-pt-auth-meter]')
		const reqList = $('[data-pt-auth-req]')
		if (regPass && meter && reqList) {
			const checks = {
				len: v => v.length >= 8,
				letter: v => /[a-zA-Zа-яА-ЯёЁ]/.test(v),
				digit: v => /\d/.test(v),
				special: v => /[^a-zA-Zа-яА-ЯёЁ0-9]/.test(v),
			}
			const update = () => {
				const v = regPass.value
				let score = 0
				Object.keys(checks).forEach(key => {
					const ok = checks[key](v)
					const li = reqList.querySelector('[data-req="' + key + '"]')
					if (li) li.classList.toggle('is-ok', ok)
					if (ok) score++
				})
				meter.dataset.score = v ? String(score) : '0'
			}
			on(regPass, 'input', update)
			update()
		}

		/* ---------- 09 · Переключение режимов ---------- */
		const setMode = (next, opts) => {
			const instant = opts && opts.instant
			if (!panels[next] || (next === mode && !instant)) return
			mode = next
			hideNotice()

			tabs.style.setProperty('--tab', next === 'login' ? '0' : '1')
			$$('[data-pt-auth-mode]', tabs).forEach(btn => {
				const active = btn.dataset.ptAuthMode === next
				btn.classList.toggle('is-active', active)
				btn.setAttribute('aria-selected', String(active))
				btn.tabIndex = active ? 0 : -1
			})

			Object.keys(panels).forEach(key => {
				const p = panels[key]
				const active = key === next
				p.classList.toggle('is-active', active)
				p.setAttribute('aria-hidden', String(!active))
				if ('inert' in HTMLElement.prototype) p.inert = !active
			})

			dialog.setAttribute('aria-labelledby', titles[next])
			resetScroll()
			remeasure()
			requestAnimationFrame(() => {
				remeasure()
				syncScroll()
				settleScroll(620)
				if (coarse.matches) dialog.focus({ preventScroll: true })
				else {
					const first = panels[mode].querySelector('input:not([type="checkbox"])')
					;(first || dialog).focus({ preventScroll: true })
				}
			})
		}

		$$('[data-pt-auth-mode]').forEach(btn => {
			on(btn, 'click', () => setMode(btn.dataset.ptAuthMode))
		})

		if (tabs)
			on(tabs, 'keydown', e => {
				if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
				e.preventDefault()
				const next = mode === 'login' ? 'register' : 'login'
				setMode(next)
				const btn = tabs.querySelector('[data-pt-auth-mode="' + next + '"]')
				if (btn) btn.focus()
			})

		/* ---------- 10 · Открытие / закрытие ---------- */
		const lockScroll = () => {
			const sbw = window.innerWidth - document.documentElement.clientWidth
			document.documentElement.style.setProperty('--pt-auth-sbw', sbw > 0 ? sbw + 'px' : '0px')
			document.documentElement.classList.add('pt-auth-open')
		}
		const unlockScroll = () => {
			document.documentElement.classList.remove('pt-auth-open')
			document.documentElement.style.removeProperty('--pt-auth-sbw')
		}

		const focusables = () => {
			const list = $$(
				'.pt-auth__top button, .pt-auth__panel.is-active input:not([disabled]), .pt-auth__panel.is-active button:not([disabled]):not([hidden]), .pt-auth__panel.is-active a[href], .pt-auth__notice a[href]',
			)
			return list.filter(el => !el.hidden && el.tabIndex !== -1 && el.getClientRects().length > 0)
		}

		const onKeydown = e => {
			if (!isOpen) return
			if (e.key === 'Escape') {
				e.preventDefault()
				close()
				return
			}
			if (e.key !== 'Tab') return
			const f = focusables()
			if (!f.length) return
			const first = f[0]
			const last = f[f.length - 1]
			if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
				e.preventDefault()
				last.focus()
				ensureVisible(last)
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault()
				first.focus()
				ensureVisible(first)
			}
		}

		const open = (nextMode, source) => {
			trigger = source || document.activeElement
			const mobileMenu = document.querySelector('.mobile-menu--open')
			if (mobileMenu) {
				mobileMenu.classList.remove('mobile-menu--open')
				const burger = document.querySelector('.burger[aria-expanded="true"]')
				if (burger) burger.setAttribute('aria-expanded', 'false')
			}
			syncViewport()
			lockScroll()
			root.classList.add('is-open')
			root.setAttribute('aria-hidden', 'false')
			isOpen = true
			hideNotice()
			resetScroll()
			setMode(nextMode === 'register' ? 'register' : 'login', { instant: true })
			requestAnimationFrame(() => {
				remeasure()
				settleScroll(620)
				if (coarse.matches) dialog.focus({ preventScroll: true })
				else {
					const first = panels[mode].querySelector('input:not([type="checkbox"])')
					;(first || dialog).focus({ preventScroll: true })
				}
			})
		}

		const close = () => {
			if (!isOpen) return
			isOpen = false
			root.classList.remove('is-open')
			root.setAttribute('aria-hidden', 'true')
			unlockScroll()
			clearTimeout(demoTimer)
			clearTimeout(focusTimer)
			setBusy(false)
			const back =
				trigger && document.contains(trigger) && trigger.getClientRects().length
					? trigger
					: document.querySelector('.burger') || document.querySelector('.header__actions .btn')
			if (back) back.focus({ preventScroll: true })
			trigger = null
		}

		on(document, 'keydown', onKeydown)
		$$('[data-pt-auth-close]').forEach(el => on(el, 'click', close))

		const onViewportChange = () => {
			if (!isOpen) return
			syncViewport()
			remeasure()
			syncScroll()
			settleScroll(360)
			requestAnimationFrame(revealActive)
		}
		if (vv) {
			on(vv, 'resize', onViewportChange)
			on(vv, 'scroll', onViewportChange)
		}
		on(window, 'resize', onViewportChange)
		on(window, 'orientationchange', () => {
			if (isOpen) window.setTimeout(onViewportChange, 180)
		})

		/* ---------- 11 · Отправка ---------- */
		const setBusy = v => {
			busy = v
			const form = forms[mode]
			const btn = form && form.querySelector('[data-pt-auth-submit]')
			const label = btn && btn.querySelector('[data-pt-auth-submit-label]')
			if (!btn) return
			btn.classList.toggle('is-busy', v)
			btn.disabled = v
			btn.setAttribute('aria-busy', String(v))
			if (label) {
				if (v) {
					btn.dataset.label = label.textContent
					label.textContent = 'Проверяем данные…'
				} else if (btn.dataset.label) {
					label.textContent = btn.dataset.label
				}
			}
		}

		const payloadOf = m => {
			const data = {}
			Array.from(forms[m].elements).forEach(el => {
				if (!el.name) return
				data[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim()
			})
			return data
		}

		Object.keys(forms).forEach(m => {
			on(forms[m], 'submit', async e => {
				e.preventDefault()
				if (busy) return
				hideNotice()
				if (!validateForm(m)) return

				const payload = payloadOf(m)
				setBusy(true)

				if (typeof CONFIG.handler === 'function') {
					try {
						await CONFIG.handler(m, payload)
						showNotice(m === 'login' ? 'Вход выполнен.' : 'Аккаунт создан.', 'ok')
					} catch (err) {
						showNotice(
							(err && err.message) || 'Не удалось отправить данные. Попробуйте ещё раз.',
							'err',
						)
					} finally {
						setBusy(false)
					}
					return
				}

				clearTimeout(demoTimer)
				demoTimer = window.setTimeout(
					() => {
						setBusy(false)
						showNotice(
							'Интерфейс готов к подключению серверной логики. Поля прошли клиентскую проверку — данные никуда не отправлялись и не сохранялись.',
						)
					},
					reduce.matches ? 0 : CONFIG.demoDelay,
				)
			})
		})

		const forgot = $('[data-pt-auth-forgot]')
		if (forgot)
			on(forgot, 'click', () => {
				showNotice('Восстановление пароля появится после подключения серверной логики.')
			})

		/* ---------- 12 · Ссылки на документы ---------- */
		const applyTerms = () => {
			const slot = $('[data-pt-auth-terms]')
			if (!slot) return
			if (CONFIG.termsUrl) {
				slot.innerHTML = ''
				const a = document.createElement('a')
				a.href = CONFIG.termsUrl
				a.target = '_blank'
				a.rel = 'noopener noreferrer'
				a.textContent = 'с условиями использования'
				slot.appendChild(a)
				if (CONFIG.privacyUrl) {
					const b = document.createElement('a')
					b.href = CONFIG.privacyUrl
					b.target = '_blank'
					b.rel = 'noopener noreferrer'
					b.textContent = ' и политикой конфиденциальности'
					slot.appendChild(b)
				}
				remeasure()
				settleScroll(320)
			}
		}
		applyTerms()

		/* ---------- 13 · Свечение кнопок: только если внешнего драйвера нет ---------- */
		const glowProbe = () => {
			const btn = root.querySelector('[data-btn]')
			const glow = btn && btn.querySelector('[data-glow]')
			if (!btn || !glow || coarse.matches || reduce.matches) return
			const before = glow.style.transform
			const rect = btn.getBoundingClientRect()
			btn.dispatchEvent(
				new MouseEvent('mousemove', {
					clientX: rect.left + rect.width * 0.8,
					clientY: rect.top + rect.height / 2,
					bubbles: true,
				}),
			)
			let frames = 0
			const check = () => {
				frames++
				if (glow.style.transform && glow.style.transform !== before) return
				if (frames < 3) {
					requestAnimationFrame(check)
					return
				}
				enableOwnGlow()
			}
			requestAnimationFrame(check)
		}

		const enableOwnGlow = () => {
			root.classList.add('pt-auth--own-glow')
			$$('[data-btn]').forEach(btn => {
				const wrap = btn.closest('.btn-wrap')
				const glow = btn.querySelector('[data-glow]')
				const haloA = wrap && wrap.querySelector('.btn-wrap__halo:not(.btn-wrap__halo--mirrored)')
				const haloB = wrap && wrap.querySelector('.btn-wrap__halo--mirrored')
				if (!glow) return
				let cur = 0,
					target = 0,
					raf = 0
				const tick = () => {
					cur += (target - cur) * 0.18
					btn.style.setProperty('--gx', cur.toFixed(2) + 'px')
					if (Math.abs(target - cur) > 0.3) raf = requestAnimationFrame(tick)
					else {
						raf = 0
						cur = target
						btn.style.setProperty('--gx', cur.toFixed(2) + 'px')
					}
				}
				const move = e => {
					const r = btn.getBoundingClientRect()
					if (!r.width) return
					const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
					const g = glow.offsetWidth || 240
					target = -(g / 2 + 12) + ratio * (r.width + 24)
					if (haloA) haloA.style.setProperty('--halo-a', ratio.toFixed(3))
					if (haloB) haloB.style.setProperty('--halo-b', (1 - ratio).toFixed(3))
					if (!raf) raf = requestAnimationFrame(tick)
				}
				on(btn, 'pointermove', move)
				on(btn, 'pointerenter', move)
				cleanups.push(() => {
					if (raf) cancelAnimationFrame(raf)
				})
			})
		}

		/* ---------- 14 · Подключение к кнопке «Войти» ---------- */
		const bindTriggers = () => {
			$$('[data-pt-auth-open]', document).forEach(el => {
				if (el.dataset.ptAuthBound) return
				el.dataset.ptAuthBound = '1'
				on(el, 'click', e => {
					e.preventDefault()
					open(el.dataset.ptAuthOpen === 'register' ? 'register' : 'login', el)
				})
			})

			const candidates = $$(
				'.header__actions a, .header__actions button, .mobile-menu__actions a, .mobile-menu__actions button',
				document,
			)
			candidates.forEach(el => {
				if (el.dataset.ptAuthBound) return
				if (el.hasAttribute('data-pt-auth-open')) return
				const text = (el.textContent || '').trim().toLowerCase()
				if (text !== 'войти' && text !== 'войти в аккаунт') return
				el.dataset.ptAuthBound = '1'
				on(el, 'click', e => {
					e.preventDefault()
					open('login', el)
				})
			})
		}
		bindTriggers()

		/* ---------- API ---------- */
		const destroy = () => {
			cleanups.forEach(fn => fn())
			clearTimeout(demoTimer)
			clearTimeout(focusTimer)
			if (scrollRaf) cancelAnimationFrame(scrollRaf)
			if (settleRaf) cancelAnimationFrame(settleRaf)
			unlockScroll()
			root.classList.remove('is-open', 'pt-auth--own-glow', 'pt-auth--vv')
			root.setAttribute('aria-hidden', 'true')
			delete root.dataset.ptAuthReady
		}

		syncViewport()
		measure()
		readScroll()
		glowProbe()

		return {
			open,
			close,
			setMode: m => setMode(m),
			setHandler: fn => {
				CONFIG.handler = typeof fn === 'function' ? fn : null
			},
			setTerms: (terms, privacy) => {
				CONFIG.termsUrl = terms || null
				CONFIG.privacyUrl = privacy || null
				applyTerms()
			},
			refreshTriggers: bindTriggers,
			destroy,
		}
	}

	return { init, config: CONFIG }
})()
;(() => {
	const root = document.querySelector('[data-pt-auth]')
	if (root) window.ptAuth = window.PTAuth.init(root)
})()
