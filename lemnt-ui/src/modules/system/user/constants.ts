export const passwordRules = [
  { required: true },
  { min: 6, max: 20, message: '密码长度为 6–20 位' },
  { pattern: /^[^<>"'|\\]+$/, message: '密码不能包含 < > " \u0027 | 或反斜杠' },
];
