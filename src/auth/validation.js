// Простая проверка формы до запроса в Firebase. Firebase всё равно проверит ещё раз.
export function validateSignup({ email, password, confirm }) {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Укажи корректный email.";
  if (password.length < 8) return "Пароль должен быть не короче 8 символов.";
  if (!/\d/.test(password)) return "Добавь в пароль хотя бы одну цифру.";
  if (!/[^A-Za-zА-Яа-яЁё0-9\s]/.test(password))
    return "Добавь в пароль хотя бы один спецсимвол, например ! или #.";
  if (password !== confirm) return "Пароли не совпадают.";
  return "";
}
