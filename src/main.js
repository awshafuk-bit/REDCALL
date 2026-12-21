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

/* Homepage motion. Visitors who ask for reduced motion get a still poster with play controls,
   and no scroll animation. */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const heroVideo = document.querySelector('[data-hero-video]')

/* The file fades to black at the very end, so stop on the lit end card and stay there. */
let heroHeld = false
if (heroVideo) {
  const holdAt = Number(heroVideo.dataset.holdAt)
  heroVideo.addEventListener('timeupdate', () => {
    if (heroHeld || !holdAt || heroVideo.currentTime < holdAt) return
    heroHeld = true
    heroVideo.pause()
  })
}

/* Sound: browsers only allow it to start by itself for some visitors. Try with sound, fall
   back to muted, and let the button turn it on or off. */
const soundButton = document.querySelector('[data-hero-sound]')
const replayButton = document.querySelector('[data-hero-replay]')
if (heroVideo && soundButton && replayButton) {
  const restart = () => {
    heroHeld = false
    heroVideo.currentTime = 0
    heroVideo.play()
  }
  const showState = () => {
    const muted = heroVideo.muted
    soundButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute')
    soundButton.querySelector('[data-icon="muted"]').toggleAttribute('hidden', !muted)
    soundButton.querySelector('[data-icon="on"]').toggleAttribute('hidden', muted)
  }
  heroVideo.addEventListener('volumechange', showState)
  soundButton.addEventListener('click', () => {
    heroVideo.muted = !heroVideo.muted
    if (!heroVideo.muted && (heroHeld || heroVideo.ended)) restart()
  })
  replayButton.addEventListener('click', restart)
  soundButton.hidden = false
  replayButton.hidden = false

  if (!reducedMotion) {
    heroVideo.muted = false
    heroVideo.play().catch(() => {
      heroVideo.muted = true
      heroVideo.play().catch(() => {})
    })
  }
  showState()
}

if (heroVideo && reducedMotion) {
  heroVideo.removeAttribute('autoplay')
  heroVideo.controls = true
  heroVideo.load()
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

/* The header is clear over the homepage film and turns to glass once the page scrolls. */
const siteHeader = document.querySelector('.site-header')
if (siteHeader) {
  const onScroll = () => siteHeader.classList.toggle('is-scrolled', window.scrollY > 24)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
}

/* Marks the closing card so small screens can enlarge it. Change the time with the film. */
if (heroVideo) {
  const markEndCard = () => heroVideo.classList.toggle('on-end-card', heroVideo.currentTime >= 24.5)
  heroVideo.addEventListener('timeupdate', markEndCard)
  heroVideo.addEventListener('seeked', markEndCard)
}
