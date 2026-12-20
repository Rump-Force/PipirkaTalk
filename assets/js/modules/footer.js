window.PTFooter = (() => {
	'use strict'

	const CONFIG = {
		year: 'auto', // 'auto' или конкретный год, напр. 2027
		copyright: '© {year} PipirkaTalk. Все права защищены',
		tagline: 'Создано для общения',
		links: {
			home: '#home',
			features: '#features',
			about: '#about',
			contacts: null,
			personal: null,
			voice: null,
			friends: null,
			groups: null,
			terms: null,
			privacy: null,
			rules: null,
		},
		socials: {
			telegram: null,
			instagram: null,
			youtube: null,
			x: null,
		},
	}

	const init = root => {
		if (!root || root.dataset.ptFooterReady) return null
		root.dataset.ptFooterReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const note = root.querySelector('[data-pt-note]')
		const copyEl = root.querySelector('[data-pt-copy]')
		const taglineEl = root.querySelector('[data-pt-tagline]')
		let noteTimer = 0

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
				{ threshold: 0.1 },
			)
			io.observe(root)
			cleanups.push(() => io.disconnect())
		} else {
			root.classList.add('is-inview')
		}

		/* ---------- 02 · Копирайт и подпись ---------- */
		const renderCopy = () => {
			const year = CONFIG.year === 'auto' ? new Date().getFullYear() : CONFIG.year
			if (copyEl) copyEl.textContent = CONFIG.copyright.replace('{year}', year)
			if (taglineEl) {
				const pulse = taglineEl.querySelector('.pt-footer__pulse')
				taglineEl.textContent = CONFIG.tagline
				if (pulse) taglineEl.prepend(pulse)
			}
		}
		renderCopy()

		/* ---------- 03 · Подключение ссылок ---------- */
		const showNote = msg => {
			if (!note) return
			note.textContent = msg
			note.classList.add('is-visible')
			clearTimeout(noteTimer)
			noteTimer = setTimeout(() => note.classList.remove('is-visible'), 2600)
		}

		const applyHref = (el, url, external) => {
			if (url) {
				el.setAttribute('href', url)
				el.removeAttribute('aria-disabled')
				el.removeAttribute('tabindex')
				if (external && !url.startsWith('#')) {
					el.setAttribute('target', '_blank')
					el.setAttribute('rel', 'noopener noreferrer')
				}
			} else {
				el.removeAttribute('href')
				el.removeAttribute('target')
				el.removeAttribute('rel')
				el.setAttribute('aria-disabled', 'true')
				el.setAttribute('tabindex', '0')
			}
		}

		const applyLinks = () => {
			root
				.querySelectorAll('[data-pt-link]')
				.forEach(el => applyHref(el, CONFIG.links[el.dataset.ptLink], false))
		}
		const applySocials = () => {
			root
				.querySelectorAll('[data-pt-social]')
				.forEach(el => applyHref(el, CONFIG.socials[el.dataset.ptSocial], true))
		}
		applyLinks()
		applySocials()

		/* ---------- 04 · Поведение ссылок ---------- */
		const headerOffset = () => {
			const header = document.querySelector('.pt-header')
			return (header ? header.getBoundingClientRect().height : 72) + 20
		}

		const handleActivate = el => {
			const isSocial = el.hasAttribute('data-pt-social')
			const url = el.getAttribute('href')

			if (!url) {
				showNote(isSocial ? 'Соцсеть пока не подключена' : 'Раздел пока не подключён')
				return
			}
			if (url.startsWith('#')) {
				const target = document.querySelector(url)
				if (!target) {
					showNote('Раздел пока не подключён')
					return
				}
				const top = target.getBoundingClientRect().top + window.scrollY - headerOffset()
				window.scrollTo({ top: Math.max(0, top), behavior: reduce.matches ? 'auto' : 'smooth' })
			}
		}

		const interactive = Array.from(root.querySelectorAll('[data-pt-link], [data-pt-social]'))
		interactive.forEach(el => {
			on(el, 'click', e => {
				const url = el.getAttribute('href')
				if (!url || url.startsWith('#')) e.preventDefault()
				handleActivate(el)
			})
			on(el, 'keydown', e => {
				if (el.getAttribute('href')) return
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					handleActivate(el)
				}
			})
		})

		/* ---------- API ---------- */
		const setLinks = map => {
			Object.assign(CONFIG.links, map || {})
			applyLinks()
		}
		const setSocials = map => {
			Object.assign(CONFIG.socials, map || {})
			applySocials()
		}
		const setCopy = map => {
			Object.assign(CONFIG, map || {})
			renderCopy()
		}

		const destroy = () => {
			cleanups.forEach(fn => fn())
			clearTimeout(noteTimer)
			root.classList.remove('is-armed', 'is-inview')
			if (note) note.classList.remove('is-visible')
			delete root.dataset.ptFooterReady
		}

		return { destroy, setLinks, setSocials, setCopy }
	}

	return { init, config: CONFIG }
})()

/* Автоинициализация (defer — DOM готов) */
;(() => {
	const root = document.querySelector('[data-pt-footer]')
	if (root) window.ptFooter = window.PTFooter.init(root)
})()
