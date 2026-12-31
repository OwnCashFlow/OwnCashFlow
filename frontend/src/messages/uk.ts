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
  copy: {
    copied: "Скопійовано.",
    copyYourself:
      "Ваш браузер не дозволяє цій кнопці копіювати. Текст уже виділено, тож ви можете скопіювати його самостійно.",
  },
  signIn: {
    username: "Ім’я користувача",
    password: "Пароль",
    submit: "Увійти",
    appCode: "Код із застосунку автентифікації",
    recoveryCode: "Код відновлення",
    useRecoveryCode: "Ввести код відновлення",
    useAppCode: "Ввести код із застосунку",
    back: "Назад",
  },
  home: {
    addEntry: "Додати запис",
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
  download: {
    open: "Завантажити",
    title: "Завантажити записи",
    description: "Файл Excel.",
    these:
      "{count, plural, =1 {Цей запис} one {Ці # запис} few {Ці # записи} many {Ці # записів} other {Ці # запису}}",
    theseUncounted: "Ці записи",
    all: "Усі записи",
    failed: "Не вдалося завантажити файл. Спробуйте ще раз.",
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
    rule: "Щонайменше {count, plural, one {# символ} few {# символи} many {# символів} other {# символу}}",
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
  twoFactor: {
    title: "Двофакторний вхід",
    description:
      "Під час входу потрібно буде ввести код із застосунку на вашому телефоні.",
    on: "Увімкнено",
    turnOn: "Увімкнути",
    codesLeft:
      "{count, plural, =0 {Кодів відновлення не залишилося} one {Залишився # код відновлення} few {Залишилося # коди відновлення} many {Залишилося # кодів відновлення} other {Залишилося # коду відновлення}}",
    fewCodes:
      "Створіть нові коди відновлення. Якщо ви втратите телефон і не матимете жодного коду, то не зможете увійти.",
    password: "Поточний пароль",
    newCodes: {
      label: "Нові коди відновлення",
      description: "Старі коди після цього не діятимуть.",
    },
    turnOff: {
      label: "Вимкнути",
      title: "Вимкнути двофакторний вхід?",
      description:
        "Після цього для входу буде достатньо пароля. Коди відновлення не діятимуть.",
    },
    start: {
      title: "Увімкнення двофакторного входу",
      description:
        "Вам потрібен застосунок автентифікації на телефоні, наприклад Aegis, 2FAS або Google Authenticator. Спершу встановіть його.",
      submit: "Продовжити",
    },
    app: {
      title: "Додайте обліковий запис до застосунку автентифікації",
      sameDevice: "Якщо застосунок на цьому пристрої:",
      open: "Відкрити в застосунку",
      otherDevice:
        "Якщо застосунок на іншому пристрої, відскануйте ним цей код:",
      qrCode: "QR-код для застосунку автентифікації",
      byHand: "Або введіть цей ключ у застосунку:",
      copyKey: "Копіювати ключ",
      code: "Код із застосунку",
    },
    done: {
      title: "Двофакторний вхід увімкнено",
      signedOut: "На всіх інших пристроях виконано вихід.",
    },
    recoveryCodes: {
      title: "Ваші коди відновлення",
      description:
        "Збережіть ці коди відновлення ({count}) у надійному місці, але не лише на телефоні. Якщо ви втратите телефон, кожен із них один раз замінить код із застосунку. Їх показано лише зараз.",
      copyAll: "Копіювати всі",
      done: "Готово",
    },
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
    twoFactor: "Двофакторний",
    actionsFor: "Дії: {name}",
  },
  log: {
    title: "Журнал",
    empty: "Ще нічого не записано.",
    noMatches: "Немає дій, що відповідають фільтрам.",
    clearFilters: "Очистити фільтри",
    from: "від {day}",
    until: "до {day}",
    kinds: {
      ENTRIES_ADDED: "Записи додано",
      ENTRIES_CHANGED: "Записи змінено",
      ENTRIES_DELETED: "Записи видалено",
      CATEGORIES: "Категорії",
      HOUSEHOLD: "Домогосподарство й учасники",
      ACCOUNTS: "Облікові записи",
      SIGN_INS: "Входи",
    },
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
      CATEGORY_ADDED: "Категорію додано",
      CATEGORY_RENAMED: "Категорію перейменовано",
      CATEGORY_ARCHIVED: "Категорію архівовано",
      CATEGORY_RESTORED: "Категорію відновлено",
      HOUSEHOLD_SET_UP: "Домогосподарство налаштовано",
      MEMBER_ADDED: "Учасника додано",
      MEMBER_DEACTIVATED: "Учасника деактивовано",
      MEMBER_REACTIVATED: "Учасника знову активовано",
      MEMBER_PASSWORD_RESET: "Пароль скинуто",
      MEMBER_TWO_FACTOR_TURNED_OFF: "Двофакторний вхід учасника вимкнено",
      LOG_TURNED_ON: "Журнал увімкнено",
      LOG_TURNED_OFF: "Журнал вимкнено",
      BACKUP_RESTORED: "Резервну копію відновлено",
      NAME_CHANGED: "Ім’я змінено",
      PASSWORD_CHANGED: "Пароль змінено",
      OWNER_PASSWORD_RESET: "Пароль власника скинуто",
      OWNER_TWO_FACTOR_TURNED_OFF: "Двофакторний вхід власника вимкнено",
      TWO_FACTOR_TURNED_ON: "Двофакторний вхід увімкнено",
      TWO_FACTOR_TURNED_OFF: "Двофакторний вхід вимкнено",
      RECOVERY_CODES_REPLACED: "Нові коди відновлення створено",
      SIGNED_IN: "Вхід у систему",
      SIGNED_IN_WITH_RECOVERY_CODE: "Вхід із кодом відновлення",
      SIGNED_OUT: "Вихід із системи",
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
      household: "Домогосподарство",
      backupMade: "Створено",
    },
    rate: "1 {from} = {rate} {to}",
    none: "немає",
  },
  logNotice: {
    title: "Цей застосунок веде журнал",
    forMember: {
      intro:
        "{owner} як власник домогосподарства в застосунку бачить, що ви тут робите й коли:",
      entries:
        "Записи й категорії, які ви додаєте, змінюєте або видаляєте, зі старими й новими значеннями",
      accounts: "Зміни вашого імені та пароля, але ніколи не сам пароль",
      signIns: "Коли ви входите й виходите",
    },
    forOwner: {
      intro:
        "Ви власник цього домогосподарства в застосунку. На сторінці «Журнал» лише ви бачите, що робить тут кожен учасник і коли:",
      entries:
        "Зміни записів, категорій та учасників, а також видалені записи, зі старими й новими значеннями",
      accounts: "Зміни імен і паролів, але ніколи не сам пароль",
      signIns: "Коли хтось входить і виходить",
      others:
        "Інші учасники теж отримують повідомлення про це. Той, хто керує сервером, може вимкнути журнал.",
    },
    confirm: "Зрозуміло",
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
    turnOffTwoFactor: {
      label: "Вимкнути двофакторний вхід",
      title: "{name}: вимкнути двофакторний вхід?",
      description:
        "Для тих, хто втратив телефон і коди відновлення. {name} вийде із системи на всіх пристроях, і для входу буде достатньо пароля.",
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
    done: "Готово",
  },
};
