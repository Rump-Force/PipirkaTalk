/* ==========================================================================
   Страница «Контакты» — форма обратной связи «Написать автору».
   Клиентская проверка, состояния отправки и готовый хук для серверной логики.
   ========================================================================== */
window.PTFeedback = (() => {
	'use strict'

	const CONFIG = {
		handler: null,
		delay: 450,
	}

	const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

	const init = root => {
		if (!root || root.dataset.ptFeedbackReady) return null
		root.dataset.ptFeedbackReady = '1'

		const cleanups = []
		const on = (target, event, handler, opts) => {
			target.addEventListener(event, handler, opts)
			cleanups.push(() => target.removeEventListener(event, handler, opts))
		}
		const $ = (selector, ctx = root) => ctx.querySelector(selector)
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

		const form = $('[data-pt-feedback-form]')
		const notice = $('[data-pt-feedback-notice]')
		const submitBtn = form && $('[data-pt-feedback-submit]', form)
		const submitLabel = submitBtn && $('[data-pt-feedback-submit-label]', submitBtn)

		if (!form) return null

		let busy = false
		let demoTimer = 0

		const fieldOf = input => input.closest('[data-field]')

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
		}

		const clearError = (input, markValid) => {
			const field = fieldOf(input)
			if (!field) return
			const box = $('[data-error]', field)
			field.classList.remove('is-invalid')
			field.classList.toggle('is-valid', !!markValid)
			input.removeAttribute('aria-invalid')
			if (box) {
				box.textContent = ''
				box.classList.remove('is-visible')
			}
		}

		const rules = {
			name: v =>
				v.trim().length >= 2 ? '' : 'Укажите имя — минимум 2 символа.',
			email: v =>
				EMAIL_RE.test(v.trim()) ? '' : 'Проверьте адрес почты: например, anya@mail.ru',
			topic: v => (v.trim() ? '' : 'Выберите тему обращения.'),
			message: v => {
				const text = v.trim()
				if (text.length < 10) return 'Опишите подробнее — минимум 10 символов.'
				if (text.length > 4000) return 'Слишком длинное сообщение — до 4000 символов.'
				return ''
			},
		}

		const validateInput = input => {
			const rule = rules[input.name]
			if (!rule) return true
			const msg = rule(input.value)
			if (msg) {
				setError(input, msg)
				return false
			}
			clearError(input, input.value.trim().length > 0)
			return true
		}

		const validateForm = () => {
			let firstBad = null
			let ok = true
			Array.from(form.elements).forEach(input => {
				if (!input.name || !rules[input.name]) return
				const good = validateInput(input)
				if (!good) {
					ok = false
					if (!firstBad) firstBad = input
				}
			})
			if (firstBad) firstBad.focus({ preventScroll: true })
			return ok
		}

		Array.from(form.elements).forEach(input => {
			if (!input.name || !rules[input.name]) return
			on(input, 'blur', () => {
				if (input.value.trim() || fieldOf(input).classList.contains('is-invalid')) {
					validateInput(input)
				}
			})
			on(input, 'input', () => {
				if (fieldOf(input).classList.contains('is-invalid')) validateInput(input)
			})
			if (input.tagName === 'SELECT') {
				on(input, 'change', () => validateInput(input))
			}
		})

		const hideNotice = () => {
			if (notice) notice.className = 'pt-auth__notice'
		}

		const showNotice = (text, tone) => {
			if (!notice) return
			notice.textContent = text
			notice.className = 'pt-auth__notice is-visible' + (tone ? ' is-' + tone : '')
			requestAnimationFrame(() => {
				notice.scrollIntoView({
					block: 'nearest',
					behavior: reduce.matches ? 'auto' : 'smooth',
				})
			})
		}

		const setBusy = v => {
			busy = v
			if (!submitBtn) return
			submitBtn.classList.toggle('is-busy', v)
			submitBtn.disabled = v
			submitBtn.setAttribute('aria-busy', String(v))
			if (submitLabel) {
				if (v) {
					submitBtn.dataset.label = submitLabel.textContent
					submitLabel.textContent = 'Отправляем…'
				} else if (submitBtn.dataset.label) {
					submitLabel.textContent = submitBtn.dataset.label
				}
			}
		}

		const payloadOf = () => {
			const data = {}
			Array.from(form.elements).forEach(el => {
				if (!el.name) return
				data[el.name] = el.value.trim()
			})
			return data
		}

		const resetFormState = () => {
			Array.from(form.elements).forEach(input => {
				if (input.name) clearError(input, false)
			})
		}

		on(form, 'submit', async e => {
			e.preventDefault()
			if (busy) return
			hideNotice()
			if (!validateForm()) return

			const payload = payloadOf()
			setBusy(true)

			if (typeof CONFIG.handler === 'function') {
				try {
					await CONFIG.handler(payload)
					setBusy(false)
					form.reset()
					resetFormState()
					showNotice('Спасибо! Сообщение отправлено автору PipirkaTalk.', 'ok')
				} catch (err) {
					setBusy(false)
					showNotice(
						(err && err.message) || 'Не удалось отправить сообщение. Попробуйте ещё раз.',
						'err',
					)
				}
				return
			}

			clearTimeout(demoTimer)
			demoTimer = window.setTimeout(
				() => {
					setBusy(false)
					showNotice(
						'Спасибо! Сообщение прошло проверку. Отправка на сервер ещё не подключена — данные никуда не отправлялись.',
						'ok',
					)
				},
				reduce.matches ? 0 : CONFIG.delay,
			)
		})

		const destroy = () => {
			cleanups.forEach(fn => fn())
			clearTimeout(demoTimer)
			setBusy(false)
			hideNotice()
			delete root.dataset.ptFeedbackReady
		}

		return {
			destroy,
			setHandler: fn => {
				CONFIG.handler = typeof fn === 'function' ? fn : null
			},
			refresh: () => Array.from(form.elements).forEach(input => {
				if (input.name && input.value.trim()) validateInput(input)
			}),
		}
	}

	return { init, config: CONFIG }
})()

;(() => {
	const root = document.querySelector('[data-pt-feedback]')
	if (root) window.ptFeedback = window.PTFeedback.init(root)
})()
