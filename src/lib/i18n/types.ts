import type { OtherCase } from '@/lib/games/consoles';
import type { GameGenre, GamePlatform } from '@/types/games';
import type { SiteSection } from '@/types/media';

export type Locale = 'pt' | 'en';

export interface HeroSlideCopy {
  id: 'dune' | 'severance' | 'frieren';
  title: string;
  formatKey: 'movie' | 'tv' | 'anime';
  year: string;
  score: string;
  synopsis: string;
}

export interface CatalogPreviewCardCopy {
  id: string;
  title: string;
  formatKey: 'movie' | 'tv' | 'anime';
  formatLabel: string;
  year: string;
  score: string;
  progress: string;
  statusKey: 'completed' | 'watching' | 'planned';
  statusLabel: string;
  runtime: string;
  genres: string;
  credit: string;
  synopsis: string;
}

export interface LandingPillarCopy {
  number: string;
  title: string;
  description: string;
}

/** The steps of a section, when they differ from the ones on the home page. */
export interface HowItWorksCopy {
  subtitle: string;
  chatMessage: string;
  chatReply: string;
  items: readonly LandingPillarCopy[];
}

export interface LegalSectionCopy {
  title: string;
  body: string;
}

export interface Dictionary {
  /** Browser tab, per page. */
  pageTitles: {
    home: string;
    login: string;
    register: string;
    forgotPassword: string;
    resetPassword: string;
    library: string;
    messages: string;
    support: string;
    privacy: string;
    terms: string;
    profile: string;
    profileNotFound: string;
    books: string;
    games: string;
  };
  common: {
    languageSwitchLabel: string;
    closeNotification: string;
    skipToContent: string;
    escapeKey: string;
    tooManyRequests: string;
    formats: {
      all: string;
      allShort: string;
      movie: string;
      movies: string;
      tv: string;
      tvPlural: string;
      anime: string;
      animePlural: string;
      book: string;
      game: string;
      games: string;
      books: string;
      manga: string;
      mangaPlural: string;
    };
    statuses: {
      all: string;
      watching: string;
      /** "Watching", for a book. */
      reading: string;
      playing: string;
      completed: string;
      completedPlural: string;
      planned: string;
      plannedPlural: string;
      dropped: string;
      droppedPlural: string;
    };
    sorts: {
      recent: string;
      topScore: string;
      titleAsc: string;
      byStatus: string;
    };
    views: {
      label: string;
      gallery: string;
      compact: string;
      shelf: string;
    };
    grid: {
      loadingMore: string;
      loadMore: string;
    };
    accountMenu: {
      triggerAria: string;
      menuAria: string;
      myLibrary: string;
      publicProfile: string;
      privateProfile: string;
      copyProfileLink: string;
      copied: string;
      accountSettings: string;
      signOut: string;
      signingOut: string;
    };
  };
  sections: {
    navAria: string;
    entertainment: string;
    games: string;
    books: string;
  };
  games: {
    hero: {
      titleBefore: string;
      titleAccent: string;
      titleAfter: string;
      subtitle: string;
    };
    howItWorks: HowItWorksCopy;
    recentTitle: string;
    recentSubtitle: string;
    completed: string;
    markPlayed: string;
    openCase: string;
    markPlayedAriaPrefix: string;
    emptyTitle: string;
    emptyHint: string;
    searchPlaceholder: string;
    searchAria: string;
    searchHint: string;
    classicsTitle: string;
    classicsSubtitle: string;
    popularTitle: string;
    popularSubtitle: string;
    previousAria: string;
    nextAria: string;
    openAriaPrefix: string;
    released: string;
    studio: string;
    genre: string;
    critics: string;
    players: string;
    age: string;
    summary: string;
    summaryLoading: string;
    noSummary: string;
    platform: string;
    platforms: Record<GamePlatform, string>;
    /** The source of the data, linked from the leaflet. */
    credit: string;
    footerCredit: string;
    /** Printed on the cases that are not of one console. */
    cases: Record<OtherCase, string>;
    platformFilterAria: string;
    genreFilterAria: string;
    allGenres: string;
    genres: Record<GameGenre, string>;
    watchTrailer: string;
    viewPictures: string;
    discAriaPrefix: string;
    noMedia: string;
    trailer: string;
    image: string;
    previousImage: string;
    nextImage: string;
    trailerError: string;
    unavailableTitle: string;
    unavailableHint: string;
  };
  books: {
    hero: {
      titleBefore: string;
      titleAccent: string;
      titleAfter: string;
      subtitle: string;
    };
    howItWorks: HowItWorksCopy;
    emptyTitle: string;
    emptyHint: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchAria: string;
    searchHint: string;
    shelfAria: string;
    unavailableTitle: string;
    unavailableHint: string;
    pagesShort: string;
    pages: string;
    unknownPages: string;
    page: string;
    chapter: string;
    openBook: string;
    openManga: string;
    chapters: string;
    chaptersShort: string;
    unknownChapters: string;
    chaptersProgress: string;
    readersScore: string;
    vote: string;
    votes: string;
    published: string;
    genre: string;
    author: string;
    summary: string;
    noSummary: string;
    englishSummary: string;
    mangaSource: string;
    summaryLoading: string;
    wantTitle: string;
    wantMangaTitle: string;
    wantMangaHint: string;
    wantHint: string;
    incrementAriaPrefix: string;
    decrementAriaPrefix: string;
    progress: string;
    progressOf: string;
    complete: string;
    read: string;
    pagesRead: string;
    related: string;
    newTitle: string;
    newSubtitle: string;
    newAria: string;
    previousAria: string;
    nextAria: string;
    releasedOn: string;
    openAriaPrefix: string;
    soonHint: string;
    addToShelf: string;
    footerCredit: string;
  };
  landing: {
    navSignIn: string;
    navRegister: string;
    navOpenLibrary: string;
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    subtitle: string;
    ctaPrimaryGuest: string;
    ctaSecondaryGuest: string;
    ctaPrimaryAuth: string;
    ctaSecondaryAuthPrefix: string;
    ctaSecondaryAuthPrivatePrefix: string;
    search: {
      triggerPlaceholder: string;
      dialogAria: string;
      hint: string;
      back: string;
      libraryRemove: string;
      libraryConfirmRemove: string;
      libraryRemoveWarning: string;
      libraryLoginHint: string;
      libraryFailed: string;
      synopsis: string;
      noSynopsis: string;
      englishSynopsis: string;
      trailer: string;
      playTrailer: string;
      noTrailer: string;
      cast: string;
      characters: string;
      gallery: string;
      enlargeImage: string;
      closeImage: string;
      perEpisode: string;
      season: string;
      seasons: string;
      director: string;
      creators: string;
      studio: string;
      detailsError: string;
      retry: string;
    };
    heroShowcase: {
      previousSlideAria: string;
      nextSlideAria: string;
      refreshBatchAria: string;
      selectSlideAriaPrefix: string;
      featuredLabel: string;
      slides: readonly [HeroSlideCopy, HeroSlideCopy, HeroSlideCopy];
    };
    /** The rows of cases of the entertainment tab. */
    rows: Record<
      'recent' | 'movies' | 'tv' | 'anime',
      { title: string; subtitle: string }
    > & { previousAria: string; nextAria: string };
    catalogSection: {
      title: string;
      subtitle: string;
      tabsAria: string;
      detailsAriaPrefix: string;
      prevAria: string;
      nextAria: string;
      items: readonly CatalogPreviewCardCopy[];
    };
    pillarsSection: {
      title: string;
      subtitle: string;
      /** On the steps that are not available yet. */
      soon: string;
      bento: {
        searchQuery: string;
        added: string;
        profileHandle: string;
        profileName: string;
        visibleToAll: string;
        visibleToFriends: string;
        chatMessage: string;
        chatReply: string;
      };
      items: readonly [
        LandingPillarCopy,
        LandingPillarCopy,
        LandingPillarCopy,
        LandingPillarCopy,
        LandingPillarCopy,
        LandingPillarCopy,
      ];
    };
    finalCta: {
      title: string;
      subtitle: string;
      primaryGuest: string;
      secondaryGuest: string;
      primaryAuth: string;
    };
    footer: {
      copyright: string;
      privacyLink: string;
      termsLink: string;
      supportLink: string;
      removalLink: string;
      attribution: string;
    };
  };
  auth: {
    backHome: string;
    panelTitleBefore: string;
    panelTitleAccent: string;
    panelTitleAfter: string;
    panelDescription: string;
    password: {
      showPasswordAria: string;
      hidePasswordAria: string;
      strengthLabel: string;
      strengthWeak: string;
      strengthFair: string;
      strengthGood: string;
      strengthStrong: string;
    };
    turnstile: {
      requiredError: string;
      loadError: string;
    };
    social: {
      continueWith: { google: string; discord: string };
      redirecting: string;
      divider: string;
      genericError: string;
      discordUnconfirmed: string;
      accountNotLinked: string;
      noGmail: string;
      noGmailLink: string;
    };
    legal: {
      agreementPrefix: string;
      termsLink: string;
      agreementConjunction: string;
      privacyLink: string;
      agreementSuffix: string;
    };
    confirmEmail: {
      title: string;
      descriptionPrefix: string;
      descriptionSuffix: string;
      spamHint: string;
      resend: string;
      resending: string;
      resent: string;
      resendFailed: string;
      confirmed: string;
      linkInvalid: string;
    };
    login: {
      title: string;
      subtitle: string;
      emailLabel: string;
      emailPlaceholder: string;
      passwordLabel: string;
      passwordPlaceholder: string;
      forgotPasswordLink: string;
      submit: string;
      submitting: string;
      noAccount: string;
      createAccountLink: string;
      invalidCredentials: string;
      genericError: string;
    };
    register: {
      title: string;
      subtitle: string;
      nameLabel: string;
      namePlaceholder: string;
      usernameLabel: string;
      usernamePlaceholder: string;
      usernameHintPrefix: string;
      usernameHintSuffix: string;
      emailLabel: string;
      emailPlaceholder: string;
      passwordLabel: string;
      passwordPlaceholder: string;
      submit: string;
      submitting: string;
      hasAccount: string;
      signInLink: string;
      invalidUsername: string;
      shortPassword: string;
      createFailed: string;
      emailTaken: string;
      genericError: string;
    };
    forgotPassword: {
      title: string;
      subtitle: string;
      emailLabel: string;
      emailPlaceholder: string;
      submit: string;
      submitting: string;
      successTitle: string;
      successDescription: string;
      backToLogin: string;
      sendAnother: string;
      genericError: string;
    };
    resetPassword: {
      title: string;
      subtitle: string;
      newPasswordLabel: string;
      newPasswordPlaceholder: string;
      confirmPasswordLabel: string;
      confirmPasswordPlaceholder: string;
      submit: string;
      submitting: string;
      shortPasswordError: string;
      mismatchError: string;
      invalidLinkTitle: string;
      invalidLinkDescription: string;
      requestNewLink: string;
      successTitle: string;
      successDescription: string;
      goToLogin: string;
      genericError: string;
    };
  };
  library: {
    sectionTitle: string;
    publicProfile: string;
    privateProfile: string;
    copyLink: string;
    copied: string;
    copyLinkAria: string;
    editProfile: string;
    accountSettings: string;
    mobileNav: {
      ariaLabel: string;
      library: string;
      search: string;
      profile: string;
      account: string;
    };
    statusSectionTitle: string;
    formatSectionTitle: string;
    quickSummaryTitle: string;
    moviesWatched: string;
    episodesAccumulated: string;
    averageScoreLabel: string;
    signOut: string;
    signingOut: string;
    updating: string;
    clear: {
      buttonShort: string;
      sections: Record<
        SiteSection,
        { button: string; title: string; warning: string }
      >;
      totalLabel: string;
      cancel: string;
      confirm: string;
      clearing: string;
      failed: string;
    };
    filterPlaceholder: string;
    filterAria: string;
    typeFilterAria: string;
    sortAria: string;
    showingCountLabel: string;
    filtersButton: string;
    filtersSheetTitle: string;
    filtersApply: string;
    filtersReset: string;
    search: {
      placeholder: string;
      triggerPlaceholder: string;
      spotlightTitle: string;
      emptyTitle: string;
      emptyHint: string;
      quickTipsLabel: string;
      recommendationsTitle: string;
      recommendationsRefresh: string;
      recommendationsRefreshAria: string;
      recommendationsSearchHint: string;
      inputAria: string;
      shortcutHint: string;
      searching: string;
      typeGroupAria: string;
      noResultsPrefix: string;
      noResultsSuffix: string;
      unifiedResultsLabel: string;
      closeSearch: string;
      episodesShort: string;
      saved: string;
      remove: string;
      removing: string;
      confirmRemove: string;
      saving: string;
      add: string;
      addActionShort: string;
      searchFailed: string;
      networkError: string;
      peopleTitle: string;
    };
    card: {
      noPoster: string;
      readNoteAriaPrefix: string;
      viewDetailsAriaPrefix: string;
      openDetailsAriaPrefix: string;
      detailsTooltip: string;
      details: string;
      edit: string;
      hasReviewTooltip: string;
      reviewBadge: string;
      progressLabel: string;
      episodesShort: string;
      readReview: string;
      decrementAriaPrefix: string;
      incrementAriaPrefix: string;
      markWatched: string;
      markWatchedAriaPrefix: string;
      statusSelectAriaPrefix: string;
      scoreSelectAriaPrefix: string;
      scorePlaceholder: string;
    };
    empty: {
      libraryTitle: string;
      libraryHint: string;
      filteredTitle: string;
      filteredHint: string;
      ctaSearch: string;
    };
    messages: {
      copyFailed: string;
      loadMoreFailed: string;
      loadMoreNetworkError: string;
      filterFailed: string;
      filterNetworkError: string;
      addFailed: string;
      addNetworkError: string;
      alreadyAdded: string;
      updateFailed: string;
      updateRollbackNetworkError: string;
      deleteFailed: string;
      deleteRollbackNetworkError: string;
      signOutFailed: string;
      maxProgressPrefix: string;
      maxProgressSuffix: string;
      profileUpdated: string;
    };
  };
  /** The 3D case of a film, a series or an anime. */
  coverCase: {
    open: string;
    score: string;
    duration: string;
    perEpisode: string;
    episodes: string;
    seasons: string;
  };
  detailModal: {
    closeAria: string;
    favorite: string;
    unitSingular: string;
    episodesPlural: string;
    openEndedEpisodes: string;
    updatedOn: string;
    statusLabel: string;
    progressLabel: string;
    maxLabel: string;
    completeButton: string;
    scoreLabel: string;
    clearScore: string;
    reviewLabel: string;
    reviewReadOnlyTitle: string;
    emptyReviewReadOnly: string;
    reviewPlaceholder: string;
    maxProgressErrorPrefix: string;
    maxProgressErrorSuffix: string;
    maxReviewErrorPrefix: string;
    maxReviewErrorSuffix: string;
    deleteButton: string;
    cancel: string;
    save: string;
    close: string;
    seasons: {
      sectionTitle: string;
      seasonSingular: string;
      seasonPlural: string;
      episodesShort: string;
      episodesLong: string;
      shortPrefix: string;
      episodeShort: string;
      completedBadge: string;
      seasonSelectLabel: string;
      episodeSelectLabel: string;
      expandList: string;
      collapseList: string;
      noEpisode: string;
      mark: string;
      markThrough: string;
      watched: string;
      unmarkFrom: string;
      completedSeasonAriaPrefix: string;
      loadingLabel: string;
    };
  };
  profileModal: {
    title: string;
    subtitle: string;
    securityTitle: string;
    securitySubtitle: string;
    dataTitle: string;
    dataSubtitle: string;
    closeAria: string;
    visibleAt: string;
    nameLabel: string;
    namePlaceholder: string;
    images: {
      preparing: string;
      invalidFile: string;
      position: string;
    } & Record<
      'avatar' | 'cover',
      {
        label: string;
        upload: string;
        remove: string;
        hint: string;
        presetAria: string;
      }
    >;
    username: {
      label: string;
      hint: string;
      changeWarning: string;
      invalidError: string;
      takenError: string;
      tooSoonError: string;
    };
    privacy: {
      label: string;
      publicHint: string;
      privateHint: string;
    };
    publicUrlNotePrefix: string;
    publicUrlNoteSuffix: string;
    nameEmptyError: string;
    nameTooLongError: string;
    saveFailed: string;
    networkError: string;
    cancel: string;
    save: string;
    saving: string;
    tabs: {
      ariaLabel: string;
      profile: string;
      security: string;
      data: string;
    };
    bio: {
      label: string;
      placeholder: string;
      hint: string;
      previewEmpty: string;
      tooLongError: string;
    };
    security: {
      changePasswordTitle: string;
      changePasswordSubtitle: string;
      currentPasswordLabel: string;
      currentPasswordPlaceholder: string;
      newPasswordLabel: string;
      newPasswordPlaceholder: string;
      confirmPasswordLabel: string;
      confirmPasswordPlaceholder: string;
      updatePasswordButton: string;
      updatingPassword: string;
      passwordUpdatedSuccess: string;
      passwordShortError: string;
      passwordMismatchError: string;
      passwordSameError: string;
      passwordUpdateFailed: string;
      dangerZoneTitle: string;
      dangerZoneDescription: string;
      deletePasswordLabel: string;
      deletePasswordPlaceholder: string;
      deleteAccountButton: string;
      deletingAccount: string;
      deletePasswordRequired: string;
      deleteAccountFailed: string;
      externalLoginTitle: string;
      externalLoginDescription: string;
      deleteUsernameLabel: string;
      deleteUsernameHintPrefix: string;
      deleteUsernameHintSuffix: string;
      deleteUsernamePlaceholder: string;
      deleteUsernameMismatch: string;
      deleteSessionExpiredError: string;
    };
    dataTab: {
      title: string;
      description: string;
      jsonTitle: string;
      jsonDescription: string;
      exportJsonButton: string;
      csvTitle: string;
      csvDescription: string;
      exportCsvButton: string;
      downloading: string;
      exportSuccess: string;
      exportFailed: string;
      privacyFootnote: string;
    };
  };
  friends: {
    title: string;
    add: string;
    cancelRequest: string;
    accept: string;
    acceptShort: string;
    decline: string;
    remove: string;
    isFriend: string;
    requestSent: string;
    incomingTitle: string;
    outgoingTitle: string;
    listTitle: string;
    emptyTitle: string;
    emptyHint: string;
    emptyCta: string;
    loadError: string;
    actionError: string;
    retry: string;
    pendingAria: string;
    blockedTitle: string;
    unblock: string;
  };
  support: {
    title: string;
    intro: string;
    emailLabel: string;
    emailHint: string;
    emailInvalid: string;
    emailPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    send: string;
    sending: string;
    sentTitle: string;
    sentHint: string;
    sendAnother: string;
    tooShort: string;
    failed: string;
    tooMany: string;
    faqTitle: string;
    faqSignInQuestion: string;
    faqSignInAnswer: string;
    faqSignInLink: string;
    faqReportQuestion: string;
    faqReportAnswer: string;
    faqDeleteQuestion: string;
    faqDeleteAnswer: string;
  };
  safety: {
    open: string;
    title: string;
    close: string;
    cancel: string;
    back: string;
    report: string;
    reportHint: string;
    block: string;
    blockHint: string;
    blockTitle: string;
    chatTitle: string;
    clear: string;
    clearHint: string;
    clearTitle: string;
    clearWarning: string;
    clearConfirm: string;
    blockConfirm: string;
    reportTitle: string;
    reasonLabel: string;
    reasons: {
      harassment: string;
      inappropriate: string;
      spam: string;
      impersonation: string;
      other: string;
    };
    detailsLabel: string;
    detailsPlaceholder: string;
    send: string;
    sending: string;
    sentTitle: string;
    sentHint: string;
    failed: string;
  };
  messages: {
    title: string;
    write: string;
    privacyNote: string;
    placeholder: string;
    send: string;
    emptyTitle: string;
    emptyHint: string;
    emptyCta: string;
    chooseTitle: string;
    chooseHint: string;
    threadEmpty: string;
    loadOlder: string;
    notFriends: string;
    loadError: string;
    sendError: string;
    retry: string;
    back: string;
    leave: string;
    youPrefix: string;
    unreadAria: string;
    today: string;
    yesterday: string;
  };
  publicProfile: {
    badge: string;
    privateBadge: string;
    privateTitle: string;
    privateHint: string;
    librarySectionTitle: string;
    editOwnLibrary: string;
    myLibrary: string;
    signIn: string;
    register: string;
    yourProfileBadge: string;
    openPhotoAria: string;
    memberSince: string;
    favoriteFormat: string;
    copyLink: string;
    copied: string;
    highlights: {
      title: string;
      openAriaPrefix: string;
      emptyOwnHint: string;
      showAll: string;
      showLess: string;
    };
    stats: {
      sectionAria: string;
      totalTitles: string;
      inUnifiedLibrary: string;
      completed: string;
      ofTotal: string;
      moviesWatched: string;
      moviesOf: string;
      seriesWatched: string;
      episodeSingular: string;
      episodePlural: string;
      gamesPlayed: string;
      booksRead: string;
      pageSingular: string;
      pagePlural: string;
      mangaRead: string;
      chapterSingular: string;
      chapterPlural: string;
      manga: string;
      inProgress: string;
      notStarted: string;
      toFinish: string;
      bestScore: string;
      averageScore: string;
      ratedSingular: string;
      ratedPlural: string;
      byFormatTitle: string;
      byStatusTitle: string;
      scoreDistTitle: string;
      ratingsCountSingular: string;
      ratingsCountLabel: string;
      histogramAria: string;
      scoreTooltipLabel: string;
      titleSingular: string;
      titlePlural: string;
    };
    section: {
      tabsAria: string;
      filterPlaceholder: string;
      filterAria: string;
      typeAria: string;
      sortAria: string;
      refreshError: string;
      networkError: string;
      loadMoreError: string;
      emptyProfileTitle: string;
      emptyProfileHint: string;
      emptyFilterTitle: string;
      emptyFilterHint: string;
    };
    notFound: {
      goToLibrary: string;
      title: string;
      descriptionBefore: string;
      addressExample: string;
      descriptionAfter: string;
      backHome: string;
      createAccount: string;
    };
  };
  systemPages: {
    notFound: {
      title: string;
      description: string;
      backHome: string;
      openLibrary: string;
    };
    error: {
      title: string;
      description: string;
      retryButton: string;
      backHome: string;
    };
  };
  legal: {
    backHome: string;
    openLibrary: string;
    lastUpdatedLabel: string;
    tocTitle: string;
    tocToggleAria: string;
    privacy: {
      badge: string;
      title: string;
      intro: string;
      sections: readonly LegalSectionCopy[];
    };
    terms: {
      badge: string;
      title: string;
      intro: string;
      sections: readonly LegalSectionCopy[];
    };
  };
}
