{
  const dialog = document.querySelector('dialog')
  const film = dialog.querySelector('video')
  document.querySelector('[data-film]').onclick = () => {
    dialog.showModal()
    film.play().catch(() => {}) // Native controls remain available
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  dialog.onclose = () => film.pause()
}

{
  const trial = document.querySelector('#trial')
  const frame = trial.querySelector('iframe')
  const contact = document.querySelector('#contact')
  const brief = contact.querySelector('textarea')
  const service = contact.querySelector('select')
  let currentCard, suggested = ''
  function prepare(card) {
    const url = new URL(card.querySelector('a:last-child').href)
    service.selectedIndex = Number(url.searchParams.get('service'))
    if (!brief.value.trim() || brief.value === suggested) {
      suggested = brief.value = card.dataset.request
    }
    brief.dispatchEvent(new Event('input', { bubbles: true }))
    contact.scrollIntoView()
    contact.querySelector('input[required]').focus({ preventScroll: true })
  }
  function plainClick(event) {
    return !(event.ctrlKey || event.shiftKey || event.altKey || event.metaKey)
  }
  for (const card of document.querySelectorAll('.industry-grid article')) {
    const links = [...card.querySelectorAll('a')]
    const quote = links.at(-1)
    const demo = links.length > 1 ? links[0] : null
    if (!quote) continue
    quote.onclick = event => {
      if (!plainClick(event)) return
      event.preventDefault()
      prepare(card)
    }
    if (!demo) continue
    const preview = new URL(demo.href)
    if (!preview.pathname.endsWith('demo.html')) continue
    preview.searchParams.set('preview', '1')
    demo.onclick = event => {
      if (!plainClick(event)) return
      event.preventDefault()
      currentCard = card
      frame.title = trial.querySelector('strong').textContent = card.querySelector('h3').textContent
      frame.src = preview.href
      trial.showModal()
    }
  }
  trial.querySelector('button').onclick = () => trial.close()
  trial.querySelector('a').onclick = event => {
    event.preventDefault()
    trial.close()
    prepare(currentCard)
  }
  trial.onclose = () => frame.removeAttribute('src')
}
