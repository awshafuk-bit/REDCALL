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

  /* With JS on, show a short message under each field instead of the browser's bubble.
     Without JS the browser's own required-field checks still apply. */
  demoForm.noValidate = true
  const fields = [...demoForm.querySelectorAll('.field-input')]
  const showFieldState = (input) => {
    const message = document.getElementById(input.getAttribute('aria-describedby'))
    const bad = !input.checkValidity()
    input.classList.toggle('is-invalid', bad)
    input.setAttribute('aria-invalid', String(bad))
    if (message) message.hidden = !bad
    return !bad
  }
  fields.forEach((input) => {
    input.addEventListener('blur', () => {
      if (input.value.trim()) showFieldState(input)
    })
    input.addEventListener('input', () => {
      if (input.classList.contains('is-invalid')) showFieldState(input)
    })
  })

  demoForm.addEventListener('submit', async (event) => {
    checkContact()
    event.preventDefault()
    const firstBad = fields.find((input) => !showFieldState(input))
    if (firstBad) {
      fields.forEach(showFieldState)
      firstBad.focus()
      return
    }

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

/* Homepage film. It plays once and stops on its end card, where the film draws a "Request a
   demo" button; a real link is laid over that button so it works. Visitors who ask for reduced
   motion get the still poster and a play control, and no scroll animation. */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const heroVideo = document.querySelector('[data-hero-video]')
const soundButton = document.querySelector('[data-hero-sound]')
const replayButton = document.querySelector('[data-hero-replay]')
const filmCta = document.querySelector('[data-film-cta]')

/* Where each film draws its end-card button, as fractions of the frame (left, top, right, bottom),
   and when it appears. Measured from the files; update if the films change. */
const END_BUTTON = {
  desktop: [0.395, 0.695, 0.605, 0.8],
  mobile: [0.275, 0.548, 0.73, 0.62],
}
const END_BUTTON_FROM = 25.5

if (heroVideo) {
  const holdAt = Number(heroVideo.dataset.holdAt) || 0
  let held = false

  /* Portrait screens (phones, and tablets held upright) get the 9:16 film, everything else the
     16:9 one. Chosen here rather than with <source media>, and swapped when the screen rotates or
     is resized across the line. */
  const phone = window.matchMedia('(orientation: portrait)')
  const useSource = () => {
    const kind = phone.matches ? 'mobile' : 'desktop'
    if (heroVideo.dataset.kind === kind) return
    const wasPlaying = heroVideo.dataset.kind && !heroVideo.paused
    const wasHeld = held
    heroVideo.dataset.kind = kind
    heroVideo.poster = heroVideo.dataset[kind === 'mobile' ? 'posterMobile' : 'posterDesktop']
    heroVideo.src = heroVideo.dataset[kind === 'mobile' ? 'srcMobile' : 'srcDesktop']
    /* A film already stopped on its end card stays there in the new size, without autoplaying. */
    if (wasHeld) heroVideo.autoplay = false
    heroVideo.load()
    if (wasHeld) {
      heroVideo.addEventListener(
        'loadedmetadata',
        () => {
          heroVideo.currentTime = holdAt
          heroVideo.pause()
        },
        { once: true },
      )
    } else if (!reducedMotion || wasPlaying) {
      heroVideo.play().catch(() => {})
    }
  }

  /* Lay the link over the film's own button, wherever object-fit and object-position put it. */
  const placeCta = () => {
    if (!filmCta || !heroVideo.videoWidth) return
    const box = END_BUTTON[heroVideo.dataset.kind] || END_BUTTON.desktop
    const style = getComputedStyle(heroVideo)
    const cw = heroVideo.clientWidth
    const ch = heroVideo.clientHeight
    const scale = (style.objectFit === 'contain' ? Math.min : Math.max)(cw / heroVideo.videoWidth, ch / heroVideo.videoHeight)
    const w = heroVideo.videoWidth * scale
    const h = heroVideo.videoHeight * scale
    const [px, py] = style.objectPosition.split(' ').map((v) => parseFloat(v) / 100)
    const x = (cw - w) * (Number.isNaN(px) ? 0.5 : px)
    const y = (ch - h) * (Number.isNaN(py) ? 0.5 : py)
    filmCta.style.left = `${x + box[0] * w}px`
    filmCta.style.top = `${y + box[1] * h}px`
    filmCta.style.width = `${(box[2] - box[0]) * w}px`
    filmCta.style.height = `${(box[3] - box[1]) * h}px`
  }
  const setCtaLive = (live) => {
    if (!filmCta) return
    filmCta.classList.toggle('is-live', live)
    filmCta.tabIndex = live ? 0 : -1
    filmCta.setAttribute('aria-hidden', String(!live))
  }

  heroVideo.addEventListener('timeupdate', () => {
    const t = heroVideo.currentTime
    setCtaLive(t >= END_BUTTON_FROM)
    /* The file fades to black at the very end, so stop on the lit end card and stay there. */
    if (!held && holdAt && t >= holdAt) {
      held = true
      heroVideo.pause()
    }
  })
  heroVideo.addEventListener('loadedmetadata', placeCta)
  window.addEventListener('resize', placeCta)

  const restart = () => {
    held = false
    setCtaLive(false)
    heroVideo.currentTime = 0
    heroVideo.play().catch(() => {})
  }

  if (reducedMotion) {
    heroVideo.removeAttribute('autoplay')
    heroVideo.autoplay = false
    heroVideo.controls = true
  }
  useSource()
  phone.addEventListener('change', () => {
    useSource()
    placeCta()
  })

  if (!reducedMotion) {
    /* Sound starts off. The icon shows the current state and swaps when it changes. Turning sound
       on after the film has stopped plays it again from the start. */
    if (soundButton) {
      const showState = () => {
        const muted = heroVideo.muted
        soundButton.dataset.muted = String(muted)
        soundButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off')
      }
      soundButton.addEventListener('click', () => {
        heroVideo.muted = !heroVideo.muted
        if (!heroVideo.muted && (held || heroVideo.ended)) restart()
        else if (heroVideo.paused) heroVideo.play().catch(() => {})
      })
      heroVideo.addEventListener('volumechange', showState)
      showState()
      soundButton.hidden = false
    }
    if (replayButton) {
      replayButton.addEventListener('click', restart)
      replayButton.hidden = false
    }
  }
}

/* Only blocks that start below the screen are hidden and faded in. Anything already in view
   stays visible, so content never depends on the observer firing. */
if (!reducedMotion && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        // Show it once it comes into view, or straight away if the page jumped past it.
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    },
    { threshold: 0, rootMargin: '0px 0px -5% 0px' },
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

// How It Works animations: play only while on screen.
const demos = document.querySelectorAll('.demo, .chat-demo')
if (demos.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle('is-playing', e.isIntersecting)),
    { threshold: 0.25 },
  )
  demos.forEach((d) => io.observe(d))
} else {
  demos.forEach((d) => d.classList.add('is-playing'))
}
