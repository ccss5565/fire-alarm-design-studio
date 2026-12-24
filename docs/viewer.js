'use strict'

const byId = id => document.getElementById(id)
const pick = byId('pick')
const stage = byId('stage')
const page = byId('page')
const detailImages = {
  key: 'FA-5 · North wing key plan',
  device: 'FA-5 · Device labels',
  route: 'FA-5 · Notification circuit',
  riser: 'FA-18 · Power supplies',
  scale: 'FA-5 · Title and graphic scale',
  branding: 'FA-01 · Studio sample logo'
}
const zoomSteps = [1, 1.5, 2, 3, 4]
let zoom = 0

function setZoom(step, event) {
  const box = stage.getBoundingClientRect()
  const x = event ? event.clientX - box.left : stage.clientWidth / 2
  const y = event ? event.clientY - box.top : stage.clientHeight / 2
  const ratio = zoomSteps[step] / zoomSteps[zoom]
  zoom = step
  page.style.width = zoomSteps[zoom] * 100 + '%'
  stage.classList.toggle('enlarged', zoom !== 0)
  stage.scrollLeft = (stage.scrollLeft + x) * ratio - x
  stage.scrollTop = (stage.scrollTop + y) * ratio - y
  byId('fit').textContent = zoom ? zoomSteps[zoom] * 100 + '%' : 'Fit'
  byId('less').disabled = zoom === 0
  byId('more').disabled = zoom === zoomSteps.length - 1
}

function display(number) {
  if (!Number.isInteger(number) || number < 1 || number > pick.options.length) return
  pick.value = number
  const option = pick.selectedOptions[0]
  const name = option.dataset.title
  const padded = String(number).padStart(2, '0')
  const category = number === 1 ? 'schedule' : number === 18 ? 'riser' :
    [2, 8, 13].includes(number) ? 'overview' : 'area plan'
  byId('back').disabled = number === 1
  byId('next').disabled = number === pick.options.length
  byId('count').textContent = padded + ' / 18'
  byId('open').href = 'reference.pdf#page=' + number
  byId('place').textContent = name
  byId('id').textContent = 'FA-' + number + '  /  ' + category
  page.alt = option.textContent
  page.src = 'sheets/fa-' + padded + '.png'
  const notes = {
    schedule: 'Start with the equipment schedule. Match the symbols to the floor plans using the sheet index on the right.',
    overview: 'The overall plan brings the wings together. Select an area sheet to inspect individual rooms and circuit labels.',
    riser: 'Follow the vertical connections between floors. Each group shows devices and the associated power supplies.',
    'area plan': 'Use the key plan in the upper right to locate this area. Zoom in to see how devices and circuit labels relate to individual rooms.'
  }
  byId('note').textContent = number === 5
    ? 'Find the shaded north wing on the key plan, then follow the red and blue paths through the rooms.'
    : notes[category]
  const detail = number === 18 ? 'riser' : 'key'
  const locator = byId('locator')
  locator.hidden = number !== 5 && number !== 18
  locator.dataset.detail = detail
  locator.querySelector('img').src = 'details/' + detail + '.png'
  locator.querySelector('img').alt = detailImages[detail]
  setZoom(0)
}
function changeSheet(n) {
  if (n < 1 || n > pick.options.length) return
  display(n)
  history.replaceState(null, '', '#fa-' + n)
}
function followLink() {
  const match = /^#fa-(\d+)$/.exec(location.hash)
  if (match) {
    display(Number(match[1]))
    document.querySelector('.viewer').scrollIntoView({ block: 'start' })
  }
}
byId('back').onclick = () => changeSheet(Number(pick.value) - 1)
byId('next').onclick = () => changeSheet(Number(pick.value) + 1)
pick.onchange = () => changeSheet(Number(pick.value))
byId('more').onclick = () => setZoom(zoom + 1)
byId('less').onclick = () => setZoom(zoom - 1)
byId('fit').onclick = () => setZoom(0)
stage.onkeydown = event => {
  if (event.key === 'Escape') setZoom(0)
  if (zoom || !['ArrowLeft','ArrowRight'].includes(event.key)) return
  event.preventDefault()
  changeSheet(Number(pick.value) + (event.key === 'ArrowLeft' ? -1 : 1))
}
let drag
stage.onpointerdown = e => {
  if (e.button !== 0 || !e.isPrimary || e.pointerType === 'touch') return
  drag = { x:e.clientX, y:e.clientY, top:stage.scrollTop, left:stage.scrollLeft, moved:false }
  stage.setPointerCapture(e.pointerId)
}
stage.onpointermove = e => {
  if (!drag || !e.isPrimary || !zoom) return
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true
  stage.classList.toggle('moving', drag.moved)
  stage.scrollLeft = drag.left + drag.x - e.clientX
  stage.scrollTop = drag.top + drag.y - e.clientY
}
stage.onpointerup = e => {
  if (drag && !drag.moved && e.isPrimary) setZoom(zoom === 0 ? 2 : 0, e)
  drag = null
  stage.classList.remove('moving')
}
stage.onpointercancel = () => { drag = null; stage.classList.remove('moving') }
page.onclick = e => { if (e.pointerType === 'touch') setZoom(zoom ? 0 : 2, e) }
document.querySelectorAll('.shortcuts a').forEach(link => link.onclick = e => {
  e.preventDefault()
  changeSheet(Number(link.hash.slice(4)))
  followLink()
})
window.addEventListener('hashchange', followLink)
display(5)
followLink()

const modal = byId('detailView')
document.querySelectorAll('[data-detail]').forEach(button => button.onclick = () => {
  const detail = button.dataset.detail
  byId('detailTitle').textContent = detailImages[detail]
  byId('detailImage').src = 'details/' + detail + '.png'
  byId('detailImage').alt = button.querySelector('img').alt
  modal.showModal()
})
byId('close').onclick = () => modal.close()
modal.onclick = e => { if (e.target === modal) modal.close() }

const rows = Array.from(document.querySelectorAll('tbody tr'))
function filterRows() {
  const term = byId('query').value.trim().toLowerCase()
  const kind = byId('filter').value
  let count = 0
  rows.forEach(row => {
    const text = (row.dataset.mark + ' ' + row.cells[2].textContent).toLowerCase()
    row.hidden = (kind && row.dataset.kind !== kind) || !text.includes(term)
    if (!row.hidden) count++
  })
  byId('found').textContent = count + (count === 1 ? ' symbol' : ' symbols')
  byId('empty').hidden = count !== 0
}
byId('query').oninput = filterRows
byId('filter').onchange = filterRows
byId('reset').onclick = () => {
  byId('query').value = ''
  byId('filter').value = ''
  filterRows()
  byId('query').focus()
}
filterRows()
