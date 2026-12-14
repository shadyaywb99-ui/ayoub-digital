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
