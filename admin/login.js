const form = document.querySelector('form'),
  error = document.querySelector('#error')
const { username, password, confirm } = form.elements
const submit = form.querySelector('button')
submit.disabled = true
let first = false
function change() {
  first = true
  document.querySelector('h1').textContent = 'Yeni şifreni belirle'
  document.querySelector('#caption').textContent = 'Yeni şifre · En az 12 karakter'
  username.value = 'ozan'
  username.readOnly = true
  password.autocomplete = 'new-password'
  password.minLength = 12
  password.value = ''
  confirm.parentElement.hidden = false
  confirm.required = true
  submit.textContent = 'Şifreyi kaydet'
  password.focus()
}
form.querySelector('[type=checkbox]').onchange = (e) => {
  password.type = confirm.type = e.target.checked ? 'text' : 'password'
}
form.onsubmit = async (event) => {
  event.preventDefault()
  if (first && password.value !== confirm.value) {
    error.textContent = 'Şifreler eşleşmiyor.'
    return
  }
  submit.disabled = true
  error.textContent = ''
  try {
    const response = await fetch(first ? '/admin/password' : '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value.trim(), password: password.value }),
    })
    const data = await response.json()
    if (!response.ok) error.textContent = data.error
    else if (data.first) change()
    else location.replace('/admin')
  } catch {
    error.textContent = 'Sunucuya ulaşılamadı.'
  } finally {
    submit.disabled = false
  }
}
const state = await fetch('/admin/session').then((r) => r.json())
if (state.first) change()
else if (state.signed) location.replace('/admin')
submit.disabled = false
