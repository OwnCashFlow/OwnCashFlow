import type { Messages } from "./en";

/** The Ukrainian texts. The type makes the build fail when one is missing. */
export const uk: Messages = {
  language: {
    label: "Мова",
  },
  menu: {
    open: "Меню",
    home: "Головна",
    members: "Учасники",
    account: "Обліковий запис",
    signOut: "Вийти",
  },
  signIn: {
    username: "Ім’я користувача",
    password: "Пароль",
    submit: "Увійти",
  },
};
