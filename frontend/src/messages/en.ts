/** The English texts. They also define which texts every other language has to have. */
export const en = {
  language: {
    label: "Language",
  },
  menu: {
    open: "Menu",
    home: "Home",
    entries: "Entries",
    analysis: "Analysis",
    categories: "Categories",
    members: "Members",
    log: "Log",
    account: "Account",
    signOut: "Sign out",
  },
  dialog: {
    close: "Close",
    cancel: "Cancel",
  },
  copy: {
    copied: "Copied.",
    copyYourself:
      "Your browser doesn't allow this button to copy. The text is now selected, so you can copy it yourself.",
  },
  signIn: {
    username: "Username",
    password: "Password",
    submit: "Sign in",
    appCode: "Code from your authenticator app",
    recoveryCode: "Recovery code",
    useRecoveryCode: "Use a recovery code",
    useAppCode: "Use a code from the app",
    back: "Back",
  },
  home: {
    addEntry: "Add entry",
    lastAdded: "Last added",
    noEntries: "No entries yet.",
    allEntries: "Entries",
  },
  entries: {
    noCategory: "No category",
    refund: "Refund",
    showMore: "Show more",
    /** Read out by screen readers. Chooses which entries the list shows. */
    kind: "Entries to show",
    all: "All",
    spendings: "Spendings",
    income: "Income",
    difference: "Difference",
    count: "{count, plural, one {# entry} other {# entries}}",
    none: {
      month: "No entries in this month.",
      year: "No entries in this year.",
      custom: "No entries in this period.",
      search: "No entries found.",
    },
    date: "Date",
    category: "Category",
    note: "Note",
    member: "Member",
    original: "Original",
    amount: "Amount",
  },
  /** For the search in the list of entries. */
  search: {
    label: "Search in notes",
    find: "Find",
    heading: "“{text}” · All dates",
    remove: "End search",
  },
  /** For the dialog to download entries as a file. */
  download: {
    open: "Download",
    title: "Download entries",
    description: "An Excel file for any spreadsheet.",
    these: "{count, plural, =1 {This entry} other {These # entries}}",
    /** While their number is not known yet. */
    theseUncounted: "These entries",
    all: "All entries",
    failed: "The download failed. Please try again.",
  },
  /** For the pages that show a period. */
  period: {
    previousMonth: "Previous month",
    nextMonth: "Next month",
    previousYear: "Previous year",
    nextYear: "Next year",
  },
  /** For the dialog to choose filters and the line that names them. */
  filters: {
    title: "Filters",
    clear: "Clear",
    apply: "Apply",
    remove: "Remove filters",
    unknownCategory: "Unknown category",
    unknownMember: "Unknown member",
  },
  analysis: {
    view: "View",
    overview: "Overview",
    table: "Table",
    amountsIn: "Amounts in {currency}",
    total: "Total",
    noEntries: "No entries.",
    period: "Period",
    month: "Month",
    year: "Year",
    custom: "Custom",
    from: "From",
    to: "To",
    show: "Show",
    /** While there are entries of the other kind. */
    none: {
      SPENDING: {
        month: "No spendings in this month.",
        year: "No spendings in this year.",
        custom: "No spendings in this period.",
      },
      INCOME: {
        month: "No income in this month.",
        year: "No income in this year.",
        custom: "No income in this period.",
      },
    },
    byCategory: "By category",
    overTime: "Over time",
    date: "Date",
    amount: "Amount",
  },
  addedAlert: {
    added:
      "Saved: {what}, {type, select, REFUND {refund, } INCOME {income, } other {}}{amount}",
  },
  entryForm: {
    addTitle: {
      SPENDING: "Add spending",
      REFUND: "Add refund",
      INCOME: "Add income",
    },
    editTitle: {
      SPENDING: "Edit spending",
      REFUND: "Edit refund",
      INCOME: "Edit income",
    },
    /** Read out by screen readers. Chooses the type of the entry. */
    type: "Type",
    types: {
      SPENDING: "Spending",
      REFUND: "Refund",
      INCOME: "Income",
    },
    amount: "Amount",
    currency: "Currency",
    rate: "Rate: 1 {from} in {to}",
    switchDirection: "Switch direction of the rate",
    rateFrom: "Rate from {date}",
    category: "Category",
    note: "Note",
    date: "Date",
    member: {
      SPENDING: "Paid by",
      REFUND: "Refunded to",
      INCOME: "Received by",
    },
    save: "Save",
    saveAndAddAnother: "Save and add another",
  },
  currencyField: {
    list: "Currencies",
    search: "Search…",
    none: "No currency found",
  },
  deleteEntry: {
    label: "Delete",
    title: {
      SPENDING: "Delete this spending?",
      REFUND: "Delete this refund?",
      INCOME: "Delete this income?",
    },
    description: "This can't be undone.",
  },
  setup: {
    title: "Set up your household",
    ownerName: "Your name",
    householdName: "Household name",
    baseCurrency: "Base currency",
    chooseCurrency: "Choose…",
    baseCurrencyRule: "Reports use this currency. You can't change it later.",
    categoryLanguage: "Language of the first categories",
    categoryLanguageRule:
      "You can rename the categories later. They don't change with the language of the interface.",
    submit: "Finish",
  },
  password: {
    replaceTitle: "Choose your own password",
    changeTitle: "Change password",
    current: "Current password",
    new: "New password",
    rule: "At least {count, plural, one {# character} other {# characters}}",
    repeat: "Repeat new password",
    save: "Save",
    change: "Change password",
    changed:
      "Your password is changed. You are signed out on all other devices.",
  },
  account: {
    title: "Account",
    name: "Your name",
    save: "Save",
    saved: "Your name is saved.",
  },
  twoFactor: {
    title: "Two-factor sign-in",
    description: "Asks for a code from an app on your phone when you sign in.",
    on: "On",
    turnOn: "Turn on",
    codesLeft:
      "{count, plural, =0 {No recovery codes left} one {# recovery code left} other {# recovery codes left}}",
    fewCodes:
      "Create new recovery codes. If you lose your phone and have no code left, you can't sign in.",
    password: "Current password",
    newCodes: {
      label: "New recovery codes",
      description: "The old codes then stop working.",
    },
    turnOff: {
      label: "Turn off",
      title: "Turn off two-factor sign-in?",
      description:
        "Your password is then enough to sign in. The recovery codes stop working.",
    },
    start: {
      title: "Turn on two-factor sign-in",
      description:
        "You need an authenticator app on your phone, such as Aegis, 2FAS or Google Authenticator. Install it first.",
      submit: "Continue",
    },
    app: {
      title: "Add the account to your authenticator app",
      sameDevice: "If the app is on this device:",
      open: "Open in the app",
      otherDevice: "If the app is on another device, scan this with it:",
      qrCode: "QR code for the authenticator app",
      byHand: "Or type this key into the app:",
      copyKey: "Copy key",
      code: "Code from the app",
    },
    done: {
      title: "Two-factor sign-in is on",
      signedOut: "You are signed out on all other devices.",
    },
    recoveryCodes: {
      title: "Your recovery codes",
      description:
        "Keep these {count} recovery codes in a safe place, but not only on your phone. Each replaces a code from the app once if you lose your phone. They are shown only now.",
      copyAll: "Copy all",
      done: "Done",
    },
  },
  categories: {
    title: "Categories",
    archived: "Archived",
    add: "Add",
    addTitle: {
      SPENDING: "Add category for spendings",
      INCOME: "Add category for income",
    },
    /** Read out by screen readers. Chooses which categories the page shows. */
    kind: "Categories for",
    spendings: "Spendings",
    income: "Income",
    name: "Name",
    save: "Save",
    actionsFor: "Actions for {name}",
    rename: "Rename",
    renameTitle: "Rename category",
    archive: "Archive",
    restore: "Restore",
  },
  members: {
    title: "Members",
    owner: "Owner",
    inactive: "Inactive",
    /** Uses two-factor sign-in. */
    twoFactor: "Two-factor",
    actionsFor: "Actions for {name}",
  },
  /** What happened in the app. Only for the owner. */
  log: {
    title: "Log",
    empty: "Nothing recorded yet.",
    noMatches: "No actions match the filters.",
    clearFilters: "Clear filters",
    /** Names the filter by days if only one is chosen. */
    from: "from {day}",
    until: "until {day}",
    /** What the owner can filter by. */
    kinds: {
      ENTRIES_ADDED: "Entries added",
      ENTRIES_CHANGED: "Entries changed",
      ENTRIES_DELETED: "Entries deleted",
      CATEGORIES: "Categories",
      HOUSEHOLD: "Household and members",
      ACCOUNTS: "Accounts",
      SIGN_INS: "Sign-ins",
    },
    time: "Time",
    member: "Member",
    action: "Action",
    details: "Details",
    /** In place of the member, for what happened on the host. */
    server: "Server",
    actions: {
      ENTRY_ADDED: {
        SPENDING: "Spending added",
        REFUND: "Refund added",
        INCOME: "Income added",
      },
      ENTRY_CHANGED: {
        SPENDING: "Spending changed",
        REFUND: "Refund changed",
        INCOME: "Income changed",
      },
      ENTRY_DELETED: {
        SPENDING: "Spending deleted",
        REFUND: "Refund deleted",
        INCOME: "Income deleted",
      },
      CATEGORY_ADDED: "Category added",
      CATEGORY_RENAMED: "Category renamed",
      CATEGORY_ARCHIVED: "Category archived",
      CATEGORY_RESTORED: "Category restored",
      HOUSEHOLD_SET_UP: "Household set up",
      MEMBER_ADDED: "Member added",
      MEMBER_DEACTIVATED: "Member deactivated",
      MEMBER_REACTIVATED: "Member reactivated",
      MEMBER_PASSWORD_RESET: "Password reset",
      MEMBER_TWO_FACTOR_TURNED_OFF: "Member's two-factor sign-in turned off",
      LOG_TURNED_ON: "Log turned on",
      LOG_TURNED_OFF: "Log turned off",
      BACKUP_RESTORED: "Backup restored",
      NAME_CHANGED: "Name changed",
      PASSWORD_CHANGED: "Password changed",
      OWNER_PASSWORD_RESET: "Owner's password reset",
      OWNER_TWO_FACTOR_TURNED_OFF: "Owner's two-factor sign-in turned off",
      TWO_FACTOR_TURNED_ON: "Two-factor sign-in turned on",
      TWO_FACTOR_TURNED_OFF: "Two-factor sign-in turned off",
      RECOVERY_CODES_REPLACED: "New recovery codes created",
      SIGNED_IN: "Signed in",
      SIGNED_IN_WITH_RECOVERY_CODE: "Signed in with a recovery code",
      SIGNED_OUT: "Signed out",
    },
    /** Before a value, or the old and the new one. */
    fields: {
      type: "Type",
      date: "Date",
      amount: "Amount",
      rate: "Rate",
      converted: "Converted",
      category: "Category",
      member: "Member",
      note: "Note",
      household: "Household",
      /** When a backup was made. */
      backupMade: "Made",
    },
    rate: "1 {from} = {rate} {to}",
    /** In place of an old or new value that was empty. */
    none: "none",
  },
  /** Shown once to everyone, before they use the app. */
  logNotice: {
    title: "This app keeps a log",
    forMember: {
      intro:
        "{owner}, who owns this household in the app, can see what you do here and when:",
      entries:
        "Entries and categories you add, change or delete, with the old and new values",
      accounts:
        "Changes to your name and password, but never a password itself",
      signIns: "When you sign in and out",
    },
    forOwner: {
      intro:
        "You own this household in the app. On the page “Log”, only you can see what every member does here and when:",
      entries:
        "Changes to entries, categories and members, also deleted entries, with the old and new values",
      accounts: "Changes to names and passwords, but never a password itself",
      signIns: "When someone signs in and out",
      others:
        "The other members are told so too. Whoever runs the server can turn the log off.",
    },
    confirm: "Got it",
  },
  addMember: {
    title: "Add member",
    description: "You get a temporary password to pass on.",
    name: "Name",
    usernameRule: "For signing in. It can't be changed later.",
    submit: "Add",
  },
  /** What the owner can do with a member. The label is on the menu entry and the button that confirms. */
  memberActions: {
    reset: {
      label: "Reset password",
      title: "Reset the password of {name}?",
      description:
        "{name} is signed out everywhere and needs a new temporary password, which you get to pass on.",
    },
    turnOffTwoFactor: {
      label: "Turn off two-factor sign-in",
      title: "Turn off two-factor sign-in for {name}?",
      description:
        "For someone who lost their phone and recovery codes. {name} is signed out everywhere and then needs only the password to sign in.",
    },
    deactivate: {
      label: "Deactivate",
      title: "Deactivate {name}?",
      description:
        "{name} is signed out everywhere and can't sign in until you reactivate the account. Nothing is deleted.",
    },
    reactivate: {
      label: "Reactivate",
      title: "Reactivate {name}?",
      description: "{name} can then sign in again with the same password.",
    },
  },
  temporaryPassword: {
    title: "Password for {name}",
    description: "Shown only now. {name} has to change it at the next sign-in.",
    copy: "Copy password",
    done: "Done",
  },
};

export type Messages = typeof en;
