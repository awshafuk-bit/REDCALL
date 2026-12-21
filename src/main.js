const navToggle = document.querySelector('[data-nav-toggle]')
const nav = document.querySelector('[data-nav-menu]')

if (navToggle && nav) {
  navToggle.addEventListener('click', () => {
    const isOpen = nav.getAttribute('data-open') === 'true'
    nav.setAttribute('data-open', String(!isOpen))
    navToggle.setAttribute('aria-expanded', String(!isOpen))
  })
}

/* Demo form: post in the background and confirm in place, so the visitor stays on the page.
   Without JS the form still submits normally to the same endpoint. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const CONTACT_MESSAGE =
  'Enter a valid email address or mobile number. International numbers need the country code, for example +44 7700 900123.'

/* The contact field takes an email OR a mobile number. Returns 'email', 'mobile' or null. */
function classifyContact(raw) {
  const value = raw.trim()
  if (value.includes('@')) return EMAIL_RE.test(value) ? 'email' : null
  const digits = value.replace(/[\s().-]/g, '')
  return /^\+?\d{7,15}$/.test(digits) ? 'mobile' : null
}

const demoForm = document.querySelector('[data-demo-form]')
if (demoForm) {
  const shell = document.querySelector('[data-form-shell]')
  const success = document.querySelector('[data-form-success]')
  const error = demoForm.querySelector('[data-form-error]')
  const submit = demoForm.querySelector('[data-form-submit]')
  const contact = demoForm.querySelector('[data-contact-input]')
  const submitLabel = submit.textContent

  const checkContact = () => {
    contact.setCustomValidity(classifyContact(contact.value) ? '' : CONTACT_MESSAGE)
  }
  contact.addEventListener('input', checkContact)
  checkContact()

  demoForm.addEventListener('submit', async (event) => {
    checkContact()
    if (!demoForm.checkValidity()) return

    event.preventDefault()
    error.hidden = true
    submit.disabled = true
    submit.textContent = 'Sending...'

    const body = new FormData(demoForm)
    const kind = classifyContact(contact.value)
    body.set('contact', contact.value.trim())
    body.set('contact_type', kind)
    /* FormSubmit uses a field named "email" as the reply-to address. */
    if (kind === 'email') body.set('email', contact.value.trim())

    try {
      const response = await fetch(demoForm.action.replace('/formsubmit.co/', '/formsubmit.co/ajax/'), {
        method: 'POST',
        body,
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) throw new Error(`Request failed with ${response.status}`)
      /* FormSubmit can answer 200 with success:"false" (for example an unactivated address). */
      const result = await response.json().catch(() => ({}))
      if (result.success === false || result.success === 'false') {
        throw new Error(result.message || 'FormSubmit rejected the submission')
      }

      shell.hidden = true
      success.hidden = false
      success.focus()
    } catch {
      error.hidden = false
      submit.disabled = false
      submit.textContent = submitLabel
    }
  })
}

/* Homepage film. Visitors who ask for reduced motion get the still poster and a play control,
   and no scroll animation. */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const heroVideo = document.querySelector('[data-hero-video]')
const soundButton = document.querySelector('[data-hero-sound]')

if (heroVideo) {
  /* Portrait screens (phones, and tablets held upright) get the 9:16 film, everything else the
     16:9 one, so cover never trims the captions much. Chosen here rather than with
     <source media>, and swapped when the screen rotates or is resized across the line. */
  const phone = window.matchMedia('(orientation: portrait)')
  const useSource = () => {
    const kind = phone.matches ? 'mobile' : 'desktop'
    const src = heroVideo.dataset[`src${kind === 'mobile' ? 'Mobile' : 'Desktop'}`]
    const poster = heroVideo.dataset[`poster${kind === 'mobile' ? 'Mobile' : 'Desktop'}`]
    if (heroVideo.dataset.kind === kind) return
    const wasPlaying = heroVideo.dataset.kind && !heroVideo.paused
    heroVideo.dataset.kind = kind
    heroVideo.poster = poster
    heroVideo.src = src
    heroVideo.load()
    if (!reducedMotion || wasPlaying) heroVideo.play().catch(() => {})
  }

  if (reducedMotion) {
    heroVideo.removeAttribute('autoplay')
    heroVideo.autoplay = false
    heroVideo.controls = true
  }
  useSource()
  phone.addEventListener('change', useSource)

  /* Sound starts off. The icon shows the current state and swaps when it changes. */
  if (soundButton && !reducedMotion) {
    const showState = () => {
      const muted = heroVideo.muted
      soundButton.dataset.muted = String(muted)
      soundButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off')
    }
    soundButton.addEventListener('click', () => {
      heroVideo.muted = !heroVideo.muted
      if (heroVideo.paused) heroVideo.play().catch(() => {})
    })
    heroVideo.addEventListener('volumechange', showState)
    showState()
    soundButton.hidden = false
  }
}

/* Only blocks that start below the screen are hidden and faded in. Anything already in view
   stays visible, so content never depends on the observer firing. */
if (!reducedMotion && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    },
    { threshold: 0.05 },
  )
  document.querySelectorAll('.reveal').forEach((item) => {
    if (item.getBoundingClientRect().top < window.innerHeight) return
    item.classList.add('will-reveal')
    observer.observe(item)
  })
}

/* FAQ accordion. Each question is a button with aria-expanded; answers start closed once this
   runs, so without JavaScript every answer is simply visible. */
document.querySelectorAll('[data-faq-toggle]').forEach((button) => {
  const panel = document.getElementById(button.getAttribute('aria-controls'))
  if (!panel) return
  const set = (open) => {
    button.setAttribute('aria-expanded', String(open))
    panel.dataset.collapsed = String(!open)
  }
  set(false)
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'))
})

/* Homepage: the nav is clear over the film and turns solid once the page scrolls past it. */
const homeHeader = document.querySelector('.home .site-header')
if (homeHeader) {
  const onScroll = () =>
    homeHeader.classList.toggle('is-scrolled', window.scrollY > window.innerHeight - homeHeader.offsetHeight)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  onScroll()
}
