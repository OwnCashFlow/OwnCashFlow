import type { Messages } from "./en";

/**
 * The Ukrainian texts. The type makes the build fail when one is missing.
 * Word them so that a {name} can stay in its basic form: the app can't put it into another case.
 */
export const uk: Messages = {
  language: {
    label: "Мова",
  },
  menu: {
    open: "Меню",
    home: "Головна",
    entries: "Записи",
    analysis: "Аналіз",
    categories: "Категорії",
    members: "Учасники",
    log: "Журнал",
    account: "Обліковий запис",
    signOut: "Вийти",
  },
  dialog: {
    close: "Закрити",
    cancel: "Скасувати",
  },
  signIn: {
    username: "Ім’я користувача",
    password: "Пароль",
    submit: "Увійти",
  },
  home: {
    addEntry: "Додати витрату",
    lastAdded: "Останні додані",
    noEntries: "Записів ще немає.",
    allEntries: "Записи",
  },
  entries: {
    noCategory: "Без категорії",
    refund: "Повернення",
    showMore: "Показати ще",
    kind: "Які записи показати",
    all: "Усі",
    spendings: "Витрати",
    income: "Доходи",
    difference: "Різниця",
    count:
      "{count, plural, one {# запис} few {# записи} many {# записів} other {# запису}}",
    none: {
      month: "У цьому місяці записів немає.",
      year: "У цьому році записів немає.",
      custom: "За цей період записів немає.",
      search: "Записів не знайдено.",
    },
    date: "Дата",
    category: "Категорія",
    note: "Нотатка",
    member: "Учасник",
    original: "Оригінал",
    amount: "Сума",
  },
  search: {
    label: "Пошук у нотатках",
    find: "Знайти",
    heading: "«{text}» · Усі дати",
    remove: "Завершити пошук",
  },
  /** For the pages that show a period. */
  period: {
    previousMonth: "Попередній місяць",
    nextMonth: "Наступний місяць",
    previousYear: "Попередній рік",
    nextYear: "Наступний рік",
  },
  filters: {
    title: "Фільтри",
    clear: "Очистити",
    apply: "Застосувати",
    remove: "Прибрати фільтри",
    unknownCategory: "Невідома категорія",
    unknownMember: "Невідомий учасник",
  },
  analysis: {
    view: "Вигляд",
    overview: "Огляд",
    table: "Таблиця",
    amountsIn: "Суми в {currency}",
    total: "Усього",
    noEntries: "Записів немає.",
    period: "Період",
    month: "Місяць",
    year: "Рік",
    custom: "Довільний",
    from: "Від",
    to: "До",
    show: "Показати",
    none: {
      SPENDING: {
        month: "У цьому місяці витрат немає.",
        year: "У цьому році витрат немає.",
        custom: "За цей період витрат немає.",
      },
      INCOME: {
        month: "У цьому місяці доходів немає.",
        year: "У цьому році доходів немає.",
        custom: "За цей період доходів немає.",
      },
    },
    byCategory: "За категоріями",
    overTime: "За часом",
    date: "Дата",
    amount: "Сума",
  },
  addedAlert: {
    added:
      "Збережено: {what}, {type, select, REFUND {повернення, } INCOME {дохід, } other {}}{amount}",
  },
  entryForm: {
    addTitle: {
      SPENDING: "Додати витрату",
      REFUND: "Додати повернення",
      INCOME: "Додати дохід",
    },
    editTitle: {
      SPENDING: "Редагувати витрату",
      REFUND: "Редагувати повернення",
      INCOME: "Редагувати дохід",
    },
    type: "Тип",
    types: {
      SPENDING: "Витрата",
      REFUND: "Повернення",
      INCOME: "Дохід",
    },
    amount: "Сума",
    currency: "Валюта",
    rate: "Курс: 1 {from} у {to}",
    switchDirection: "Змінити напрямок курсу",
    rateFrom: "Курс від {date}",
    category: "Категорія",
    note: "Нотатка",
    date: "Дата",
    member: {
      SPENDING: "Хто заплатив",
      REFUND: "Кому повернули",
      INCOME: "Хто отримав",
    },
    save: "Зберегти",
    saveAndAddAnother: "Зберегти й додати ще",
  },
  currencyField: {
    list: "Валюти",
    search: "Пошук…",
    none: "Валюту не знайдено",
  },
  deleteEntry: {
    label: "Видалити",
    title: {
      SPENDING: "Видалити цю витрату?",
      REFUND: "Видалити це повернення?",
      INCOME: "Видалити цей дохід?",
    },
    description: "Скасувати це буде неможливо.",
  },
  setup: {
    title: "Налаштуйте своє домогосподарство",
    ownerName: "Ваше ім’я",
    householdName: "Назва домогосподарства",
    baseCurrency: "Основна валюта",
    chooseCurrency: "Виберіть…",
    baseCurrencyRule:
      "Ця валюта буде використовуватися для звітів. Змінити її пізніше неможливо.",
    categoryLanguage: "Мова перших категорій",
    categoryLanguageRule:
      "Категорії можна перейменувати пізніше. Вони не змінюються разом із мовою інтерфейсу.",
    submit: "Завершити",
  },
  password: {
    replaceTitle: "Придумайте власний пароль",
    changeTitle: "Зміна пароля",
    current: "Поточний пароль",
    new: "Новий пароль",
    rule: "Щонайменше 12 символів",
    repeat: "Повторіть новий пароль",
    save: "Зберегти",
    change: "Змінити пароль",
    changed: "Пароль змінено. На всіх інших пристроях виконано вихід.",
  },
  account: {
    title: "Обліковий запис",
    name: "Ваше ім’я",
    save: "Зберегти",
    saved: "Ваше ім’я збережено.",
  },
  categories: {
    title: "Категорії",
    archived: "Архів",
    add: "Додати",
    addTitle: {
      SPENDING: "Додати категорію витрат",
      INCOME: "Додати категорію доходів",
    },
    kind: "Категорії для",
    spendings: "Витрати",
    income: "Доходи",
    name: "Назва",
    save: "Зберегти",
    actionsFor: "Дії: {name}",
    rename: "Перейменувати",
    renameTitle: "Перейменувати категорію",
    archive: "Архівувати",
    restore: "Відновити",
  },
  members: {
    title: "Учасники",
    owner: "Власник",
    inactive: "Неактивний",
    actionsFor: "Дії: {name}",
  },
  log: {
    title: "Журнал",
    empty: "Ще нічого не записано.",
    time: "Час",
    member: "Учасник",
    action: "Дія",
    details: "Подробиці",
    server: "Сервер",
    actions: {
      ENTRY_ADDED: {
        SPENDING: "Витрату додано",
        REFUND: "Повернення додано",
        INCOME: "Дохід додано",
      },
      ENTRY_CHANGED: {
        SPENDING: "Витрату змінено",
        REFUND: "Повернення змінено",
        INCOME: "Дохід змінено",
      },
      ENTRY_DELETED: {
        SPENDING: "Витрату видалено",
        REFUND: "Повернення видалено",
        INCOME: "Дохід видалено",
      },
    },
    fields: {
      type: "Тип",
      date: "Дата",
      amount: "Сума",
      rate: "Курс",
      converted: "Перераховано",
      category: "Категорія",
      member: "Учасник",
      note: "Нотатка",
    },
    rate: "1 {from} = {rate} {to}",
    none: "немає",
  },
  addMember: {
    title: "Додати учасника",
    description: "Ви отримаєте тимчасовий пароль, який треба передати.",
    name: "Ім’я",
    usernameRule: "Для входу. Змінити його пізніше неможливо.",
    submit: "Додати",
  },
  memberActions: {
    reset: {
      label: "Скинути пароль",
      title: "{name}: скинути пароль?",
      description:
        "{name} вийде із системи на всіх пристроях. Для входу знадобиться новий тимчасовий пароль, який ви отримаєте, щоб передати.",
    },
    deactivate: {
      label: "Деактивувати",
      title: "{name}: деактивувати обліковий запис?",
      description:
        "{name} вийде із системи на всіх пристроях і не зможе увійти, доки ви знову не активуєте обліковий запис. Нічого не буде видалено.",
    },
    reactivate: {
      label: "Активувати знову",
      title: "{name}: знову активувати обліковий запис?",
      description: "{name} знову зможе увійти з тим самим паролем.",
    },
  },
  temporaryPassword: {
    title: "Тимчасовий пароль: {name}",
    description:
      "Пароль показано лише зараз. {name} має змінити його під час наступного входу.",
    copy: "Копіювати пароль",
    copied: "Скопійовано.",
    copyYourself:
      "Ваш браузер не дозволяє цій кнопці копіювати. Пароль уже виділено, тож ви можете скопіювати його самостійно.",
    done: "Готово",
  },
};
