// In-memory demo. Stock is reserved when a new order is created.
const board = document.querySelector('#flow')
const get = id => board.querySelector('#'+id)
const labels = JSON.parse(board.dataset.labels)
const products = [...get('item').options].map(option => option.text)
const prices = [42, 75, 120]
const money = n => new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n)
let orders, stock
function resetFlow(){
  orders = [[0,2,0],[1,1,1],[2,3,2],[0,4,2]]
  stock = [12,7,3]
  get('item').selectedIndex = 0
  get('qty').value = 1
  renderFlow()
}
function renderFlow(){
  const item = get('item').selectedIndex
  get('qty').max = stock[item]
  get('available').textContent = stock[item]+' × '+money(prices[item])
  get('create').disabled = !stock[item]
  get('qty').disabled = !stock[item]
  get('count').textContent = orders.filter(o=>o[2]!==2).length
  get('amount').textContent = money(orders.reduce((sum,[i,n,s])=>sum+(s===2?n*prices[i]:0),0))
  get('stock').replaceChildren(...stock.map((n,i)=>{
    const line = document.createElement('div')
    const meter = document.createElement('progress')
    meter.max = [12,7,3][i]
    meter.value = n
    meter.setAttribute('aria-label',products[i])
    line.append(products[i]+' · '+n,meter)
    return line
  }))
  get('orders').replaceChildren(...orders.map(([i,n,s],id)=>{
    const row = document.createElement('div')
    row.className='order'
    const title=document.createElement('strong')
    title.textContent=products[i]+' × '+n
    const action=document.createElement('button')
    action.type='button'
    action.textContent=labels[3+s]
    action.disabled=s===2
    action.setAttribute('aria-label',labels[3+s]+' '+(101+id))
    action.onclick=()=>{
      orders[id][2]++
      renderFlow()
      const buttons=get('orders').querySelectorAll('button')
      const target=buttons[orders.length-1-id]
      ;(target.disabled ? get('item') : target).focus({preventScroll:true})
    }
    const status=document.createElement('span')
    status.textContent=labels[s]
    row.append('#'+(101+id),title,money(n*prices[i]),status,action)
    return row
  }).reverse())
}
get('item').onchange=()=>{get('qty').value=1;renderFlow()}
get('entry').onsubmit=e=>{
  e.preventDefault()
  const i=get('item').selectedIndex,n=get('qty').valueAsNumber
  if(!Number.isInteger(n)||n<1||n>stock[i])return
  stock[i]-=n
  orders.push([i,n,0])
  get('qty').value=1
  renderFlow()
}
get('restart').onclick=resetFlow
resetFlow()
