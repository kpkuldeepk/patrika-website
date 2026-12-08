(function () {
  const urlParams = new URLSearchParams(window.location.search);
  const currentPageName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const AUTH_STORAGE_KEYS = [
    'patrika_user',
    'patrika_membership',
    'patrika_interests',
    'patrika_my_cities',
    'patrika_epaper_cities',
    'patrika_notifications',
    'patrika_removed_devices',
  ];

  function getAuthUser() {
    try {
      const raw = localStorage.getItem('patrika_user');
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.loggedIn ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function isUserLoggedIn() {
    return Boolean(getAuthUser());
  }

  function performGlobalLogout() {
    AUTH_STORAGE_KEYS.forEach((key) => {
      try { localStorage.removeItem(key); } catch (_) {}
    });
  }

  if (urlParams.get('logout') === '1') {
    performGlobalLogout();
  }

  function isPatrikaSubscribed() {
    try {
      if (!isUserLoggedIn()) return false;
      const mData = JSON.parse(localStorage.getItem('patrika_membership') || 'null');
      return Boolean(mData && mData.plan && mData.active !== false);
    } catch (_) {
      return false;
    }
  }

  function isPlusArticleElement(el) {
    return Boolean(
      el && (
        el.classList.contains('card-small-plus') ||
        el.closest('.card-small-plus, .plus-corner-badge, .premium-box') ||
        el.querySelector('.plus-corner-badge') ||
        /प्रीमियम|प्लस/i.test((el.dataset && el.dataset.category) || '')
      )
    );
  }

  function redirectToPricing(targetHref, reason) {
    if (currentPageName === 'pricing.html') {
      document.querySelector('.js-pricing-tiers')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(reason === 'plus' ? 'पत्रिका+ खबरें पढ़ने के लिए कृपया प्लान खरीदें' : 'ई-पेपर पढ़ने के लिए कृपया प्लान खरीदें');
      return;
    }
    const cleanTarget = targetHref || './epaper.html';
    window.location.href = `./pricing.html?reason=${encodeURIComponent(reason || 'epaper')}&redirect=${encodeURIComponent(cleanTarget)}`;
  }

  function redirectToLogin(targetHref) {
    if (currentPageName === 'login.html') return;
    const cleanTarget = targetHref || ('./' + currentPageName + window.location.search);
    window.location.href = `./login.html?redirect=${encodeURIComponent(cleanTarget)}`;
  }

  const ACCOUNT_GATED_PAGES = [
    'profile.html',
    'membership.html',
    'interests.html',
    'my-cities.html',
    'following-authors.html',
    'saved.html',
    'notifications.html',
    'devices.html',
  ];

  const EPAPER_GATED_PAGES = ['epaper.html', 'epaper-cities.html', 'epaper-view.html'];
  const AFTER_LOGIN_PAGES = ACCOUNT_GATED_PAGES.concat(EPAPER_GATED_PAGES);

  if (AFTER_LOGIN_PAGES.includes(currentPageName) && !isUserLoggedIn()) {
    const returnUrl = './' + currentPageName + window.location.search;
    window.location.replace(`./login.html?redirect=${encodeURIComponent(returnUrl)}`);
    return;
  }

  const isPlusArticleUrl = currentPageName === 'article.html' && (urlParams.get('plus') === '1' || /प्रीमियम|प्लस/i.test(urlParams.get('cat') || ''));
  if ((EPAPER_GATED_PAGES.includes(currentPageName) || isPlusArticleUrl) && !isPatrikaSubscribed()) {
    const returnUrl = './' + currentPageName + window.location.search;
    const reason = isPlusArticleUrl ? 'plus' : 'epaper';
    window.location.replace(`./pricing.html?reason=${reason}&redirect=${encodeURIComponent(returnUrl)}`);
    return;
  }

  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    if (
      (AFTER_LOGIN_PAGES.includes(currentPageName) && !isUserLoggedIn()) ||
      (EPAPER_GATED_PAGES.includes(currentPageName) && !isPatrikaSubscribed()) ||
      (!isUserLoggedIn() && document.querySelector('.user-pill-wrap'))
    ) {
      window.location.reload();
    }
  });

  const toastEl = document.querySelector('.js-toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  // Global capture gate: logout cleanup + account protection when logged out + E-paper/Patrika+ paywall
  document.addEventListener('click', (e) => {
    const signoutConfirmEl = e.target.closest('#signout-modal a[href*="login.html"], .js-confirm-signout');
    if (signoutConfirmEl) {
      performGlobalLogout();
      return;
    }

    if (!isUserLoggedIn()) {
      const epaperLoginTarget = e.target.closest('.js-open-epaper, a[href*="epaper.html"], a[href*="epaper-cities.html"], a[href*="epaper-view.html"]');
      if (epaperLoginTarget) {
        e.preventDefault();
        e.stopImmediatePropagation();
        redirectToLogin(epaperLoginTarget.getAttribute('href') || './epaper.html');
        return;
      }
      const linkEl = e.target.closest('a[href]');
      if (linkEl) {
        const hrefAttr = linkEl.getAttribute('href') || '';
        if (/(?:^|\/)(profile|membership|interests|my-cities|following-authors|saved|notifications|devices)\.html(?:$|[?#])/.test(hrefAttr)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          redirectToLogin(hrefAttr);
          return;
        }
      }
    }

    if (isPatrikaSubscribed()) return;

    const epaperTarget = e.target.closest('.js-open-epaper, a[href*="epaper.html"], a[href*="epaper-cities.html"], a[href*="epaper-view.html"]');
    if (epaperTarget) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const hrefAttr = epaperTarget.getAttribute('href') || './epaper.html';
      redirectToPricing(hrefAttr, 'epaper');
      return;
    }

    const articleCard = e.target.closest('.js-article-trigger');
    const plusLink = e.target.closest('.premium-box a.link-more');
    const isPlusArticle = Boolean(
      e.target.closest('.card-small-plus, .plus-corner-badge') ||
      isPlusArticleElement(articleCard)
    );

    if (isPlusArticle || plusLink) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const targetHref = (plusLink && plusLink.getAttribute('href')) || (articleCard && articleCard.dataset.href) || ('./' + currentPageName + window.location.search);
      redirectToPricing(targetHref, 'plus');
    }
  }, true);

  // ==================== HEADER & NAVIGATION ====================
  const mobileBtn = document.querySelector('.js-mobile-toggle');
  const mobileDrawer = document.querySelector('.js-mobile-drawer');
  const MOBILE_DRAWER_CATEGORIES = [
    {
      label: 'राष्ट्रीय',
      links: [
        { label: 'सभी राष्ट्रीय खबरें', href: './category.html' },
        { label: 'राजनीति', href: './category.html#sec-politics' },
        { label: 'कानून', href: './category.html#sec-law' },
        { label: 'चुनाव', href: './category.html#sec-election' },
      ],
    },
    {
      label: 'क्रिकेट',
      links: [
        { label: 'क्रिकेट व खेल समाचार', href: './index.html#cat-sports' },
        { label: 'CEE विशेष कवरेज', href: './topic.html?topic=CEE' },
      ],
    },
    {
      label: 'बॉलीवुड',
      links: [
        { label: 'मनोरंजन व सिनेमा', href: './index.html#cat-entertainment' },
      ],
    },
    {
      label: 'राजनीति',
      links: [
        { label: 'राष्ट्रीय राजनीति', href: './category.html#sec-politics' },
        { label: 'राज्य समाचार', href: './state.html' },
        { label: 'CJP विशेष कवरेज', href: './topic.html' },
      ],
    },
    {
      label: 'व्यवसाय',
      links: [
        { label: 'बिज़नेस व बाज़ार', href: './index.html#cat-business' },
      ],
    },
    {
      label: 'स्वास्थ्य',
      links: [
        { label: 'स्वास्थ्य व लाइफस्टाइल', href: './index.html#cat-health' },
      ],
    },
    {
      label: 'ज्योतिष',
      links: [
        { label: 'धर्म व ज्योतिष', href: './index.html#cat-religion' },
        { label: 'आज का राशिफल', href: './index.html#rashifal' },
      ],
    },
  ];

  function escapeDrawerText(val) {
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMobileDrawer() {
    if (!mobileDrawer) return;
    const user = getAuthUser();
    const isLogged = Boolean(user && user.loggedIn);
    const displayName = isLogged ? (user.name || user.maskedPhone || 'पत्रिका पाठक') : 'लॉगिन करें';
    const initialChar = isLogged ? (Array.from(displayName.trim())[0] || 'प') : 'लॉ';
    const profileSub = isLogged ? 'प्रोफ़ाइल देखें' : 'प्रोफ़ाइल और सदस्यता देखें';

    mobileDrawer.innerHTML = `
      <div class="mobile-drawer-panel" role="dialog" aria-modal="true" aria-label="मोबाइल नेविगेशन मेनू">
        <button type="button" class="mobile-drawer-close js-mobile-close" aria-label="मेनू बंद करें">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <a href="${isLogged ? './profile.html' : './login.html'}" class="mdrawer-profile ${isLogged ? '' : 'js-drawer-login-link'}">
          <span class="mdrawer-avatar">
            ${escapeDrawerText(initialChar)}
            ${isLogged ? '<img class="mdrawer-avatar-plus" src="./assets/plus-badge-gold.png" alt="" width="24" height="24" />' : ''}
          </span>
          <span class="mdrawer-profile-text">
            <strong class="mdrawer-user-name">${escapeDrawerText(displayName)}</strong>
            <span class="mdrawer-profile-link">${profileSub} <span aria-hidden="true">→</span></span>
          </span>
        </a>

        <div class="mdrawer-cards">
          <a href="./pricing.html" class="mdrawer-promo-card mdrawer-promo-card--gold">
            <span class="mdrawer-promo-copy">
              <strong class="mdrawer-promo-title">पत्रिका प्लस</strong>
              <span class="mdrawer-promo-sub">खास खबर, खास अंदाज में</span>
            </span>
            <span class="mdrawer-plus-circle">
              <img src="./assets/plus-badge-gold.png" alt="" width="24" height="24" />
            </span>
          </a>

          <a href="./index.html#opinion" class="mdrawer-promo-card mdrawer-promo-card--opinion">
            <span class="mdrawer-promo-copy">
              <strong class="mdrawer-promo-title">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M4 4h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 5v2h2V9H7zm4 0v2h6V9h-6z"/>
                </svg>
                ओपिनियन
              </strong>
              <span class="mdrawer-promo-sub">हर मुद्दे पर नया नजरिया</span>
            </span>
            <img class="mdrawer-opinion-portrait" src="./assets/892a05e02a8a423489e018822001673f86583709.png" alt="गुलाब कोठारी" width="76" height="76" />
          </a>
        </div>

        <div class="mdrawer-cats">
          <p class="mdrawer-section-label">न्यूज कैटेगरीज़</p>
          <div class="mdrawer-cat-list">
            ${MOBILE_DRAWER_CATEGORIES.map((cat) => `
              <div class="mdrawer-cat-item">
                <button type="button" class="mdrawer-cat-trigger js-drawer-cat-toggle" aria-expanded="false">
                  <span>${escapeDrawerText(cat.label)}</span>
                  <svg class="mdrawer-cat-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </button>
                <div class="mdrawer-cat-sublinks">
                  ${cat.links.map((l) => `<a href="${l.href}" class="mdrawer-cat-sublink">${escapeDrawerText(l.label)}</a>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="mdrawer-footer-links">
          <a href="./epaper.html" class="mdrawer-chip-link js-open-epaper">ई-पेपर</a>
          <a href="./state.html" class="mdrawer-chip-link">राज्य</a>
          <a href="./app-download.html" class="mdrawer-chip-link">ऐप डाउनलोड</a>
          ${isLogged ? '<button type="button" class="mdrawer-chip-link js-drawer-signout">लॉग आउट</button>' : ''}
        </div>
      </div>
    `;
  }

  function closeMobileDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.remove('is-open');
    document.body.style.overflow = '';
    if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
  }

  if (mobileBtn && mobileDrawer) {
    if (mobileDrawer.parentElement !== document.body) {
      document.body.appendChild(mobileDrawer);
    }
    renderMobileDrawer();
    mobileBtn.addEventListener('click', () => {
      renderMobileDrawer();
      const open = mobileDrawer.classList.toggle('is-open');
      mobileBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    });

    mobileDrawer.addEventListener('click', (e) => {
      if (e.target === mobileDrawer || e.target.closest('.js-mobile-close')) {
        closeMobileDrawer();
        return;
      }
      const catTrigger = e.target.closest('.js-drawer-cat-toggle');
      if (catTrigger) {
        const item = catTrigger.closest('.mdrawer-cat-item');
        if (item) {
          const expanded = item.classList.toggle('is-expanded');
          catTrigger.setAttribute('aria-expanded', String(expanded));
        }
        return;
      }
      if (e.target.closest('.js-drawer-login-link')) {
        e.preventDefault();
        closeMobileDrawer();
        redirectToLogin('./profile.html');
        return;
      }
      if (e.target.closest('.js-drawer-signout')) {
        closeMobileDrawer();
        openModal('signout-modal');
        return;
      }
      if (e.target.closest('a')) {
        closeMobileDrawer();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
        closeMobileDrawer();
      }
    });
  }

  function createBackButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'header-back-btn js-header-back';
    btn.setAttribute('aria-label', 'पीछे जाएं');
    btn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="19" y1="12" x2="5" y2="12"></line>
        <polyline points="12 19 5 12 12 5"></polyline>
      </svg>`;
    return btn;
  }

  function getBackFallbackHref() {
    if (currentPageName === 'epaper-view.html' || currentPageName === 'epaper-cities.html') return './epaper.html';
    if (ACCOUNT_GATED_PAGES.includes(currentPageName) && currentPageName !== 'profile.html') return './profile.html';
    return './index.html';
  }

  function getInnerPageTitle() {
    if (currentPageName === 'shorts.html') return 'शॉर्ट वीडियो';
    if (currentPageName === 'category.html') {
      return document.querySelector('.page-heading-title')?.textContent.trim() || 'राष्ट्रीय';
    }
    if (currentPageName === 'state.html') {
      return document.querySelector('.js-state-heading')?.textContent.trim() || 'राज्य समाचार';
    }
    if (currentPageName === 'topic.html') {
      const qTopic = urlParams.get('topic');
      return (qTopic && qTopic.trim()) || document.querySelector('.breadcrumb-current')?.textContent.trim() || 'विशेष विषय';
    }
    if (currentPageName === 'article.html') {
      return urlParams.get('cat')?.trim() || 'पूरी ख़बर';
    }
    if (currentPageName === 'live.html') return 'लाइव अपडेट';
    if (currentPageName === 'authors.html') return 'पत्रिका लेखक';
    if (currentPageName === 'author.html') {
      return document.querySelector('.js-author-name')?.textContent.trim() || 'लेखक';
    }
    if (currentPageName === 'search.html') return 'खबरें खोजें';
    if (currentPageName === 'app-download.html') return 'पत्रिका ऐप';
    if (currentPageName === 'epaper.html') return 'ई-पेपर';
    if (currentPageName === 'epaper-cities.html') return 'शहर चुनें';
    if (currentPageName === 'epaper-view.html') return 'ई-पेपर रीडर';
    if (currentPageName === 'pricing.html') return 'पत्रिका प्लस';
    if (currentPageName === 'login.html') return 'लॉगिन करें';
    if (currentPageName === 'profile.html') return 'मेरी प्रोफ़ाइल';
    if (currentPageName === 'membership.html') return 'सदस्यता विवरण';
    if (currentPageName === 'interests.html') return 'आपको क्या पसंद है?';
    if (currentPageName === 'my-cities.html') return 'शहर चुनें';
    if (currentPageName === 'following-authors.html') return 'फ़ॉलो किए गए लेखक';
    if (currentPageName === 'saved.html') return 'सेव्ड लिंक्स';
    if (currentPageName === 'notifications.html') return 'सूचना सेटिंग्स';
    if (currentPageName === 'devices.html') return 'मैनेज डिवाइस';
    return (document.title.split('—')[0] || '').trim() || 'पत्रिका';
  }

  function syncHeaderPageTitle() {
    const titleText = getInnerPageTitle();
    document.querySelectorAll('.js-header-page-title').forEach((el) => {
      el.textContent = titleText;
    });
  }

  function createHeaderTitleEl() {
    const span = document.createElement('span');
    span.className = 'header-page-title js-header-page-title';
    span.textContent = getInnerPageTitle();
    return span;
  }

  function initAppHeaderBackButtons() {
    const isHomePage = currentPageName === 'index.html' || currentPageName === '';
    document.body.classList.toggle('is-inner-page', !isHomePage);
    if (currentPageName) {
      const slug = currentPageName.replace(/\.html$/i, '').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
      document.body.classList.add('page-' + slug);
    }
    if (document.querySelector('.account-shell')) {
      document.body.classList.add('page-account');
    }
    if (!isHomePage) {
      document.querySelectorAll('.site-header .navbar-left').forEach((navLeft) => {
        if (!navLeft.querySelector('.js-header-back')) {
          const backBtn = createBackButton();
          navLeft.prepend(backBtn);
          if (!navLeft.querySelector('.js-header-page-title')) {
            backBtn.after(createHeaderTitleEl());
          }
        }
      });
    }

    document.querySelectorAll('.minimal-header .minimal-header-inner').forEach((inner) => {
      const logo = inner.querySelector('.brand-logo');
      if (logo) {
        const existingDesktopImg = logo.querySelector('img:not(.brand-logo-mobile)');
        if (existingDesktopImg && !existingDesktopImg.classList.contains('brand-logo-desktop')) {
          existingDesktopImg.classList.add('brand-logo-desktop');
        }
        if (!logo.querySelector('.brand-logo-mobile')) {
          const mobileMark = document.createElement('img');
          mobileMark.className = 'brand-logo-mobile';
          mobileMark.src = './assets/5030f9b64e6fbf843fe88b7da3b81732907878d3.png';
          mobileMark.alt = 'पत्रिका';
          mobileMark.width = 30;
          mobileMark.height = 30;
          logo.appendChild(mobileMark);
        }

        if (!inner.querySelector('.minimal-header-left')) {
          const leftGroup = document.createElement('div');
          leftGroup.className = 'minimal-header-left';
          if (!isHomePage) {
            leftGroup.appendChild(createBackButton());
            leftGroup.appendChild(createHeaderTitleEl());
          }
          logo.parentNode.insertBefore(leftGroup, logo);
          leftGroup.appendChild(logo);
        }
      }
    });

    document.addEventListener('click', (e) => {
      const backBtn = e.target.closest('.js-header-back');
      if (!backBtn) return;
      e.preventDefault();
      if (document.body.classList.contains('is-profile-editing')) {
        document.body.classList.remove('is-profile-editing');
        const eb = document.querySelector('.js-toggle-profile-edit');
        if (eb) eb.textContent = 'बदलें';
        return;
      }
      let sameOrigin = false;
      try {
        if (document.referrer) {
          sameOrigin = new URL(document.referrer).origin === window.location.origin;
        }
      } catch (_) {}
      if (window.history.length > 1 && sameOrigin && !/login\.html/i.test(document.referrer)) {
        window.history.back();
      } else {
        window.location.href = getBackFallbackHref();
      }
    });
  }

  const NO_BOTTOM_NAV_SUBPAGES = [
    'membership.html',
    'interests.html',
    'my-cities.html',
    'following-authors.html',
    'saved.html',
    'notifications.html',
    'devices.html',
    'login.html',
    'pricing.html',
    'epaper-cities.html',
    'epaper-view.html',
  ];

  function getMobileBottomNavKey() {
    if (currentPageName === 'app-download.html') return 'install';
    if (['epaper.html', 'epaper-cities.html', 'epaper-view.html'].includes(currentPageName)) return 'epaper';
    if (currentPageName === 'shorts.html') return 'shorts';
    if (currentPageName === 'profile.html' || NO_BOTTOM_NAV_SUBPAGES.includes(currentPageName)) {
      return 'you';
    }
    return 'home';
  }

  function injectMobileBottomNav() {
    if (NO_BOTTOM_NAV_SUBPAGES.includes(currentPageName)) {
      document.body.classList.add('has-no-bottom-nav');
      return;
    }
    if (document.querySelector('.mobile-bottom-nav')) return;
    const activeKey = getMobileBottomNavKey();
    const items = [
      {
        key: 'home',
        label: 'होम',
        href: './index.html',
        icon: './assets/nav-home.svg',
        activeIcon: './assets/nav-home-fill.svg',
        cls: '',
      },
      {
        key: 'install',
        label: 'इनस्टॉल ऎप',
        href: './app-download.html',
        icon: './assets/nav-install.svg',
        activeIcon: './assets/nav-install-fill.svg',
        cls: '',
      },
      {
        key: 'epaper',
        label: 'ई-पेपर',
        href: './epaper.html',
        icon: './assets/nav-epaper.svg',
        activeIcon: './assets/nav-epaper-fill.svg',
        cls: 'js-open-epaper',
      },
      {
        key: 'shorts',
        label: 'शॉर्ट्स',
        href: './shorts.html',
        icon: './assets/nav-shorts.svg',
        activeIcon: './assets/nav-shorts-fill.svg',
        cls: '',
      },
      {
        key: 'you',
        label: 'आप',
        href: './profile.html',
        icon: './assets/nav-you.svg',
        activeIcon: './assets/nav-you-fill.svg',
        cls: '',
      },
    ];

    const nav = document.createElement('nav');
    nav.className = 'mobile-bottom-nav';
    nav.setAttribute('aria-label', 'मोबाइल नेविगेशन');
    nav.innerHTML = items.map((item) => {
      const isActive = item.key === activeKey;
      return `
        <a href="${item.href}" class="mbnav-item ${item.cls} ${isActive ? 'is-active' : ''}" ${isActive ? 'aria-current="page"' : ''}>
          <span class="mbnav-icon" aria-hidden="true">
            <img class="mbnav-icon-inactive" src="${item.icon}" alt="" width="18" height="18" />
            <img class="mbnav-icon-active" src="${item.activeIcon}" alt="" width="18" height="18" />
          </span>
          <span class="mbnav-label">${item.label}</span>
        </a>`;
    }).join('');
    document.body.appendChild(nav);
  }

  function initMobileAppPages() {
    // 1. Article & Live native reader enhancements (Screenshot 1)
    if (currentPageName === 'article.html' || currentPageName === 'live.html') {
      const authorNameLine = document.querySelector('.author-bar .author-name-line');
      if (authorNameLine && !authorNameLine.querySelector('.article-author-follow-pill')) {
        const followPill = document.createElement('button');
        followPill.type = 'button';
        followPill.className = 'article-author-follow-pill';
        followPill.textContent = 'फ़ॉलो करें';
        followPill.addEventListener('click', () => {
          const following = followPill.classList.toggle('is-following');
          followPill.textContent = following ? 'फ़ॉलो किया ✓' : 'फ़ॉलो करें';
          showToast(following ? 'लेखक को फ़ॉलो किया गया' : 'अनफ़ॉलो किया गया');
        });
        authorNameLine.appendChild(followPill);
      }

      if (!document.querySelector('.article-mobile-float-bar')) {
        const floatBar = document.createElement('div');
        floatBar.className = 'article-mobile-float-bar';
        floatBar.innerHTML = `
          <button type="button" class="article-mobile-float-btn js-scroll-reactions">
            <img src="./assets/54f6875b2720bbef3fc59b8f7d8b40688c2519dc.svg" alt="" width="18" height="18" />
            <span>प्रतिक्रिया</span>
          </button>
          <button type="button" class="article-mobile-float-btn js-scroll-comments">
            <img src="./assets/2a171529c84551b402ebd09f60c0dfdb65df04f1.svg" alt="" width="18" height="18" />
            <span>कमेंट</span>
          </button>
        `;
        floatBar.querySelector('.js-scroll-reactions')?.addEventListener('click', () => {
          const target = document.querySelector('.js-reactions-group');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          else showToast('प्रतिक्रिया अनुभाग');
        });
        floatBar.querySelector('.js-scroll-comments')?.addEventListener('click', () => {
          const target = document.getElementById('comments') || document.querySelector('.js-comments-list');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else showToast('कमेंट्स देखें');
        });
        document.body.appendChild(floatBar);
      }
    }

    // 2. Profile Mobile Hub (Screenshot 5) toggling seamlessly with Edit Profile form
    if (currentPageName === 'profile.html') {
      const headerInner = document.querySelector('.minimal-header .minimal-header-inner');
      if (headerInner && !headerInner.querySelector('.js-toggle-profile-edit')) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'mobile-profile-edit-btn js-toggle-profile-edit';
        editBtn.textContent = 'बदलें';
        editBtn.addEventListener('click', () => {
          const editing = document.body.classList.toggle('is-profile-editing');
          editBtn.textContent = editing ? 'बंद करें' : 'बदलें';
        });
        headerInner.appendChild(editBtn);
      }

      const mainSection = document.querySelector('.account-shell > section');
      const profileCard = mainSection?.querySelector('.account-card');
      if (mainSection && profileCard && !mainSection.querySelector('.mobile-profile-hub')) {
        const hub = document.createElement('div');
        hub.className = 'mobile-profile-hub';

        function renderProfileHub() {
          const u = getAuthUser() || {};
          const name = u.name || document.querySelector('.js-prof-name')?.value || 'कुलदीप कुमार';
          const initial = Array.from(name.trim())[0] || 'K';
          const phone = u.phone ? `+91 ${u.phone}` : `+91 ${document.querySelector('.js-prof-phone')?.value || '9829056205'}`;
          const gender = u.gender || document.querySelector('.js-gender-group .gender-pill.is-active')?.dataset.gender || 'पुरुष';
          const dob = u.dob || document.querySelector('.js-prof-dob')?.value || '01/01/1990';
          const subActive = isPatrikaSubscribed();

          let interestsCount = 3;
          let citiesCount = 3;
          try {
            const st = JSON.parse(localStorage.getItem('patrika_interests') || 'null');
            if (Array.isArray(st)) interestsCount = st.length;
          } catch (_) {}
          try {
            const sc = JSON.parse(localStorage.getItem('patrika_my_cities') || 'null');
            if (Array.isArray(sc)) citiesCount = sc.length;
          } catch (_) {}

          hub.innerHTML = `
            <div class="mp-hero">
              <div class="mp-avatar-circle">${escapeDrawerText(initial)}</div>
              <h2 class="mp-user-name">${escapeDrawerText(name)}</h2>
              <p class="mp-user-meta">${escapeDrawerText(phone)}</p>
              <p class="mp-user-meta">${escapeDrawerText(gender)} &bull; ${escapeDrawerText(dob)}</p>
            </div>

            <a href="${subActive ? './membership.html' : './pricing.html'}" class="mp-plus-card">
              <span class="mp-plus-left">
                <img src="./assets/plus-badge-gold.png" alt="" width="36" height="36" />
                <span>
                  <strong class="mp-plus-title">पत्रिका प्लस</strong>
                  <span class="mp-plus-sub">${subActive ? 'सक्रिय • वार्षिक सदस्यता' : 'प्रीमियम प्लान चुनें'}</span>
                </span>
              </span>
              <span class="mp-plus-wm" aria-hidden="true">&rsaquo;</span>
            </a>

            <div>
              <h3 class="mp-block-title">एक नज़र में</h3>
              <div class="mp-stats-grid">
                <a href="./interests.html" class="mp-stat-card">
                  <strong class="mp-stat-num" style="color:#2563eb;">${interestsCount}</strong>
                  <span class="mp-stat-label">विषय</span>
                </a>
                <a href="./my-cities.html" class="mp-stat-card">
                  <strong class="mp-stat-num" style="color:#16a34a;">${citiesCount}</strong>
                  <span class="mp-stat-label">शहर</span>
                </a>
                <a href="./following-authors.html" class="mp-stat-card">
                  <strong class="mp-stat-num" style="color:#9333ea;">4</strong>
                  <span class="mp-stat-label">फ़ॉलोइंग</span>
                </a>
                <a href="./index.html" class="mp-stat-card">
                  <strong class="mp-stat-num" style="color:#ea580c;">1</strong>
                  <span class="mp-stat-label">डे स्ट्रीक</span>
                </a>
              </div>
            </div>

            <div>
              <h3 class="mp-block-title">आपकी फ़ीड</h3>
              <div class="mp-group-card">
                <a href="./interests.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffb972,#ce3116);"><img src="./assets/38c921a9125f7a44cd43ac2c30c47f17f650746e.svg" alt="" width="18" height="18" /></span>
                    <span>
                      <strong class="mp-row-title">रुचियाँ</strong>
                      <span class="mp-row-sub">आप ${interestsCount} श्रेणियों को फ़ॉलो करते हैं</span>
                    </span>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <a href="./my-cities.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffde72,#ce8716);"><img src="./assets/0c2a1b1803186aebaba6b747e347db30e655cad7.svg" alt="" width="18" height="18" /></span>
                    <span>
                      <strong class="mp-row-title">शहर</strong>
                      <span class="mp-row-sub">${citiesCount} चुने गए स्थानीय संस्करण</span>
                    </span>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <a href="./following-authors.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#7bd07b,#0e8308);"><img src="./assets/913fbb5cb056473481e99d3ac09b68fae3a41855.svg" alt="" width="18" height="18" /></span>
                    <span>
                      <strong class="mp-row-title">लेखक</strong>
                      <span class="mp-row-sub">आपके पसंदीदा संपादक व रिपोर्टर</span>
                    </span>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <a href="./saved.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#c8db57,#909a04);"><img src="./assets/54d467f987423f7f7d221f6c66ccb934d7a4a1e1.svg" alt="" width="18" height="18" /></span>
                    <span>
                      <strong class="mp-row-title">सेव्ड लिंक्स</strong>
                      <span class="mp-row-sub">बाद में पढ़ने के लिए सुरक्षित ख़बरें</span>
                    </span>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <a href="./membership.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#57dbcc,#04959a);"><img src="./assets/14d60166dd7db6136d3f52769c921cb681b5c134.svg" alt="" width="18" height="18" /></span>
                    <span>
                      <strong class="mp-row-title">मेंबरशिप डिटेल्स</strong>
                      <span class="mp-row-sub">प्लान और पेमेंट इतिहास देखें</span>
                    </span>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
              </div>
            </div>

            <div>
              <h3 class="mp-block-title">खाता</h3>
              <div class="mp-group-card">
                <div class="mp-row" style="cursor:default;">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#72e0ff,#1675ce);"><img src="./assets/294458528409c4f9e3c15ba3bd15f308b9b2ff97.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">थीम</strong>
                  </span>
                  <div class="sidebar-theme-switch">
                    <button type="button" class="sidebar-theme-btn is-active js-set-theme" data-theme="light">लाइट</button>
                    <button type="button" class="sidebar-theme-btn js-set-theme" data-theme="dark">डार्क</button>
                  </div>
                </div>
                <a href="./notifications.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#57dbcc,#04959a);"><img src="./assets/2236dc8a68c3218e69a504382715db7d78c9f84a.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">सूचना सेटिंग्स</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <a href="./devices.html" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#72bbff,#163bce);"><img src="./assets/900394bb43cad5042e5ae720af12ae19ee1a818c.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">डिवाइस</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
              </div>
            </div>

            <div>
              <h3 class="mp-block-title">नीति और सहायता</h3>
              <div class="mp-group-card">
                <button type="button" class="mp-row js-account-info-toast" data-msg="आपका डेटा एंड-टू-एंड सुरक्षित है।">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#8d8ffb,#9416ce);"><img src="./assets/aec8aae1e53e1019628a9dfa850b7dce3a4ea675.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">प्राइवेसी और डेटा</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </button>
                <button type="button" class="mp-row js-account-info-toast" data-msg="पत्रिका डिजिटल सेवा नियम व शर्तें सक्रिय हैं।">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#f98dfb,#ce1666);"><img src="./assets/1017a1225aa719449a948c0a53e4b30314f6f5d8.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">नियम एवं शर्तें</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </button>
                <a href="./pricing.html#faq" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ff7272,#ce1616);"><img src="./assets/0628664e08c0aa4161aa139ee20d7e5286228451.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">सामान्य प्रश्न</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
                <button type="button" class="mp-row js-account-info-toast" data-msg="फ़ीडबैक के लिए धन्यवाद — हमारी संपादकीय टीम को आपका संदेश मिला।">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffb972,#ce3116);"><img src="./assets/0c2a1b1803186aebaba6b747e347db30e655cad7.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">फ़ीडबैक फ़ॉर्म</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </button>
                <button type="button" class="mp-row js-account-info-toast" data-msg="सहायता ईमेल: support@patrika.com • टोल-फ्री: 1800-180-7800">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffde72,#ce8716);"><img src="./assets/0c2a1b1803186aebaba6b747e347db30e655cad7.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">संपर्क करें</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </button>
                <a href="./pricing.html#faq" class="mp-row">
                  <span class="mp-row-left">
                    <span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#7bd07b,#0e8308);"><img src="./assets/a49e76788f06d31dbf6d7d368402d0a2b94bc6e7.svg" alt="" width="18" height="18" /></span>
                    <strong class="mp-row-title">रिफ़ंड नीति</strong>
                  </span>
                  <img src="./assets/dd9a44565fad21088a5cf5e9031454bbbc5bf3f1.svg" alt="" width="20" height="20" />
                </a>
              </div>
            </div>

            <button type="button" class="sidebar-signout-btn js-open-signout-modal" style="border:none;cursor:pointer;width:100%;">
              <img src="./assets/6c94fd5da4736654707d8b65745bd73fc8c772f0.svg" alt="" width="18" height="18" />
              <span>साइन आउट</span>
            </button>
          `;
        }

        renderProfileHub();
        profileCard.before(hub);

        profileCard.querySelector('form')?.addEventListener('submit', () => {
          setTimeout(() => {
            renderProfileHub();
            hub.querySelectorAll('.js-set-theme').forEach((btn) => {
              btn.addEventListener('click', () => applyTheme(btn.dataset.theme === 'dark' ? 'dark' : 'light'));
            });
            hub.querySelectorAll('.js-account-info-toast').forEach((btn) => {
              btn.addEventListener('click', () => showToast(btn.dataset.msg || 'सेटिंग्स अपडेट की गईं'));
            });
            hub.querySelectorAll('.js-open-signout-modal').forEach((btn) => {
              btn.addEventListener('click', (e) => {
                e.preventDefault();
                openModal('signout-modal');
              });
            });
            document.body.classList.remove('is-profile-editing');
            const eb = document.querySelector('.js-toggle-profile-edit');
            if (eb) eb.textContent = 'बदलें';
          }, 20);
        });
        profileCard.querySelector('button[type="reset"]')?.addEventListener('click', () => {
          document.body.classList.remove('is-profile-editing');
          const eb = document.querySelector('.js-toggle-profile-edit');
          if (eb) eb.textContent = 'बदलें';
        });
      }
    }
  }

  initAppHeaderBackButtons();
  injectMobileBottomNav();
  initMobileAppPages();

  const moreToggle = document.querySelector('.js-more-toggle');
  const moreMenu = document.querySelector('.js-more-menu');
  if (moreToggle && moreMenu) {
    moreToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = moreMenu.classList.toggle('is-open');
      moreToggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', () => {
      moreMenu.classList.remove('is-open');
      moreToggle.setAttribute('aria-expanded', 'false');
    });
  }

  document.querySelectorAll('.nav-pills > a.nav-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.nav-pills > a.nav-pill').forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
    });
  });

  // ==================== CATEGORY TABS ====================
  document.querySelectorAll('.js-tab-group').forEach((group) => {
    const buttons = group.querySelectorAll('.tab-pill');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });
  });

  // ==================== RASHIFAL CAROUSEL ====================
  const rashifalList = (window.PATRIKA_DATA && window.PATRIKA_DATA.rashifal) || [];
  let zodiacIndex = 0;
  const zName = document.querySelector('.js-zodiac-name');
  const zMood = document.querySelector('.js-zodiac-mood');
  const zDesc = document.querySelector('.js-zodiac-desc');
  const zColor = document.querySelector('.js-zodiac-color');
  const zNumber = document.querySelector('.js-zodiac-number');
  const zTime = document.querySelector('.js-zodiac-time');
  const zIcon = document.querySelector('.js-zodiac-icon');

  function renderZodiac() {
    if (!rashifalList.length) return;
    const item = rashifalList[zodiacIndex];
    if (zName) zName.textContent = item.name;
    if (zMood) zMood.textContent = item.mood;
    if (zDesc) zDesc.textContent = item.desc;
    if (zColor) zColor.textContent = item.color;
    if (zNumber) zNumber.textContent = item.number;
    if (zTime) zTime.textContent = item.time;
    if (zIcon) {
      zIcon.src = item.icon;
      zIcon.alt = item.name;
    }
  }

  document.querySelector('.js-zodiac-prev')?.addEventListener('click', () => {
    if (!rashifalList.length) return;
    zodiacIndex = (zodiacIndex - 1 + rashifalList.length) % rashifalList.length;
    renderZodiac();
  });

  document.querySelector('.js-zodiac-next')?.addEventListener('click', () => {
    if (!rashifalList.length) return;
    zodiacIndex = (zodiacIndex + 1) % rashifalList.length;
    renderZodiac();
  });

  // ==================== MODALS ====================
  function openModal(id) {
    if (id === 'article-modal') return;
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeAllModals() {
    document.querySelectorAll('.js-modal.is-open').forEach((m) => m.classList.remove('is-open'));
    document.body.style.overflow = '';
    const vEl = document.querySelector('#video-modal .js-video-player');
    if (vEl && !vEl.paused) {
      vEl.pause();
    }
  }

  document.querySelectorAll('.js-close-modal').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  document.querySelectorAll('.js-modal').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  // Navigate directly to the full article page when any news item is clicked
  function openArticle({ title, category, time, image, summary, isPlus, href }) {
    if (isPlus && !isPatrikaSubscribed()) {
      redirectToPricing('./' + currentPageName + window.location.search, 'plus');
      return;
    }
    if (href && href !== '#' && !/^javascript:/i.test(href) && !/^(?:\.\/)?article\.html$/i.test(href.trim())) {
      window.location.href = href;
      return;
    }
    const params = new URLSearchParams({
      title: title || '',
      cat: category || 'राजनीति',
      time: time || 'अभी',
      img: image || '',
      summary: summary || '',
    });
    if (isPlus) params.set('plus', '1');
    window.location.href = './article.html?' + params.toString();
  }

  document.querySelectorAll('.js-article-trigger').forEach((card) => {
    card.addEventListener('click', (e) => {
      const nestedLink = e.target.closest('a[href]');
      if (nestedLink && nestedLink !== card && !nestedLink.classList.contains('js-article-trigger')) {
        return;
      }
      e.preventDefault();
      const rawHref = card.dataset.href || (card.tagName === 'A' ? card.getAttribute('href') : '');
      const isPlus = isPlusArticleElement(card);
      openArticle({
        title: card.dataset.title,
        category: card.dataset.category,
        time: card.dataset.time,
        image: card.dataset.image,
        summary: card.dataset.summary,
        isPlus,
        href: rawHref,
      });
    });
  });

  // Short Video / Reel Viewer Modal (2788:15104 — Real MP4 playback, mute/unmute, tap play/pause, filled like, swipe up/down)
  const SHORT_VIDEOS = [
    './assets/videos/short-1.mp4',
    './assets/videos/short-3.mp4',
    './assets/videos/short-4.mp4',
    './assets/videos/short-5.mp4',
    './assets/videos/short-2.mp4',
  ];

  const ICON_HEART_OUTLINE = '<svg viewBox="0 0 22 22" width="26" height="26" fill="none" aria-hidden="true"><path d="M17.875 11.5243L11 18.3333L4.125 11.5243C3.67153 11.0831 3.31434 10.5527 3.07592 9.96658C2.8375 9.38049 2.72302 8.75137 2.73968 8.11886C2.75634 7.48634 2.90378 6.86412 3.17273 6.29139C3.44167 5.71866 3.82629 5.20782 4.30236 4.79103C4.77843 4.37425 5.33565 4.06055 5.93891 3.86969C6.54217 3.67883 7.17842 3.61495 7.80759 3.68207C8.43675 3.74918 9.04521 3.94584 9.59464 4.25966C10.1441 4.57348 10.6226 4.99767 11 5.5055C11.3791 5.00135 11.8581 4.58088 12.4072 4.27039C12.9562 3.9599 13.5635 3.76608 14.1909 3.70106C14.8183 3.63604 15.4523 3.70122 16.0534 3.89253C16.6544 4.08383 17.2095 4.39713 17.6839 4.81283C18.1583 5.22853 18.5418 5.73768 18.8104 6.3084C19.079 6.87913 19.2268 7.49914 19.2448 8.12965C19.2627 8.76016 19.1503 9.38758 18.9146 9.97265C18.6789 10.5577 18.325 11.0878 17.875 11.5298Z" stroke="white" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_HEART_FILLED = '<svg viewBox="0 0 22 22" width="26" height="26" fill="#e11d2a" aria-hidden="true"><path d="M17.875 11.5243L11 18.3333L4.125 11.5243C3.67153 11.0831 3.31434 10.5527 3.07592 9.96658C2.8375 9.38049 2.72302 8.75137 2.73968 8.11886C2.75634 7.48634 2.90378 6.86412 3.17273 6.29139C3.44167 5.71866 3.82629 5.20782 4.30236 4.79103C4.77843 4.37425 5.33565 4.06055 5.93891 3.86969C6.54217 3.67883 7.17842 3.61495 7.80759 3.68207C8.43675 3.74918 9.04521 3.94584 9.59464 4.25966C10.1441 4.57348 10.6226 4.99767 11 5.5055C11.3791 5.00135 11.8581 4.58088 12.4072 4.27039C12.9562 3.9599 13.5635 3.76608 14.1909 3.70106C14.8183 3.63604 15.4523 3.70122 16.0534 3.89253C16.6544 4.08383 17.2095 4.39713 17.6839 4.81283C18.1583 5.22853 18.5418 5.73768 18.8104 6.3084C19.079 6.87913 19.2268 7.49914 19.2448 8.12965C19.2627 8.76016 19.1503 9.38758 18.9146 9.97265C18.6789 10.5577 18.325 11.0878 17.875 11.5298Z" fill="#e11d2a" stroke="#e11d2a" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_SOUND_MUTED = '<svg viewBox="0 0 22 22" width="20" height="20" fill="none" aria-hidden="true"><path d="M5.5 13.75H3.66667C3.42355 13.75 3.19039 13.6534 3.01849 13.4815C2.84658 13.3096 2.75 13.0764 2.75 12.8333V9.16667C2.75 8.92355 2.84658 8.69039 3.01849 8.51849C3.19039 8.34658 3.42355 8.25 3.66667 8.25H5.5L8.70833 4.125C8.78845 3.96938 8.92159 3.84755 9.0837 3.78152C9.2458 3.71549 9.42618 3.70962 9.59223 3.76497C9.75828 3.82032 9.89906 3.93324 9.98913 4.08333C10.0792 4.23341 10.1126 4.41076 10.0833 4.58333V17.4167C10.1126 17.5892 10.0792 17.7666 9.98913 17.9167C9.89906 18.0668 9.75828 18.1797 9.59223 18.235C9.42618 18.2904 9.2458 18.2845 9.0837 18.2185C8.92159 18.1525 8.78845 18.0306 8.70833 17.875L5.5 13.75Z" stroke="white" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.6667 9.16667L18.3333 12.8333M18.3333 9.16667L14.6667 12.8333" stroke="white" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_SOUND_ON = '<svg viewBox="0 0 22 22" width="20" height="20" fill="none" aria-hidden="true"><path d="M5.5 13.75H3.66667C3.42355 13.75 3.19039 13.6534 3.01849 13.4815C2.84658 13.3096 2.75 13.0764 2.75 12.8333V9.16667C2.75 8.92355 2.84658 8.69039 3.01849 8.51849C3.19039 8.34658 3.42355 8.25 3.66667 8.25H5.5L8.70833 4.125C8.78845 3.96938 8.92159 3.84755 9.0837 3.78152C9.2458 3.71549 9.42618 3.70962 9.59223 3.76497C9.75828 3.82032 9.89906 3.93324 9.98913 4.08333C10.0792 4.23341 10.1126 4.41076 10.0833 4.58333V17.4167C10.1126 17.5892 10.0792 17.7666 9.98913 17.9167C9.89906 18.0668 9.75828 18.1797 9.59223 18.235C9.42618 18.2904 9.2458 18.2845 9.0837 18.2185C8.92159 18.1525 8.78845 18.0306 8.70833 17.875L5.5 13.75Z" stroke="white" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.2 8.25C15.05 9.15 15.5 10.05 15.5 11C15.5 11.95 15.05 12.85 14.2 13.75M16.8 5.9C18.35 7.45 19.2 9.15 19.2 11C19.2 12.85 18.35 14.55 16.8 16.1" stroke="white" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_PLAY_BIG = '<svg viewBox="0 0 24 24" width="28" height="28" fill="white" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
  const ICON_PAUSE_BIG = '<svg viewBox="0 0 24 24" width="26" height="26" fill="white" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';

  const videoModalEl = document.getElementById('video-modal');
  const vidImg = document.querySelector('.js-video-img');
  const vidTitle = document.querySelector('.js-video-title');
  const reelStage = document.querySelector('#video-modal .reel-card-stage');
  const reelTopControls = document.querySelector('#video-modal .reel-top-controls');
  const muteBtn = document.querySelector('#video-modal .js-reel-mute');
  const likeBtn = document.querySelector('#video-modal .js-reel-like');
  const videoTriggers = Array.from(document.querySelectorAll('.short-card.js-video-trigger'));

  // Inline horizontal video player inside .yt-embed-card (never opens Short Video modal)
  document.querySelectorAll('.yt-embed-card').forEach((card) => {
    card.querySelectorAll('.js-inline-yt-play').forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (card.querySelector('.yt-inline-player-wrap')) return;
        const wrap = document.createElement('div');
        wrap.className = 'yt-inline-player-wrap';
        const video = document.createElement('video');
        video.className = 'yt-inline-video';
        video.src = trigger.dataset.video || './assets/videos/short-1.mp4';
        if (trigger.dataset.image) video.poster = trigger.dataset.image;
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'yt-inline-close';
        closeBtn.setAttribute('aria-label', 'वीडियो बंद करें');
        closeBtn.textContent = '✕';
        closeBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          video.pause();
          wrap.remove();
        });
        wrap.appendChild(video);
        wrap.appendChild(closeBtn);
        card.appendChild(wrap);
        video.play().catch(() => {});
      });
    });
  });
  let activeReelIndex = 0;
  let isReelMuted = false;
  const likedReels = new Set();

  let reelAmbientBg = null;
  let reelCounterEl = null;
  let reelSwipeHintEl = null;
  let vidPlayer = null;
  let tapIndicatorEl = null;
  let tapIndicatorTimer = null;
  let progressFillEl = null;

  if (videoModalEl) {
    reelAmbientBg = document.createElement('img');
    reelAmbientBg.className = 'reel-ambient-bg';
    reelAmbientBg.alt = '';
    reelAmbientBg.setAttribute('aria-hidden', 'true');
    videoModalEl.insertBefore(reelAmbientBg, videoModalEl.firstChild);

    if (reelTopControls) {
      reelCounterEl = document.createElement('span');
      reelCounterEl.className = 'reel-counter-pill js-reel-counter';
      reelCounterEl.textContent = `1 / ${Math.max(videoTriggers.length, 1)}`;
      const closeControlBtn = reelTopControls.querySelector('.js-close-modal');
      if (closeControlBtn && closeControlBtn.nextSibling) {
        reelTopControls.insertBefore(reelCounterEl, closeControlBtn.nextSibling);
      } else {
        reelTopControls.appendChild(reelCounterEl);
      }
    }

    if (reelStage) {
      vidPlayer = document.createElement('video');
      vidPlayer.className = 'reel-stage-video js-video-player';
      vidPlayer.setAttribute('playsinline', '');
      vidPlayer.playsInline = true;
      vidPlayer.loop = true;
      vidPlayer.preload = 'auto';
      if (vidImg && vidImg.nextSibling) {
        reelStage.insertBefore(vidPlayer, vidImg.nextSibling);
      } else {
        reelStage.appendChild(vidPlayer);
      }

      tapIndicatorEl = document.createElement('div');
      tapIndicatorEl.className = 'reel-tap-indicator js-reel-tap-indicator';
      tapIndicatorEl.innerHTML = ICON_PLAY_BIG;
      reelStage.appendChild(tapIndicatorEl);

      const progressTrack = document.createElement('div');
      progressTrack.className = 'reel-progress-track';
      progressFillEl = document.createElement('div');
      progressFillEl.className = 'reel-progress-fill';
      progressTrack.appendChild(progressFillEl);
      reelStage.appendChild(progressTrack);

      vidPlayer.addEventListener('timeupdate', () => {
        if (progressFillEl && vidPlayer.duration > 0) {
          progressFillEl.style.width = `${(vidPlayer.currentTime / vidPlayer.duration) * 100}%`;
        }
      });

      vidPlayer.addEventListener('pause', () => {
        if (tapIndicatorEl && videoModalEl.classList.contains('is-open')) {
          clearTimeout(tapIndicatorTimer);
          tapIndicatorEl.innerHTML = ICON_PLAY_BIG;
          tapIndicatorEl.classList.add('is-visible');
        }
      });

      vidPlayer.addEventListener('play', () => {
        if (tapIndicatorEl) {
          tapIndicatorEl.classList.remove('is-visible');
        }
      });

      reelSwipeHintEl = document.createElement('div');
      reelSwipeHintEl.className = 'reel-swipe-hint js-reel-swipe-hint';
      reelSwipeHintEl.innerHTML = '<span>↑↓ ऊपर / नीचे स्वाइप करें</span>';
      reelStage.appendChild(reelSwipeHintEl);
    }
  }

  function syncMuteUI() {
    if (!muteBtn) return;
    muteBtn.dataset.muted = String(isReelMuted);
    muteBtn.setAttribute('aria-pressed', String(isReelMuted));
    muteBtn.setAttribute('aria-label', isReelMuted ? 'आवाज़ चालू करें' : 'म्यूट करें');
    muteBtn.innerHTML = isReelMuted ? ICON_SOUND_MUTED : ICON_SOUND_ON;
  }

  function syncLikeUI() {
    if (!likeBtn) return;
    const isLiked = likedReels.has(activeReelIndex);
    likeBtn.classList.toggle('is-liked', isLiked);
    likeBtn.setAttribute('aria-pressed', String(isLiked));
    const existingSvg = likeBtn.querySelector('svg, img');
    if (existingSvg) {
      const wrap = document.createElement('span');
      wrap.innerHTML = isLiked ? ICON_HEART_FILLED : ICON_HEART_OUTLINE;
      existingSvg.replaceWith(wrap.firstElementChild);
    }
    const lbl = likeBtn.querySelector('.js-reel-like-label');
    if (lbl) lbl.textContent = isLiked ? 'Liked' : 'Like';
  }

  function flashTapIndicator(iconHtml, persist) {
    if (!tapIndicatorEl) return;
    clearTimeout(tapIndicatorTimer);
    tapIndicatorEl.innerHTML = iconHtml;
    tapIndicatorEl.classList.add('is-visible');
    if (!persist) {
      tapIndicatorTimer = setTimeout(() => {
        if (vidPlayer && !vidPlayer.paused) {
          tapIndicatorEl.classList.remove('is-visible');
        }
      }, 520);
    }
  }

  function toggleReelPlayPause() {
    if (!vidPlayer) return;
    if (vidPlayer.paused) {
      vidPlayer.play().catch(() => {});
      flashTapIndicator(ICON_PAUSE_BIG, false);
    } else {
      vidPlayer.pause();
      flashTapIndicator(ICON_PLAY_BIG, true);
    }
  }

  function animateReelTransition(direction) {
    if (!reelStage || !direction) return;
    reelStage.classList.remove('is-slide-up', 'is-slide-down');
    void reelStage.offsetWidth;
    reelStage.classList.add(direction === 'up' ? 'is-slide-up' : 'is-slide-down');
    if (reelSwipeHintEl) reelSwipeHintEl.classList.add('is-faded');
  }

  function showReelByIndex(idx, direction) {
    if (!videoTriggers.length) return;
    activeReelIndex = (idx + videoTriggers.length) % videoTriggers.length;
    const item = videoTriggers[activeReelIndex];
    const imgSrc = item.dataset.image || '';
    const videoSrc = item.dataset.video || SHORT_VIDEOS[activeReelIndex % SHORT_VIDEOS.length];
    if (vidImg) vidImg.src = imgSrc;
    if (reelAmbientBg) reelAmbientBg.src = imgSrc;
    if (vidTitle) vidTitle.textContent = item.dataset.title || '';
    if (reelCounterEl) reelCounterEl.textContent = `${activeReelIndex + 1} / ${videoTriggers.length}`;
    if (progressFillEl) progressFillEl.style.width = '0%';
    if (tapIndicatorEl) tapIndicatorEl.classList.remove('is-visible');

    if (vidPlayer) {
      vidPlayer.poster = imgSrc;
      vidPlayer.muted = isReelMuted;
      if (vidPlayer.getAttribute('src') !== videoSrc) {
        vidPlayer.src = videoSrc;
      } else {
        vidPlayer.currentTime = 0;
      }
      const playPromise = vidPlayer.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          isReelMuted = true;
          vidPlayer.muted = true;
          syncMuteUI();
          vidPlayer.play().catch(() => {});
        });
      }
    }

    syncMuteUI();
    syncLikeUI();
    if (direction) animateReelTransition(direction);
  }

  videoTriggers.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (reelSwipeHintEl) reelSwipeHintEl.classList.remove('is-faded');
      showReelByIndex(idx);
      openModal('video-modal');
    });
  });

  document.querySelector('.js-open-fullscreen-reel')?.addEventListener('click', () => {
    if (reelSwipeHintEl) reelSwipeHintEl.classList.remove('is-faded');
    showReelByIndex(0);
    openModal('video-modal');
  });

  document.querySelector('.js-reel-prev')?.addEventListener('click', () => {
    showReelByIndex(activeReelIndex - 1, 'down');
  });

  document.querySelector('.js-reel-next')?.addEventListener('click', () => {
    showReelByIndex(activeReelIndex + 1, 'up');
  });

  likeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (likedReels.has(activeReelIndex)) {
      likedReels.delete(activeReelIndex);
      showToast('लाइक हटाया गया');
    } else {
      likedReels.add(activeReelIndex);
      showToast('वीडियो को लाइक किया गया');
    }
    syncLikeUI();
  });

  muteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    isReelMuted = !isReelMuted;
    if (vidPlayer) vidPlayer.muted = isReelMuted;
    syncMuteUI();
    showToast(isReelMuted ? 'वीडियो म्यूट किया गया' : 'वीडियो की आवाज़ चालू की गई');
  });

  syncMuteUI();
  syncLikeUI();

  // Swipe up / swipe down + tap-to-play/pause (touch + pointer drag) + wheel + keyboard inside #video-modal
  if (videoModalEl && reelStage) {
    if (vidImg) vidImg.draggable = false;
    reelStage.addEventListener('dragstart', (e) => e.preventDefault());
    let dragActive = false;
    let dragStartY = 0;
    let dragDeltaY = 0;
    let maxDragDist = 0;
    let wheelLock = false;
    let swipeHandledByPointer = false;

    const resetStageTransform = () => {
      reelStage.style.transition = 'transform 0.2s ease';
      reelStage.style.transform = '';
      setTimeout(() => {
        if (!dragActive) reelStage.style.transition = '';
      }, 210);
    };

    const finishSwipe = (deltaY, movedDist) => {
      reelStage.style.transition = '';
      reelStage.style.transform = '';
      if (deltaY <= -45) {
        showReelByIndex(activeReelIndex + 1, 'up');
      } else if (deltaY >= 45) {
        showReelByIndex(activeReelIndex - 1, 'down');
      } else if (movedDist < 10) {
        toggleReelPlayPause();
      } else if (Math.abs(deltaY) > 4) {
        resetStageTransform();
      }
    };

    reelStage.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.target.closest('button, a')) return;
      swipeHandledByPointer = true;
      dragActive = true;
      dragStartY = e.clientY;
      dragDeltaY = 0;
      maxDragDist = 0;
      reelStage.style.transition = 'none';
      if (reelStage.setPointerCapture) {
        try { reelStage.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    reelStage.addEventListener('pointermove', (e) => {
      if (!dragActive || !e.isPrimary) return;
      dragDeltaY = e.clientY - dragStartY;
      maxDragDist = Math.max(maxDragDist, Math.abs(dragDeltaY));
      if (maxDragDist >= 6) {
        reelStage.style.transform = `translateY(${Math.max(-140, Math.min(140, dragDeltaY * 0.45))}px)`;
      }
    });

    const onPointerDone = (e) => {
      if (!dragActive || !e.isPrimary) return;
      dragActive = false;
      finishSwipe(dragDeltaY, maxDragDist);
      dragDeltaY = 0;
      maxDragDist = 0;
    };

    reelStage.addEventListener('pointerup', onPointerDone);
    reelStage.addEventListener('pointercancel', onPointerDone);

    // Touch fallback for synthetic touch events without pointermove
    let touchStartY = 0;
    let touchDeltaY = 0;
    let maxTouchDist = 0;
    reelStage.addEventListener('touchstart', (e) => {
      if (e.target.closest('button, a') || !e.touches.length) return;
      touchStartY = e.touches[0].clientY;
      touchDeltaY = 0;
      maxTouchDist = 0;
    }, { passive: true });

    reelStage.addEventListener('touchmove', (e) => {
      if (!e.touches.length || e.target.closest('button, a')) return;
      touchDeltaY = e.touches[0].clientY - touchStartY;
      maxTouchDist = Math.max(maxTouchDist, Math.abs(touchDeltaY));
      if (Math.abs(touchDeltaY) > 8) e.preventDefault();
      if (!swipeHandledByPointer && maxTouchDist >= 6) {
        reelStage.style.transition = 'none';
        reelStage.style.transform = `translateY(${Math.max(-140, Math.min(140, touchDeltaY * 0.45))}px)`;
      }
    }, { passive: false });

    reelStage.addEventListener('touchend', (e) => {
      if (!swipeHandledByPointer && !e.target.closest('button, a')) {
        finishSwipe(touchDeltaY, maxTouchDist);
      }
      swipeHandledByPointer = false;
      touchDeltaY = 0;
      maxTouchDist = 0;
    }, { passive: true });

    videoModalEl.addEventListener('wheel', (e) => {
      if (!videoModalEl.classList.contains('is-open') || wheelLock) return;
      if (Math.abs(e.deltaY) < 18) return;
      e.preventDefault();
      wheelLock = true;
      if (e.deltaY > 0) {
        showReelByIndex(activeReelIndex + 1, 'up');
      } else {
        showReelByIndex(activeReelIndex - 1, 'down');
      }
      setTimeout(() => { wheelLock = false; }, 360);
    }, { passive: false });

    document.addEventListener('keydown', (e) => {
      if (!videoModalEl.classList.contains('is-open')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        showReelByIndex(activeReelIndex + 1, 'up');
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        showReelByIndex(activeReelIndex - 1, 'down');
      } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleReelPlayPause();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        muteBtn?.click();
      }
    });
  }

  // Search Modal (2611:48702) + Recent Searches + Styled Empty State
  const RECENT_SEARCH_KEY = 'patrika_recent_searches';

  function loadRecentSearches() {
    try {
      const raw = localStorage.getItem(RECENT_SEARCH_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecentSearch(rawQuery) {
    const clean = (rawQuery || '').trim();
    if (!clean) return loadRecentSearches();
    const next = [clean, ...loadRecentSearches().filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  function removeRecentSearch(term) {
    const next = loadRecentSearches().filter((item) => item !== term);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  function clearRecentSearches() {
    try {
      localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch (_) {}
  }

  const searchModalEl = document.getElementById('search-modal');
  const searchFormEl = document.querySelector('#search-modal .js-search-form');
  const searchInput = document.querySelector('#search-modal .js-search-input');
  const searchResults = document.querySelector('#search-modal .js-search-results');
  const trendingBlock = document.querySelector('#search-modal .trending-topics-list');
  const trendingHead = document.querySelector('#search-modal .trending-topics-head');
  const allArticles = Array.from(document.querySelectorAll('.js-article-trigger')).map((el) => ({
    title: el.dataset.title || '',
    category: el.dataset.category || '',
    time: el.dataset.time || '',
    image: el.dataset.image || '',
    summary: el.dataset.summary || '',
    isPlus: isPlusArticleElement(el),
  }));

  let recentBlock = null;
  if (searchModalEl && searchFormEl) {
    recentBlock = document.createElement('div');
    recentBlock.className = 'recent-searches-wrap js-recent-searches is-hidden';
    recentBlock.innerHTML = `
      <div class="recent-searches-head">
        <span class="recent-searches-title">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
          <span>हाल की खोजें</span>
        </span>
        <button type="button" class="recent-clear-btn js-clear-recent-searches">सब हटाएँ</button>
      </div>
      <div class="recent-chips-row js-recent-chips"></div>`;
    searchFormEl.insertAdjacentElement('afterend', recentBlock);

    recentBlock.querySelector('.js-clear-recent-searches')?.addEventListener('click', () => {
      clearRecentSearches();
      renderRecentSearches();
      showToast('हाल की खोजें हटा दी गईं');
    });
  }

  function renderRecentSearches() {
    if (!recentBlock) return;
    const items = loadRecentSearches();
    const row = recentBlock.querySelector('.js-recent-chips');
    const queryVal = (searchInput?.value || '').trim();
    const shouldShow = items.length > 0 && (!queryVal || (searchResults && Boolean(searchResults.querySelector('.search-empty-card'))));
    recentBlock.classList.toggle('is-hidden', !shouldShow);
    if (!row) return;
    row.innerHTML = '';
    items.forEach((term) => {
      const chip = document.createElement('div');
      chip.className = 'recent-search-chip';
      chip.setAttribute('role', 'button');
      chip.setAttribute('tabindex', '0');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = term;

      const remBtn = document.createElement('button');
      remBtn.type = 'button';
      remBtn.className = 'recent-chip-remove';
      remBtn.setAttribute('aria-label', `${term} हटाएँ`);
      remBtn.textContent = '×';
      remBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeRecentSearch(term);
        renderRecentSearches();
      });

      const activateChip = () => {
        if (searchInput) {
          searchInput.value = term;
          searchInput.focus();
        }
        saveRecentSearch(term);
        renderSearch(term);
      };

      chip.addEventListener('click', activateChip);
      chip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateChip();
        }
      });

      chip.appendChild(labelSpan);
      chip.appendChild(remBtn);
      row.appendChild(chip);
    });
  }

  function renderSearch(query) {
    if (!searchResults) {
      renderRecentSearches();
      return;
    }
    const rawQ = (query || '').trim();
    const q = rawQ.toLowerCase();
    if (!q) {
      if (trendingBlock) trendingBlock.style.display = '';
      if (trendingHead) trendingHead.style.display = '';
      searchResults.innerHTML = '';
      renderRecentSearches();
      return;
    }
    if (trendingBlock) trendingBlock.style.display = 'none';
    if (trendingHead) trendingHead.style.display = 'none';

    const matches = allArticles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q)
    );

    searchResults.innerHTML = '';
    if (!matches.length) {
      const card = document.createElement('div');
      card.className = 'search-empty-card';
      card.innerHTML = `
        <span class="search-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8.5" y1="8.5" x2="13.5" y2="13.5"/></svg>
        </span>
        <h3 class="search-empty-title"></h3>
        <p class="search-empty-desc">कृपया दूसरा शब्द आज़माएँ या सभी खबरों के आर्काइव में खोजें।</p>
        <div class="search-empty-actions">
          <button type="button" class="search-empty-btn search-empty-btn--ghost js-search-reset">खोज साफ़ करें</button>
          <a href="./search.html?q=${encodeURIComponent(rawQ)}" class="search-empty-btn search-empty-btn--primary js-search-all-link">सभी खबरों में खोजें →</a>
        </div>`;
      card.querySelector('.search-empty-title').textContent = `"${rawQ}" से जुड़ी कोई खबर नहीं मिली`;
      card.querySelector('.js-search-reset')?.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        renderSearch('');
      });
      card.querySelector('.js-search-all-link')?.addEventListener('click', () => {
        saveRecentSearch(rawQ);
      });
      searchResults.appendChild(card);
      renderRecentSearches();
      return;
    }

    renderRecentSearches();
    matches.slice(0, 6).forEach((item) => {
      const div = document.createElement('div');
      div.className = 'search-result-item';
      div.innerHTML = `
        <div class="meta-line" style="margin-bottom: 4px;">
          <span class="meta-cat--red"></span>
          <span class="meta-dot meta-time--muted">•</span>
          <span class="meta-time--muted"></span>
        </div>
        <p style="font-weight: 700; font-size: 16px;"></p>
      `;
      div.querySelector('.meta-cat--red').textContent = item.category;
      div.querySelectorAll('.meta-time--muted')[1].textContent = item.time;
      div.querySelector('p').textContent = item.title;
      div.addEventListener('click', () => {
        saveRecentSearch(rawQ || item.title);
        closeAllModals();
        openArticle(item);
      });
      searchResults.appendChild(div);
    });
  }

  let searchSaveTimer = null;
  searchFormEl?.addEventListener('submit', () => {
    const q = (searchInput?.value || '').trim();
    if (q) saveRecentSearch(q);
  });

  document.querySelectorAll('#search-modal .trending-topic-row').forEach((row) => {
    row.addEventListener('click', () => {
      const title = row.querySelector('.trending-topic-title')?.textContent?.trim();
      if (title) saveRecentSearch(title);
    });
  });

  document.querySelector('.js-open-search')?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    renderSearch('');
    openModal('search-modal');
    setTimeout(() => searchInput?.focus(), 60);
  });

  searchInput?.addEventListener('input', (e) => {
    const val = (e.target.value || '').trim();
    clearTimeout(searchSaveTimer);
    if (val.length >= 2) {
      searchSaveTimer = setTimeout(() => {
        saveRecentSearch(val);
        renderRecentSearches();
      }, 650);
    }
    renderSearch(e.target.value);
  });

  searchInput?.addEventListener('search', () => {
    renderSearch(searchInput.value);
  });

  // Login Button & Global Header Auth State Sync Across All Pages
  function ensureSignoutModal() {
    if (!document.getElementById('signout-modal')) {
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop js-modal';
      wrap.id = 'signout-modal';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.innerHTML = `<div class="confirm-modal-card"><div class="confirm-icon-circle"><img src="./assets/a2d096c1428a088e0bf9c71b3dc4c50a7a4d2dc8.svg" alt="" width="30" height="30" /></div><h3>साइन आउट करें?</h3><p>आप इस सत्र से बाहर हो जाएँगे और आपको फिर से शुरुआत करनी होगी।</p><div class="confirm-actions-row"><button type="button" class="btn-secondary-pill js-close-modal">रद्द करें</button><a href="./login.html" class="auth-submit-btn js-confirm-signout" style="text-decoration:none;height:46px;">साइन आउट</a></div></div>`;
      document.body.appendChild(wrap);
      wrap.querySelector('.js-close-modal')?.addEventListener('click', closeAllModals);
      wrap.addEventListener('click', (e) => { if (e.target === wrap) closeAllModals(); });
    }
    document.querySelectorAll('#signout-modal a[href="./login.html"]').forEach((link) => {
      link.addEventListener('click', () => {
        performGlobalLogout();
      });
    });
  }

  const authUser = getAuthUser();
  if (authUser && authUser.loggedIn) {
    document.querySelectorAll('.navbar-actions .js-open-login').forEach((loginBtn) => {
      const pillWrap = document.createElement('div');
      pillWrap.className = 'user-pill-wrap';
      pillWrap.innerHTML = `
        <button type="button" class="user-pill-btn js-user-menu-btn" aria-expanded="false">
          <span class="user-pill-avatar">
            <img src="./assets/7425cb0df893f81ec13d717baa030a4c9eadcc68.svg" alt="" width="18" height="18" />
          </span>
          <span>${authUser.maskedPhone || '•••6205'}</span>
          <img src="./assets/423ad2ee8a762943854caf27f96caa36563aefe9.svg" alt="" width="16" height="16" />
        </button>
        <div class="user-pill-menu user-pill-menu--rich js-user-menu">
          <a href="./profile.html" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ff7272,#ce1616);"><img src="./assets/28e4d06150701a300766c236f044dd583d2c9016.svg" alt="" width="18" height="18" /></span>मेरी प्रोफ़ाइल</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <a href="./membership.html" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffb972,#ce3116);"><img src="./assets/6fc2a824a834463d6c8208bb80ddbeca6aa93894.svg" alt="" width="18" height="18" /></span>सदस्यता विवरण</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <button type="button" class="rich-menu-row js-theme-toggle"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#ffde72,#ce8716);"><img src="./assets/294458528409c4f9e3c15ba3bd15f308b9b2ff97.svg" alt="" width="18" height="18" /></span>थीम</span><span class="js-theme-label" style="font-size:13px;color:var(--muted);">डार्क मोड</span></button>
          <div class="rich-menu-row" style="cursor:default;"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#7bd07b,#0e8308);"><img src="./assets/3f2e5b70d77f398fb0f9bb72b41367e5b78bf555.svg" alt="" width="18" height="18" /></span>डेटा सेवर</span><button type="button" class="toggle-switch is-on js-data-saver-toggle" aria-label="डेटा सेवर बदलें"></button></div>
          <a href="./notifications.html" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#c8db57,#909a04);"><img src="./assets/2cb032308582a0911f789e80840166a0892e23af.svg" alt="" width="18" height="18" /></span>अकाउंट सेटिंग</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <button type="button" class="rich-menu-row js-account-info-toast" data-msg="फ़ीडबैक भेजने के लिए धन्यवाद!"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#57dbcc,#04959a);"><img src="./assets/c2f313f90df16036737a7025e21e69283ab3a39c.svg" alt="" width="18" height="18" /></span>फीडबैक दें</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></button>
          <a href="./pricing.html#faq" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#72e0ff,#1675ce);"><img src="./assets/0628664e08c0aa4161aa139ee20d7e5286228451.svg" alt="" width="18" height="18" /></span>FAQs</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <a href="./pricing.html" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#72bbff,#163bce);"><img src="./assets/1017a1225aa719449a948c0a53e4b30314f6f5d8.svg" alt="" width="18" height="18" /></span>नियम और शर्तें</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <a href="./pricing.html#faq" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#8d8ffb,#9416ce);"><img src="./assets/035e0cb724ee585eff2ebca016ab6f2cd6c11813.svg" alt="" width="18" height="18" /></span>रिफंड पॉलिसी</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <a href="./profile.html" class="rich-menu-row"><span class="sidebar-item-left"><span class="sidebar-icon-badge" style="background:linear-gradient(180deg,#f98dfb,#ce1666);"><img src="./assets/035e0cb724ee585eff2ebca016ab6f2cd6c11813.svg" alt="" width="18" height="18" /></span>प्राइवेसी पॉलिसी</span><img src="./assets/9c1935821c37a5220d1c794248307a131dea0562.svg" alt="" width="18" height="18" /></a>
          <button type="button" class="auth-submit-btn js-open-signout-modal" style="height:40px;margin-top:6px;">
            <img src="./assets/08667f90d25a633b9928c0620a6583b0f19e7906.svg" alt="" width="18" height="18" />
            <span>लॉग आउट</span>
          </button>
        </div>`;
      loginBtn.replaceWith(pillWrap);
    });
  } else {
    document.querySelectorAll('.user-pill-wrap').forEach((wrap) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary-pill js-open-login';
      btn.innerHTML = `<img src="./assets/7425cb0df893f81ec13d717baa030a4c9eadcc68.svg" alt="" width="20" height="20" /><span>लॉगिन करे</span>`;
      wrap.replaceWith(btn);
    });
  }
  ensureSignoutModal();

  document.querySelectorAll('.js-open-login').forEach((btn) => {
    btn.addEventListener('click', () => {
      redirectToLogin();
    });
  });

  document.querySelector('.js-login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      localStorage.setItem('patrika_user', JSON.stringify({
        loggedIn: true,
        name: 'कुलदीप कुमार',
        phone: '9829056205',
        maskedPhone: '•••6205',
      }));
    } catch (_) {}
    closeAllModals();
    showToast('पत्रिका खाते में सफलतापूर्वक लॉगिन हो गया');
    setTimeout(() => {
      if (!isPatrikaSubscribed()) {
        window.location.href = `./pricing.html?reason=welcome&redirect=${encodeURIComponent('./' + currentPageName + window.location.search)}`;
      } else {
        window.location.reload();
      }
    }, 450);
  });

  // E-paper & Toast triggers
  document.querySelectorAll('.js-open-epaper').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = './epaper.html';
    });
  });

  document.querySelectorAll('.js-toast-link').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      showToast(el.dataset.toast || 'अपडेट लोड हो रहा है');
    });
  });

  // ==================== CATEGORY SUB-TABS ====================
  document.querySelectorAll('.js-subcat-scroll .subcat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.closest('.js-subcat-scroll')?.querySelectorAll('.subcat-pill').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const targetSel = btn.dataset.scrollTarget;
      const target = targetSel ? document.querySelector(targetSel) : null;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // ==================== STATE TABS & CITY PICKER ====================
  const stateHeading = document.querySelector('.js-state-heading');
  const stateCrumb = document.querySelector('.js-state-crumb');
  document.querySelectorAll('.js-state-tabs .subcat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.js-state-tabs .subcat-pill').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const st = btn.dataset.state || btn.textContent.trim();
      if (stateHeading) stateHeading.textContent = st;
      if (stateCrumb) stateCrumb.textContent = st;
      syncHeaderPageTitle();
      showToast(st + ' की ताज़ा ख़बरें दिखाई जा रही हैं');
    });
  });

  document.querySelector('.js-open-city-picker')?.addEventListener('click', () => {
    openModal('city-modal');
  });

  document.querySelectorAll('.js-city-chips .city-chip-btn').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.js-city-chips .city-chip-btn').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      const city = chip.dataset.city || 'सभी शहर';
      const labelEl = document.querySelector('.js-selected-city-label');
      if (labelEl) {
        labelEl.textContent = city === 'सभी शहर' ? 'शहर चुनें' : city;
      }
      closeAllModals();
      showToast(city === 'सभी शहर' ? 'सभी शहरों की ख़बरें दिख रही हैं' : city + ' की स्थानीय ख़बरें चुनी गईं');
    });
  });

  // ==================== ARTICLE PAGE INTERACTIVITY ====================
  const articleTabs = document.querySelectorAll('.js-article-tabs .article-mode-btn');
  const articlePanels = document.querySelectorAll('.js-tab-panel');
  function activateArticleTab(tabName) {
    if (!articleTabs.length) return;
    articleTabs.forEach((btn) => {
      const match = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-selected', String(match));
    });
    articlePanels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === tabName);
    });
  }

  articleTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      activateArticleTab(btn.dataset.tab);
    });
  });

  const requestedTab = urlParams.get('tab') || (window.location.hash ? window.location.hash.slice(1) : '');
  if (requestedTab === 'summary' || requestedTab === 'sides' || requestedTab === 'full') {
    activateArticleTab(requestedTab);
  }

  const dynTitle = urlParams.get('title');
  if (dynTitle && document.querySelector('.js-dyn-headline')) {
    const dynCat = urlParams.get('cat');
    const dynTime = urlParams.get('time');
    const dynImg = urlParams.get('img');
    const dynSummary = urlParams.get('summary');
    document.querySelector('.js-dyn-headline').textContent = dynTitle;
    document.title = dynTitle + ' | पत्रिका';
    if (dynCat) {
      document.querySelector('.js-dyn-tag').textContent = dynCat;
      document.querySelector('.js-dyn-cat-crumb').textContent = dynCat;
    }
    if (dynTime) {
      document.querySelector('.js-dyn-time').textContent = 'Updated: ' + dynTime;
    }
    if (dynSummary && document.querySelector('.js-dyn-dek')) {
      document.querySelector('.js-dyn-dek').textContent = dynSummary;
    }
    if (dynImg && document.querySelector('.js-dyn-hero-img')) {
      document.querySelector('.js-dyn-hero-img').src = dynImg;
    }
  }

  const articleBodySec = document.querySelector('.article-body-section');
  const articleHeroImg = document.querySelector('.article-figure img');
  if (articleBodySec && articleHeroImg && !articleBodySec.querySelector('.article-hero-blur-wrap')) {
    const blurWrap = document.createElement('div');
    blurWrap.className = 'article-hero-blur-wrap';
    blurWrap.setAttribute('aria-hidden', 'true');
    const blurImg = document.createElement('img');
    blurImg.className = 'article-hero-blur-img';
    blurImg.alt = '';
    blurImg.src = articleHeroImg.getAttribute('src') || '';
    blurWrap.appendChild(blurImg);
    articleBodySec.prepend(blurWrap);
  }

  // FAQ Accordion
  document.querySelectorAll('.js-faq-group .faq-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const isOpen = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  // Reactions
  document.querySelectorAll('.js-reactions-group .reaction-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = btn.closest('.js-reactions-group');
      group?.querySelectorAll('.reaction-btn').forEach((b) => {
        b.classList.remove('is-active');
        const base = b.dataset.base;
        const pctEl = b.querySelector('.js-react-pct');
        if (base && pctEl) pctEl.textContent = base + '%';
      });
      btn.classList.add('is-active');
      const baseNum = parseInt(btn.dataset.base || '0', 10);
      const pctEl = btn.querySelector('.js-react-pct');
      if (pctEl) pctEl.textContent = Math.min(100, baseNum + 1) + '%';
      showToast('आपकी प्रतिक्रिया दर्ज की गई');
    });
  });

  // Copy Link
  document.querySelectorAll('.js-copy-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      showToast('खबर का लिंक कॉपी हो गया');
    });
  });

  // Comment Likes, Auth Gate & Live Composer (Only logged-in user's own comments can edit/delete)
  function redirectToCommentLogin() {
    showToast('कमेंट करने के लिए कृपया पहले लॉगिन करें');
    const targetUrl = './' + currentPageName + window.location.search + '#comments';
    setTimeout(() => {
      redirectToLogin(targetUrl);
    }, 350);
  }

  const currentUserAuth = getAuthUser();
  const currentUserPhone = currentUserAuth ? ((currentUserAuth.phone || '').replace(/\D/g, '') || 'default') : '';
  const commentScopeKey = 'patrika_comments_' + currentPageName + '_' + (urlParams.get('title') || 'default').slice(0, 48);

  function loadStoredComments() {
    try {
      const raw = localStorage.getItem(commentScopeKey);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredComments(list) {
    try {
      localStorage.setItem(commentScopeKey, JSON.stringify(list));
    } catch (_) {}
  }

  function updateCommentCountLabel() {
    const countLink = document.querySelector('.js-comments-count-link');
    if (!countLink) return;
    const total = 14 + loadStoredComments().length;
    const textNode = Array.from(countLink.childNodes).find((n) => n.nodeType === Node.TEXT_NODE);
    if (textNode) {
      textNode.textContent = `\n                सभी कमेंट्स देखें (${total})\n                `;
    }
    countLink.dataset.toast = `सभी ${total} कमेंट्स दिखाए जा रहे हैं`;
  }

  function bindLikeButton(btn, storedId) {
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (!isUserLoggedIn()) {
        redirectToCommentLogin();
        return;
      }
      const liked = btn.classList.toggle('is-liked');
      const base = parseInt(btn.dataset.likes || '0', 10);
      const count = liked ? base + 1 : base;
      const span = btn.querySelector('span');
      if (span) span.textContent = count + ' Likes';
      const img = btn.querySelector('img');
      if (img) {
        img.src = liked
          ? './assets/ddbd8f101291d1fa453d29be5af7ac6363773132.svg'
          : './assets/54f6875b2720bbef3fc59b8f7d8b40688c2519dc.svg';
      }
      if (storedId) {
        const list = loadStoredComments();
        const found = list.find((c) => c.id === storedId);
        if (found) {
          found.liked = liked;
          saveStoredComments(list);
        }
      }
    });
  }
  document.querySelectorAll('.js-comment-like').forEach((btn) => bindLikeButton(btn, null));

  const commentForm = document.querySelector('.js-comment-form');
  const commentInput = document.querySelector('.js-comment-input');
  const commentsList = document.querySelector('.js-comments-list');

  function bindReplyButton(btn, authorName) {
    if (!btn || !commentInput || !commentForm) return;
    btn.classList.remove('js-toast-link');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!isUserLoggedIn()) {
        redirectToCommentLogin();
        return;
      }
      const prefix = `@${authorName} `;
      if (!commentInput.value.startsWith(prefix)) {
        commentInput.value = prefix + commentInput.value;
      }
      commentForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => commentInput.focus(), 180);
    });
  }

  if (commentsList) {
    commentsList.querySelectorAll('.comment-item').forEach((item) => {
      const author = item.querySelector('.comment-author')?.textContent?.trim() || 'पाठक';
      item.querySelectorAll('.comment-action-btn').forEach((btn) => {
        if (!btn.classList.contains('js-comment-like') && btn.textContent.includes('जवाब दें')) {
          bindReplyButton(btn, author);
        }
      });
    });
  }

  function isOwnComment(commentObj) {
    return Boolean(isUserLoggedIn() && commentObj && commentObj.ownerPhone && commentObj.ownerPhone === currentUserPhone);
  }

  function renderFormattedCommentText(targetEl, rawText, extraAuthor) {
    if (!targetEl) return;
    const text = rawText || '';
    targetEl.textContent = '';
    if (!text) return;

    const knownNames = new Set();
    if (extraAuthor) knownNames.add(extraAuthor.trim());
    document.querySelectorAll('.comments-stack .comment-author').forEach((el) => {
      const n = (el.textContent || '').trim();
      if (n) knownNames.add(n);
    });

    const sortedNames = Array.from(knownNames)
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    const patternBody = sortedNames.length
      ? `@(?:${sortedNames.join('|')}|[A-Za-z0-9_\\u0900-\\u097F]+)`
      : '@[A-Za-z0-9_\\u0900-\\u097F]+';
    const regex = new RegExp(patternBody, 'g');

    let lastIdx = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIdx) {
        targetEl.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
      }
      const span = document.createElement('span');
      span.className = 'comment-mention';
      span.textContent = match[0];
      targetEl.appendChild(span);
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < text.length) {
      targetEl.appendChild(document.createTextNode(text.slice(lastIdx)));
    }
  }

  function renderStoredCommentItem(c) {
    if (!commentsList) return null;
    const own = isOwnComment(c);
    const item = document.createElement('div');
    item.className = 'comment-item js-user-comment-item';
    item.dataset.commentId = c.id;

    const av = document.createElement('div');
    av.className = 'comment-avatar';
    av.style.background = '#e11d2a';
    av.textContent = c.initial || 'कु';

    const bodyDiv = document.createElement('div');
    bodyDiv.className = 'comment-body';

    const toolsHtml = own ? `
      <div class="comment-tools">
        <button type="button" class="comment-tool-btn js-comment-edit" aria-label="संपादित करें" title="संपादित करें">
          <img src="./assets/9633263e0bcd459c33e66f0cc0ca9dd5567c7269.svg" alt="" width="22" height="22" />
        </button>
        <button type="button" class="comment-tool-btn js-comment-delete" aria-label="हटाएँ" title="हटाएँ">
          <img src="./assets/169e1e8bdd1f3119e9e0594b9395af150c4e9507.svg" alt="" width="22" height="22" />
        </button>
      </div>` : '';

    const liked = Boolean(c.liked);
    const likeCount = (c.likes || 0) + (liked ? 1 : 0);
    const likeIcon = liked
      ? './assets/ddbd8f101291d1fa453d29be5af7ac6363773132.svg'
      : './assets/54f6875b2720bbef3fc59b8f7d8b40688c2519dc.svg';

    bodyDiv.innerHTML = `
      <div class="comment-head">
        <div class="comment-meta">
          <span class="comment-author"></span>
          <span class="comment-time"></span>
        </div>
        ${toolsHtml}
      </div>
      <p class="comment-text"></p>
      <div class="comment-actions">
        <button type="button" class="comment-action-btn js-comment-like${liked ? ' is-liked' : ''}" data-likes="${c.likes || 0}">
          <img src="${likeIcon}" alt="" width="22" height="22" />
          <span>${likeCount} Likes</span>
        </button>
        <button type="button" class="comment-action-btn js-comment-reply">
          <img src="./assets/2a171529c84551b402ebd09f60c0dfdb65df04f1.svg" alt="" width="22" height="22" />
          <span>जवाब दें</span>
        </button>
      </div>`;

    bodyDiv.querySelector('.comment-author').textContent = c.author || 'कुलदीप कुमार';
    bodyDiv.querySelector('.comment-time').textContent = c.edited ? 'अभी-अभी · संपादित' : (c.timeLabel || 'अभी-अभी');
    renderFormattedCommentText(bodyDiv.querySelector('.comment-text'), c.text || '', c.replyTo);

    item.appendChild(av);
    item.appendChild(bodyDiv);
    commentsList.appendChild(item);

    bindLikeButton(item.querySelector('.js-comment-like'), c.id);
    bindReplyButton(item.querySelector('.js-comment-reply'), c.author || 'कुलदीप कुमार');

    if (own) {
      const editBtn = item.querySelector('.js-comment-edit');
      const deleteBtn = item.querySelector('.js-comment-delete');

      editBtn?.addEventListener('click', () => {
        if (!isUserLoggedIn()) {
          redirectToCommentLogin();
          return;
        }
        const textP = bodyDiv.querySelector('.comment-text');
        if (!textP || bodyDiv.querySelector('.comment-edit-form')) return;

        const editForm = document.createElement('form');
        editForm.className = 'comment-edit-form';
        editForm.innerHTML = `
          <input type="text" class="comment-edit-input" aria-label="कमेंट संपादित करें" required />
          <div class="comment-edit-actions">
            <button type="submit" class="comment-edit-btn comment-edit-btn--save">सेव करें</button>
            <button type="button" class="comment-edit-btn comment-edit-btn--cancel">रद्द करें</button>
          </div>`;

        const editInput = editForm.querySelector('.comment-edit-input');
        editInput.value = textP.textContent || '';
        textP.replaceWith(editForm);
        editInput.focus();
        editInput.select();

        const restoreText = (nextVal, wasEdited) => {
          const p = document.createElement('p');
          p.className = 'comment-text';
          renderFormattedCommentText(p, nextVal, c.replyTo);
          editForm.replaceWith(p);
          if (wasEdited) {
            const tEl = bodyDiv.querySelector('.comment-time');
            if (tEl) tEl.textContent = 'अभी-अभी · संपादित';
          }
        };

        editForm.querySelector('.comment-edit-btn--cancel')?.addEventListener('click', () => {
          restoreText(c.text, false);
        });

        editForm.addEventListener('submit', (ev) => {
          ev.preventDefault();
          const updated = editInput.value.trim();
          if (!updated) {
            showToast('कमेंट खाली नहीं हो सकता');
            editInput.focus();
            return;
          }
          c.text = updated;
          c.edited = true;
          const list = loadStoredComments();
          const idx = list.findIndex((x) => x.id === c.id);
          if (idx !== -1) {
            list[idx].text = updated;
            list[idx].edited = true;
            saveStoredComments(list);
          }
          restoreText(updated, true);
          showToast('कमेंट अपडेट हो गया');
        });
      });

      deleteBtn?.addEventListener('click', () => {
        if (!isUserLoggedIn()) {
          redirectToCommentLogin();
          return;
        }
        item.remove();
        const nextList = loadStoredComments().filter((x) => x.id !== c.id);
        saveStoredComments(nextList);
        updateCommentCountLabel();
        showToast('आपका कमेंट हटा दिया गया');
      });
    }

    return item;
  }

  if (commentForm && commentInput && commentsList) {
    const composerAvatar = commentForm.querySelector('.comment-avatar');
    const composerSubmit = commentForm.querySelector('button[type="submit"]');

    if (isUserLoggedIn() && currentUserAuth) {
      const displayName = (currentUserAuth.name || 'कुलदीप कुमार').trim();
      if (composerAvatar) composerAvatar.textContent = Array.from(displayName)[0] || 'कु';
      commentInput.readOnly = false;
      commentInput.placeholder = 'अपना कमेंट लिखें...';
      if (composerSubmit) composerSubmit.textContent = 'भेजें';
    } else {
      commentForm.classList.add('comment-composer--locked');
      if (composerAvatar) {
        composerAvatar.innerHTML = '<img src="./assets/7425cb0df893f81ec13d717baa030a4c9eadcc68.svg" alt="" width="20" height="20" />';
      }
      commentInput.readOnly = true;
      commentInput.placeholder = 'कमेंट करने के लिए पहले लॉगिन करें...';
      if (composerSubmit) composerSubmit.textContent = 'लॉगिन करें';

      commentInput.addEventListener('click', () => {
        redirectToCommentLogin();
      });
    }

    // Restore saved comments on page load
    loadStoredComments().forEach(renderStoredCommentItem);
    updateCommentCountLabel();

    commentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isUserLoggedIn()) {
        redirectToCommentLogin();
        return;
      }
      const text = commentInput.value.trim();
      if (!text) return;

      const userNow = getAuthUser();
      const authorName = (userNow && userNow.name) || 'कुलदीप कुमार';
      const newComment = {
        id: 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        author: authorName,
        initial: Array.from(authorName.trim())[0] || 'कु',
        ownerPhone: currentUserPhone || 'default',
        text,
        timeLabel: 'अभी-अभी',
        edited: false,
        likes: 0,
        liked: false,
        createdAt: Date.now(),
      };

      const list = loadStoredComments();
      list.push(newComment);
      saveStoredComments(list);
      renderStoredCommentItem(newComment);
      updateCommentCountLabel();
      commentInput.value = '';
      showToast('आपका कमेंट सफलतापूर्वक प्रकाशित हुआ');
    });
  }

  // ==================== TOPIC, AUTHORS & AUTHOR PROFILE PAGES ====================
  const requestedTopic = urlParams.get('topic');
  if (requestedTopic && currentPageName === 'topic.html') {
    const cleanTopic = requestedTopic.trim();
    const crumbCur = document.querySelector('.breadcrumb-current');
    if (crumbCur) crumbCur.textContent = cleanTopic;
    document.title = `${cleanTopic} — विषय न्यूज़ | पत्रिका`;
    const aboutTitle = document.querySelector('.topic-about-title');
    if (aboutTitle) aboutTitle.textContent = `${cleanTopic} के बारे में`;
    const aboutText = document.querySelector('.topic-about-text');
    if (aboutText && cleanTopic.toUpperCase() === 'CEE') {
      aboutText.textContent = 'सीईई (CEE) से जुड़ी हर ताज़ा ख़बर, शिक्षा, पर्यावरण जागरूकता, विशेषज्ञ विश्लेषण और ज़मीनी रिपोर्ट एक जगह। यहाँ पढ़ें ताज़ा पहल, प्रमुख घोषणाएं और देशभर की अपडेट्स।';
    }
    document.querySelectorAll('.nav-pills > a.nav-pill').forEach((p) => {
      p.classList.toggle('is-active', p.textContent.trim().toUpperCase() === cleanTopic.toUpperCase());
    });
    document.querySelectorAll('.mobile-drawer-link').forEach((p) => {
      p.classList.toggle('is-active', p.textContent.trim().toUpperCase() === cleanTopic.toUpperCase());
    });
  }

  const topicReadmoreBtn = document.querySelector('.js-topic-readmore');
  const topicAboutBox = document.querySelector('.js-topic-about');
  if (topicReadmoreBtn && topicAboutBox) {
    topicReadmoreBtn.addEventListener('click', () => {
      const expanded = topicAboutBox.classList.toggle('is-expanded');
      const label = topicReadmoreBtn.querySelector('.js-topic-readmore-text');
      if (label) label.textContent = expanded ? 'कम देखें' : 'और पढ़ें';
    });
  }

  const authorSearchInput = document.querySelector('.js-author-search');
  const authorCards = document.querySelectorAll('.js-author-card');
  const authorsCountEl = document.querySelector('.js-authors-count');
  if (authorSearchInput && authorCards.length) {
    authorSearchInput.addEventListener('input', (e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      let visibleCount = 0;
      authorCards.forEach((card) => {
        const name = (card.dataset.author || card.textContent || '').toLowerCase();
        const show = !q || name.includes(q);
        card.style.display = show ? 'flex' : 'none';
        if (show) visibleCount++;
      });
      if (authorsCountEl) {
        authorsCountEl.textContent = q ? `${visibleCount} लेखक मिले` : '192 लेखक';
      }
    });
  }

  const authorNameEl = document.querySelector('.js-author-name');
  const authorCrumbEl = document.querySelector('.js-author-crumb');
  const authorAvatarEl = document.querySelector('.js-author-avatar');
  if (authorNameEl) {
    const qName = urlParams.get('name');
    const qImg = urlParams.get('img');
    if (qName) {
      authorNameEl.textContent = qName;
      if (authorCrumbEl) authorCrumbEl.textContent = qName;
      document.title = qName + ' — लेखक प्रोफ़ाइल | पत्रिका';
    }
    if (qImg && authorAvatarEl) {
      authorAvatarEl.src = qImg;
      authorAvatarEl.alt = qName || authorAvatarEl.alt;
    }
  }

  const loadMoreBtn = document.querySelector('.js-author-load-more');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      const hiddenItems = document.querySelectorAll('.author-extra-item.is-hidden');
      hiddenItems.forEach((el) => el.classList.remove('is-hidden'));
      loadMoreBtn.style.display = 'none';
      showToast('सभी अतिरिक्त खबरें लोड हो गईं');
    });
  }

  // ==================== SHORTS LOAD MORE & SEARCH RESULTS PAGE ====================
  const shortsMoreBtn = document.querySelector('.js-shorts-load-more');
  if (shortsMoreBtn) {
    shortsMoreBtn.addEventListener('click', () => {
      document.querySelectorAll('.short-extra-item.is-hidden').forEach((el) => el.classList.remove('is-hidden'));
      shortsMoreBtn.style.display = 'none';
      showToast('सभी शॉर्ट वीडियो लोड हो गए');
    });
  }

  const pageSearchForm = document.querySelector('.js-page-search-form');
  const pageSearchInput = document.querySelector('.js-page-search-input');
  const pageSearchClear = document.querySelector('.js-page-search-clear');
  const pageSearchGrid = document.querySelector('.js-page-search-grid');
  const pageSearchEmpty = document.querySelector('.js-search-empty');
  const pageSearchHeading = document.querySelector('.js-search-heading');

  function runPageSearch(rawQuery) {
    if (!pageSearchGrid || !pageSearchEmpty) return;
    const q = (rawQuery || '').trim();
    if (q) saveRecentSearch(q);
    if (pageSearchInput) pageSearchInput.value = q;
    if (pageSearchHeading) {
      pageSearchHeading.textContent = q ? `"${q}" के लिए परिणाम` : 'सभी प्रमुख परिणाम';
    }
    const cards = Array.from(pageSearchGrid.querySelectorAll('.card-small'));
    const lower = q.toLowerCase();
    const knownKeywords = ['इंडियन आइडल', 'ipl', 'ईरान', 'सोने', 'चांदी', 'एलपीजी', 'ब्रेकिंग', 'राजस्थान', 'अलवर', 'उदयपुर', 'दूध', 'होर्मुज', 'कानून', 'चुनाव'];
    const isKnownCollection = !lower || knownKeywords.some((k) => lower.includes(k));
    let matchedCount = 0;

    cards.forEach((card) => {
      const text = ((card.dataset.title || '') + ' ' + (card.dataset.category || '')).toLowerCase();
      const hit = isKnownCollection || text.includes(lower);
      card.style.display = hit ? 'flex' : 'none';
      if (hit) matchedCount++;
    });

    pageSearchGrid.style.display = matchedCount > 0 ? 'grid' : 'none';
    pageSearchEmpty.style.display = matchedCount > 0 ? 'none' : 'flex';
  }

  if (pageSearchGrid) {
    const qParam = urlParams.get('q');
    runPageSearch(qParam !== null ? qParam : 'इंडियन आइडल');

    pageSearchForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      runPageSearch(pageSearchInput ? pageSearchInput.value : '');
    });

    pageSearchClear?.addEventListener('click', () => {
      if (pageSearchInput) {
        pageSearchInput.value = '';
        pageSearchInput.focus();
      }
      runPageSearch('');
    });

    document.querySelectorAll('.js-search-sort .subcat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.js-search-sort .subcat-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const cards = Array.from(pageSearchGrid.querySelectorAll('.card-small'));
        cards.reverse().forEach((c) => pageSearchGrid.appendChild(c));
      });
    });
  }

  // ==================== BATCH 4: THEME, MINIMAL HEADER MENU ====================
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try { localStorage.setItem('patrika_theme', isDark ? 'dark' : 'light'); } catch (_) {}
    document.querySelectorAll('.js-theme-label').forEach((el) => {
      el.textContent = isDark ? 'लाइट मोड' : 'डार्क मोड';
    });
    document.querySelectorAll('.js-set-theme').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.theme === (isDark ? 'dark' : 'light'));
    });
  }

  try {
    const savedTheme = localStorage.getItem('patrika_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') applyTheme(savedTheme);
  } catch (_) {}

  document.querySelectorAll('.js-theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      showToast(next === 'dark' ? 'डार्क मोड चालू किया गया' : 'लाइट मोड चालू किया गया');
    });
  });

  document.querySelectorAll('.js-set-theme').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.theme === 'dark' ? 'dark' : 'light');
    });
  });

  const userMenuBtn = document.querySelector('.js-user-menu-btn');
  const userMenu = document.querySelector('.js-user-menu');
  if (userMenuBtn && userMenu) {
    userMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = userMenu.classList.toggle('is-open');
      userMenuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', () => {
      userMenu.classList.remove('is-open');
      userMenuBtn.setAttribute('aria-expanded', 'false');
    });
  }

  // ==================== BATCH 4: LOGIN & OTP PAGE ====================
  const loginStep = document.querySelector('.js-auth-step-login');
  const otpStep = document.querySelector('.js-auth-step-otp');
  if (loginStep && otpStep) {
    let otpTimer = null;
    const countdownEl = document.querySelector('.js-otp-countdown');

    function startOtpCountdown() {
      let secs = 11;
      clearInterval(otpTimer);
      if (countdownEl) countdownEl.textContent = '0:11';
      otpTimer = setInterval(() => {
        secs--;
        if (countdownEl) countdownEl.textContent = '0:' + (secs < 10 ? '0' + secs : secs);
        if (secs <= 0) clearInterval(otpTimer);
      }, 1000);
    }

    function showOtpStep(rawPhone) {
      const clean = (rawPhone || '9829056205').replace(/\D/g, '');
      const last3 = clean.slice(-3) || '205';
      const first2 = clean.slice(0, 2) || '98';
      const masked = document.querySelector('.js-otp-masked-phone');
      const code = document.querySelector('.js-country-code')?.textContent || '+91';
      if (masked) masked.textContent = `${code} ${first2}••• ••${last3} पर भेजा गया`;
      loginStep.classList.add('is-hidden');
      otpStep.classList.remove('is-hidden');
      startOtpCountdown();
    }

    if (urlParams.get('step') === 'otp') {
      showOtpStep('9829056205');
    }

    document.querySelector('.js-country-toggle')?.addEventListener('click', () => {
      const el = document.querySelector('.js-country-code');
      if (el) el.textContent = el.textContent === '+91' ? '+1' : '+91';
    });

    document.querySelector('.js-auth-phone-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.querySelector('.js-auth-phone-input')?.value || '';
      if (val.replace(/\D/g, '').length < 8) {
        showToast('कृपया मान्य मोबाइल नंबर दर्ज करें');
        return;
      }
      showOtpStep(val);
      showToast('आपके मोबाइल नंबर पर 6 अंकों का OTP भेजा गया');
    });

    document.querySelector('.js-auth-back')?.addEventListener('click', () => {
      clearInterval(otpTimer);
      otpStep.classList.add('is-hidden');
      loginStep.classList.remove('is-hidden');
    });

    const otpDigits = Array.from(document.querySelectorAll('.js-otp-digit'));
    otpDigits.forEach((inp, idx) => {
      inp.addEventListener('input', () => {
        inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
        if (inp.value && otpDigits[idx + 1]) otpDigits[idx + 1].focus();
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !inp.value && otpDigits[idx - 1]) {
          otpDigits[idx - 1].focus();
        }
      });
    });

    document.querySelector('.js-otp-resend')?.addEventListener('click', () => {
      startOtpCountdown();
      showToast('नया OTP पुनः भेजा गया');
    });

    document.querySelector('.js-auth-otp-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const entered = otpDigits.map((d) => d.value).join('');
      if (entered.length < 6) {
        showToast('कृपया सभी 6 अंक दर्ज करें');
        return;
      }
      const phoneInputVal = document.querySelector('.js-auth-phone-input')?.value?.trim() || '78454 58874';
      const digitsOnly = phoneInputVal.replace(/\D/g, '');
      const last4 = digitsOnly.slice(-4) || '6205';
      try {
        localStorage.setItem('patrika_user', JSON.stringify({
          loggedIn: true,
          name: 'कुलदीप कुमार',
          phone: phoneInputVal,
          maskedPhone: '•••' + last4,
        }));
      } catch (_) {}
      const loginRedirect = urlParams.get('redirect');
      let nextUrl;
      if (!isPatrikaSubscribed()) {
        if (loginRedirect && loginRedirect.includes('pricing.html')) {
          nextUrl = loginRedirect;
        } else {
          const retPart = (loginRedirect && !loginRedirect.includes('login.html'))
            ? `&redirect=${encodeURIComponent(loginRedirect)}`
            : '';
          nextUrl = `./pricing.html?reason=welcome${retPart}`;
        }
      } else {
        nextUrl = (loginRedirect && !loginRedirect.includes('login.html')) ? loginRedirect : './epaper.html';
      }
      showToast('सत्यापन सफल! आगे बढ़ रहे हैं...');
      setTimeout(() => {
        window.location.href = nextUrl;
      }, 650);
    });
  }

  // ==================== BATCH 4: PRICING & PAYMENT MODAL ====================
  const tierGrid = document.querySelector('.js-pricing-tiers');
  if (tierGrid) {
    const cards = Array.from(tierGrid.querySelectorAll('.pricing-tier-card'));
    let activePlan = cards[0];

    function syncPlanUI(card) {
      activePlan = card;
      cards.forEach((c) => {
        const sel = c === card;
        c.classList.toggle('is-selected', sel);
        const icon = c.querySelector('.js-tier-check');
        if (icon) {
          icon.src = sel
            ? './assets/b5a3b85f9b6f45a33b2f96c9386871911c576dd0.svg'
            : './assets/fcda29d73994cd293d86cd082ec1a4946dbef9b0.svg';
        }
      });
      const price = card.dataset.price || '₹99';
      const sub = card.dataset.sub || '';
      document.querySelector('.js-sticky-price').textContent = price;
      document.querySelector('.js-sticky-sub').textContent = sub;
      document.querySelector('.js-sticky-cta-text').textContent = `${price} में शुरू करें`;
      document.querySelectorAll('.js-pay-amount, .js-receipt-amount').forEach((el) => { el.textContent = price; });
      const chip = document.querySelector('.js-pay-chip');
      if (chip) chip.textContent = card.dataset.plan || '6 महीने की सदस्यता';
      const pn = document.querySelector('.js-pay-plan-name');
      if (pn) pn.textContent = card.dataset.planName || 'पत्रिका+ 1 महीना';
      const pv = document.querySelector('.js-pay-validity');
      if (pv) pv.textContent = card.dataset.validity || '';
      const cta = document.querySelector('.js-pay-cta-label');
      if (cta) cta.textContent = `${price} – भुगतान करें`;
    }

    cards.forEach((card) => {
      card.addEventListener('click', () => syncPlanUI(card));
    });

    document.querySelectorAll('.js-pricing-faq .faq-item-card').forEach((item) => {
      item.addEventListener('click', () => item.classList.toggle('is-open'));
    });

    const checkoutView = document.querySelector('.js-pay-checkout-view');
    const successView = document.querySelector('.js-pay-success-view');
    const payHeading = document.querySelector('.js-pay-modal-heading');
    const paySub = document.querySelector('.js-pay-modal-sub');
    let selectedMethod = 'UPI';

    function showCheckoutView() {
      checkoutView?.classList.remove('is-hidden');
      successView?.classList.add('is-hidden');
      if (payHeading) payHeading.textContent = 'भुगतान विकल्प';
      if (paySub) paySub.textContent = 'अपना पसंदीदा तरीका चुनें';
    }

    function showSuccessView() {
      checkoutView?.classList.add('is-hidden');
      successView?.classList.remove('is-hidden');
      if (payHeading) payHeading.textContent = 'भुगतान सफल';
      if (paySub) paySub.textContent = 'आपका भुगतान सफलतापूर्वक हो गया है';
      const rMethod = document.querySelector('.js-receipt-method');
      if (rMethod) rMethod.textContent = selectedMethod;
    }

    document.querySelectorAll('.js-open-payment').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isUserLoggedIn()) {
          showToast('सदस्यता खरीदने के लिए कृपया पहले लॉगिन करें');
          const nextSearch = new URLSearchParams(window.location.search);
          nextSearch.set('modal', 'payment');
          setTimeout(() => {
            redirectToLogin('./pricing.html?' + nextSearch.toString());
          }, 350);
          return;
        }
        showCheckoutView();
        openModal('payment-modal');
      });
    });

    document.querySelectorAll('.js-pay-method').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.js-pay-method').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        selectedMethod = btn.dataset.method || 'UPI';
        document.querySelectorAll('.js-pay-subpane').forEach((pane) => {
          pane.classList.toggle('is-hidden', pane.dataset.pane !== selectedMethod);
        });
      });
    });

    document.querySelectorAll('.js-pay-option-group').forEach((grp) => {
      grp.addEventListener('click', (e) => {
        const tile = e.target.closest('.payment-option-tile');
        if (!tile) return;
        grp.querySelectorAll('.payment-option-tile').forEach((t) => t.classList.remove('is-selected'));
        tile.classList.add('is-selected');
      });
    });

    document.querySelectorAll('.js-upi-mode').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.js-upi-mode').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const isQr = btn.dataset.upi === 'qr';
        document.querySelector('.js-upi-id-pane')?.classList.toggle('is-hidden', isQr);
        document.querySelector('.js-upi-qr-pane')?.classList.toggle('is-hidden', !isQr);
      });
    });

    document.querySelectorAll('.js-upi-app').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.js-upi-app').forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
      });
    });

    document.querySelector('.js-upi-verify')?.addEventListener('click', () => {
      const upiVal = document.querySelector('.js-upi-input')?.value?.trim() || '';
      showToast(upiVal.includes('@') ? `${upiVal} सत्यापित हो गया ✓` : 'कृपया मान्य UPI ID दर्ज करें');
    });

    const redirectParam = urlParams.get('redirect');
    const reasonParam = urlParams.get('reason');
    if (reasonParam === 'plus') {
      showToast('पत्रिका+ प्रीमियम खबरें पढ़ने के लिए कृपया प्लान खरीदें');
    } else if (reasonParam === 'epaper') {
      showToast('ई-पेपर पढ़ने के लिए कृपया प्लान खरीदें');
    } else if (reasonParam === 'welcome') {
      showToast('पत्रिका+ खबरें और ई-पेपर पढ़ने के लिए कृपया प्लान चुनें');
    }

    function syncSuccessCta() {
      const successPrimaryCta = successView?.querySelector('a.auth-submit-btn');
      if (!successPrimaryCta) return;
      if (redirectParam && !redirectParam.includes('pricing.html')) {
        successPrimaryCta.setAttribute('href', redirectParam);
        if (redirectParam.includes('epaper')) {
          successPrimaryCta.textContent = redirectParam.includes('epaper-cities') ? 'ई-पेपर संस्करण चुनें' : 'अब ई-पेपर पढ़ें';
        } else {
          successPrimaryCta.textContent = 'आगे बढ़ें व पत्रिका+ पढ़ें';
        }
      } else {
        successPrimaryCta.setAttribute('href', './epaper.html');
        successPrimaryCta.textContent = 'अब ई-पेपर पढ़ें';
      }
    }

    document.querySelector('.js-complete-payment')?.addEventListener('click', () => {
      try {
        localStorage.setItem('patrika_membership', JSON.stringify({
          active: true,
          plan: activePlan?.dataset.planName || '1 महीना',
          price: activePlan?.dataset.price || '₹99',
          validity: activePlan?.dataset.validity || '25 नवंबर 2026 – 25 दिसंबर 2026',
          method: selectedMethod,
          purchasedAt: Date.now(),
        }));
      } catch (_) {}
      syncSuccessCta();
      showSuccessView();
      showToast('पत्रिका+ सदस्यता सक्रिय हो गई! अब ई-पेपर और सभी प्लस खबरें अनलॉक हैं');
    });

    if (urlParams.get('modal') === 'payment') {
      showCheckoutView();
      openModal('payment-modal');
    } else if (urlParams.get('modal') === 'success') {
      syncSuccessCta();
      showSuccessView();
      openModal('payment-modal');
    }
  }

  // ==================== BATCH 4: EPAPER CITY CHOOSER & LISTING ====================
  const RAJ_PAPER = './assets/97b27f4482470cccb2716a4d66d218f186bb8d5c.png';
  const RAJ_BG = './assets/2eef5f569d60a071fb45cdcb9c835dcf0c760f55.png';
  const CG_PAPER = './assets/24b0114b6379059c64458ca818bae9e6b393675b.png';
  const CG_BG = './assets/e829a8a60835c277040ee03f2b76f4e6093bf680.png';
  const MP_PAPER = './assets/40c46ba62502828ca5809c5ffada38915052dd0f.png';
  const MP_BG = './assets/5932052a1e066c0ab37d3a650e1fb2390475e7ec.png';
  const MET_PAPER = './assets/f2c8879081a90e77956c6d1b2dd5e4e1bac9bc1d.png';
  const MET_BG = './assets/3b94ec75e75fff15f64736b3e7b6fb7b083952d3.png';
  const EVE_BG = './assets/6ee3c0fcd7bb225688cf6b57bb12c7c3b1f2ebe8.png';

  const makeCities = (names, state, paper, bg) => names.map((name) => ({ name, state, paper, bg }));

  const STATE_CITIES = {
    rajasthan: makeCities([
      'जयपुर','जोधपुर','उदयपुर','फुलेरा','रामगंजमंडी','फलोदी','ओसियां','कोटपूतली',
      'बिलाड़ा','कोटा','छबड़ा','अजमेर','बीकानेर','अलवर','भरतपुर','सीकर',
      'भीलवाड़ा','पाली','श्रीगंगानगर','हनुमानगढ़','चूरू','झुंझुनूं','नागौर','बाड़मेर',
      'जैसलमेर','जालौर','सिरोही','टोंक','बूंदी','दौसा','चित्तौड़गढ़',
    ], 'राजस्थान', RAJ_PAPER, RAJ_BG),
    chhattisgarh: makeCities([
      'रायपुर','बिलासपुर','बालोद','भिलाई','दुर्ग','जगदलपुर','कोरबा','रायगढ़',
      'राजनांदगांव','धमतरी','महासमुंद','जांजगीर','कांकेर','अंबिकापुर','दंतेवाड़ा','सूरजपुर','बेमेतरा',
    ], 'छत्तीसगढ़', CG_PAPER, CG_BG),
    mp: makeCities([
      'भोपाल','इंदौर','ग्वालियर','जबलपुर','उज्जैन','सागर','रीवा','सतना',
      'देवास','रतलाम','कटनी','सिंगरौली','बुरहानपुर',
    ], 'मध्य प्रदेश', MP_PAPER, MP_BG),
    metro: makeCities(['दिल्ली','बेंगलुरु','मुंबई','अहमदाबाद','कोलकाता'], 'मेट्रो', MET_PAPER, MET_BG),
    evening: makeCities(['जयपुर सांध्य','जोधपुर सांध्य','भोपाल सांध्य','इंदौर सांध्य','कोटा सांध्य'], 'इवनिंग डाइजेस्ट', MET_PAPER, EVE_BG),
  };

  function getSelectedCities() {
    try {
      const raw = localStorage.getItem('patrika_epaper_cities');
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveSelectedCities(list) {
    try {
      localStorage.setItem('patrika_epaper_cities', JSON.stringify(list));
    } catch (_) {}
  }

  const epaperStateGrid = document.querySelector('.js-epaper-state-grid');
  if (epaperStateGrid) {
    let currentStateKey = 'rajasthan';
    let selectedCities = getSelectedCities();

    const dockTitle = document.querySelector('.js-dock-title');
    const dockSub = document.querySelector('.js-dock-subtitle');
    const dockChips = document.querySelector('.js-dock-chips');
    const citySearch = document.querySelector('.js-city-search');
    const pickerGrid = document.querySelector('.js-city-picker-grid');
    const modalCount = document.querySelector('.js-modal-selected-count');

    function syncDockUI() {
      if (dockTitle) dockTitle.textContent = `${selectedCities.length} / 4 संस्करण चुने गए`;
      if (modalCount) modalCount.textContent = `${selectedCities.length} / 4 चुने गए`;
      if (dockSub) dockSub.classList.toggle('is-hidden', selectedCities.length > 0);
      if (dockChips) {
        dockChips.classList.toggle('is-hidden', selectedCities.length === 0);
        dockChips.innerHTML = selectedCities
          .map((c) => `<button type="button" class="epaper-city-chip js-remove-dock-chip" data-city="${c.name}">${c.name} ×</button>`)
          .join('');
        dockChips.querySelectorAll('.js-remove-dock-chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedCities = selectedCities.filter((c) => c.name !== btn.dataset.city);
            saveSelectedCities(selectedCities);
            syncDockUI();
            renderCityOptions(citySearch?.value || '');
          });
        });
      }
      epaperStateGrid.querySelectorAll('.epaper-state-card').forEach((card) => {
        const stKey = card.dataset.state;
        const pool = STATE_CITIES[stKey] || [];
        const cnt = selectedCities.filter((c) => pool.some((p) => p.name === c.name)).length;
        const badge = card.querySelector('.js-state-badge');
        const sub = card.querySelector('.js-state-sub');
        if (badge) {
          badge.textContent = String(cnt);
          badge.classList.toggle('is-hidden', cnt === 0);
        }
        if (sub) {
          sub.textContent = cnt > 0 ? `${cnt} चुने गए` : (sub.dataset.default || '');
          sub.classList.toggle('has-count', cnt > 0);
        }
      });
    }

    function renderCityOptions(filterStr) {
      if (!pickerGrid) return;
      const pool = STATE_CITIES[currentStateKey] || [];
      const q = (filterStr || '').trim().toLowerCase();
      const filtered = pool.filter((item) => !q || item.name.toLowerCase().includes(q));
      pickerGrid.innerHTML = filtered
        .map((item) => {
          const isSel = selectedCities.some((c) => c.name === item.name);
          const checkSrc = isSel
            ? './assets/2b053f113d5eb63fa66e8433c2e3ef7189b977d3.svg'
            : './assets/0a2fbf8010bc9010bd67c8a7975135dcc0a0ab08.svg';
          return `<button type="button" class="city-pill-option ${isSel ? 'is-selected' : ''}" data-city="${item.name}">
            <span>${item.name}</span>
            <img src="${checkSrc}" alt="" width="22" height="22" />
          </button>`;
        })
        .join('');

      pickerGrid.querySelectorAll('.city-pill-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cname = btn.dataset.city;
          const exists = selectedCities.some((c) => c.name === cname);
          if (exists) {
            selectedCities = selectedCities.filter((c) => c.name !== cname);
          } else {
            if (selectedCities.length >= 4) {
              showToast('आप अधिकतम 4 शहर ही चुन सकते हैं');
              return;
            }
            const found = pool.find((p) => p.name === cname);
            if (found) selectedCities.push(found);
          }
          saveSelectedCities(selectedCities);
          syncDockUI();
          renderCityOptions(citySearch?.value || '');
        });
      });
    }

    epaperStateGrid.querySelectorAll('.js-open-city-modal').forEach((card) => {
      card.addEventListener('click', () => {
        currentStateKey = card.dataset.state || 'rajasthan';
        const stLbl = document.querySelector('.js-city-modal-state');
        const cntLbl = document.querySelector('.js-city-modal-count');
        if (stLbl) stLbl.textContent = card.dataset.stateLabel || '';
        if (cntLbl) cntLbl.textContent = card.dataset.countLabel || '';
        if (citySearch) citySearch.value = '';
        renderCityOptions('');
        openModal('city-picker-modal');
      });
    });

    citySearch?.addEventListener('input', (e) => renderCityOptions(e.target.value));

    document.querySelector('.js-dock-reset')?.addEventListener('click', () => {
      selectedCities = [];
      saveSelectedCities([]);
      syncDockUI();
      showToast('सभी चुने हुए शहर रीसेट किए गए');
    });

    document.querySelector('.js-dock-next')?.addEventListener('click', (e) => {
      if (selectedCities.length === 0) {
        e.preventDefault();
        showToast('कृपया कम से कम 1 शहर चुनें');
      }
    });

    syncDockUI();
  }

  const paperListingGrid = document.querySelector('.js-paper-listing-grid');
  if (paperListingGrid) {
    const saved = getSelectedCities();
    if (saved.length > 0) {
      const gradients = [
        'linear-gradient(135deg,#4f46e5,#6366f1)',
        'linear-gradient(135deg,#a21caf,#db2777)',
        'linear-gradient(135deg,#0d9488,#10b981)',
        'linear-gradient(135deg,#d97706,#ea580c)',
      ];
      paperListingGrid.innerHTML = saved
        .map((c, idx) => `
          <article class="paper-edition-card js-open-reader" data-city="${c.name}" data-state="${c.state}" data-paper="${c.paper}">
            <div class="paper-edition-banner">
              <img class="paper-edition-bg" src="${c.bg}" alt="" />
              <div class="paper-edition-tint" style="background:${gradients[idx % gradients.length]};"></div>
              <img class="paper-edition-front" src="${c.paper}" alt="पत्रिका ${c.name}" />
              <div class="paper-edition-caption"><small>${c.state}</small><strong>${c.name}</strong></div>
            </div>
            <div class="paper-edition-foot">
              <strong>आज का अंक उपलब्ध · ई-पेपर पढ़ें</strong>
              <span>अंक आते ही खुलेगा · 16 पृष्ठ</span>
            </div>
          </article>`)
        .join('');
    }

    document.querySelectorAll('.js-open-reader').forEach((card) => {
      card.addEventListener('click', () => {
        const city = encodeURIComponent(card.dataset.city || 'जयपुर');
        window.location.href = `./epaper-view.html?city=${city}`;
      });
    });
  }

  // ==================== BATCH 4: ACCOUNT HUB PAGES ====================
  function loadSavedUser() {
    try {
      const raw = localStorage.getItem('patrika_user');
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  const currentUser = loadSavedUser();
  if (currentUser) {
    if (currentUser.name) {
      document.querySelectorAll('.js-sidebar-user-name, .js-member-name').forEach((el) => { el.textContent = currentUser.name; });
    }
    if (currentUser.phone) {
      document.querySelectorAll('.js-sidebar-user-phone').forEach((el) => { el.textContent = '+91 ' + currentUser.phone; });
    }
    if (currentUser.maskedPhone) {
      document.querySelectorAll('.user-pill-btn span:nth-child(2)').forEach((el) => { el.textContent = currentUser.maskedPhone; });
    }
  }

  document.querySelectorAll('.js-account-info-toast').forEach((btn) => {
    btn.addEventListener('click', () => {
      showToast(btn.dataset.msg || 'सेटिंग्स अपडेट की गईं');
    });
  });

  // Profile page
  const profForm = document.querySelector('.js-profile-form');
  if (profForm) {
    if (currentUser?.name) document.querySelector('.js-prof-name').value = currentUser.name;
    if (currentUser?.phone) document.querySelector('.js-prof-phone').value = currentUser.phone;

    document.querySelectorAll('.js-gender-group .gender-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.js-gender-group .gender-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });

    document.querySelector('.js-change-photo')?.addEventListener('click', () => {
      const img = document.querySelector('.js-profile-photo');
      if (img) img.src = './assets/5d4c173076c658d9ff9347531d8d67e19c411fb0.png';
      showToast('प्रोफ़ाइल फ़ोटो अपडेट हो गई');
    });

    document.querySelector('.js-remove-photo')?.addEventListener('click', () => {
      const img = document.querySelector('.js-profile-photo');
      if (img) img.src = './assets/7425cb0df893f81ec13d717baa030a4c9eadcc68.svg';
      showToast('प्रोफ़ाइल फ़ोटो हटाई गई');
    });

    profForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = document.querySelector('.js-prof-name')?.value?.trim() || 'कुलदीप कुमार';
      const phoneVal = document.querySelector('.js-prof-phone')?.value?.trim() || '78454 58874';
      const digits = phoneVal.replace(/\D/g, '');
      const masked = '•••' + (digits.slice(-4) || '6205');
      try {
        localStorage.setItem('patrika_user', JSON.stringify({
          loggedIn: true,
          name: nameVal,
          phone: phoneVal,
          maskedPhone: masked,
        }));
      } catch (_) {}
      document.querySelectorAll('.js-sidebar-user-name').forEach((el) => { el.textContent = nameVal; });
      document.querySelectorAll('.js-sidebar-user-phone').forEach((el) => { el.textContent = '+91 ' + phoneVal; });
      showToast('प्रोफ़ाइल जानकारी सफलतापूर्वक सेव हो गई');
    });
  }

  // Interests page (restore + persist)
  const interestsGrid = document.querySelector('.js-interests-grid');
  if (interestsGrid) {
    const countLabel = document.querySelector('.js-interests-count');
    try {
      const storedTopics = JSON.parse(localStorage.getItem('patrika_interests') || 'null');
      if (Array.isArray(storedTopics) && storedTopics.length) {
        interestsGrid.querySelectorAll('.interest-tile').forEach((tile) => {
          const hit = storedTopics.includes(tile.dataset.topic);
          tile.classList.toggle('is-selected', hit);
          const badge = tile.querySelector('.interest-toggle-badge');
          if (badge) badge.textContent = hit ? '×' : '+';
        });
      }
    } catch (_) {}

    function refreshInterestsCount() {
      const n = interestsGrid.querySelectorAll('.interest-tile.is-selected').length;
      if (countLabel) countLabel.textContent = `${n} चुने गए`;
    }
    interestsGrid.querySelectorAll('.interest-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        const selected = tile.classList.toggle('is-selected');
        const badge = tile.querySelector('.interest-toggle-badge');
        if (badge) badge.textContent = selected ? '×' : '+';
        refreshInterestsCount();
      });
    });
    document.querySelector('.js-save-interests')?.addEventListener('click', () => {
      const topics = Array.from(interestsGrid.querySelectorAll('.interest-tile.is-selected')).map((t) => t.dataset.topic);
      if (topics.length === 0) {
        showToast('कृपया कम से कम 1 विषय चुनें');
        return;
      }
      try { localStorage.setItem('patrika_interests', JSON.stringify(topics)); } catch (_) {}
      showToast(`${topics.length} रुचियाँ सफलतापूर्वक सेव हो गईं`);
    });
    refreshInterestsCount();
  }

  // Account Cities page (unlimited multi-city selection, independent from 4-city e-paper limit)
  function getMyPreferredCities() {
    try {
      const raw = localStorage.getItem('patrika_my_cities');
      if (raw !== null) return JSON.parse(raw);
    } catch (_) {}
    return [
      STATE_CITIES.rajasthan[0],
      STATE_CITIES.chhattisgarh[2],
      STATE_CITIES.rajasthan[9],
    ];
  }

  function saveMyPreferredCities(list) {
    try {
      localStorage.setItem('patrika_my_cities', JSON.stringify(list));
    } catch (_) {}
  }

  const myCityFilter = document.querySelector('.js-mycity-filter');
  const myCityChipsWrap = document.querySelector('.js-selected-city-chips');
  if (myCityChipsWrap) {
    let myCitiesList = getMyPreferredCities();

    const myStatePools = {
      'राजस्थान': STATE_CITIES.rajasthan,
      'मध्य प्रदेश': STATE_CITIES.mp,
      'छत्तीसगढ़': STATE_CITIES.chhattisgarh,
      'दिल्ली': makeCities(['नई दिल्ली', 'दक्षिण दिल्ली', 'उत्तरी दिल्ली', 'पूर्वी दिल्ली', 'पश्चिमी दिल्ली', 'द्वारका', 'रोहिणी'], 'दिल्ली', MET_PAPER, MET_BG),
      'उत्तर प्रदेश': makeCities(['लखनऊ', 'कानपुर', 'वाराणसी', 'प्रयागराज', 'आगरा', 'मेरठ', 'नोएडा', 'गाजियाबाद', 'गोरखपुर', 'मथुरा', 'झांसी', 'बरेली', 'अलीगढ़', 'अयोध्या'], 'उत्तर प्रदेश', MET_PAPER, MET_BG),
      'महाराष्ट्र': makeCities(['मुंबई', 'पुणे', 'नागपुर', 'नासिक', 'ठाणे', 'औरंगाबाद', 'सोलापुर', 'कोल्हापुर'], 'महाराष्ट्र', MET_PAPER, MET_BG),
      'बिहार': makeCities(['पटना', 'गया', 'भागलपुर', 'मुजफ्फरपुर', 'दरभंगा', 'पूर्णिया', 'बिहार शरीफ', 'आरा'], 'बिहार', MET_PAPER, MET_BG),
      'हरियाणा': makeCities(['गुरुग्राम', 'फरीदाबाद', 'चंडीगढ़', 'अंबाला', 'हिसार', 'करनाल', 'रोहतक', 'पानीपत'], 'हरियाणा', RAJ_PAPER, RAJ_BG),
    };
    let activeStateName = 'राजस्थान';
    const mcPickerGrid = document.querySelector('#city-picker-modal .js-city-picker-grid');
    const mcSearch = document.querySelector('#city-picker-modal .js-city-search');

    function renderMyCityChips() {
      myCityChipsWrap.innerHTML = myCitiesList
        .map((c) => `<button type="button" class="epaper-city-chip js-remove-city-chip" data-city="${c.name}" style="padding:5px 14px;font-size:14px;">${c.name} ×</button>`)
        .join('');
      const btn = document.querySelector('.js-mycity-continue');
      if (btn) btn.textContent = `आगे बढ़ें (${myCitiesList.length})`;
      const mcCount = document.querySelector('#city-picker-modal .js-modal-selected-count');
      if (mcCount) mcCount.textContent = `${myCitiesList.length} शहर चुने गए`;

      document.querySelectorAll('.js-account-state-card').forEach((card) => {
        const st = card.dataset.state || '';
        const pool = myStatePools[st] || [];
        const cnt = myCitiesList.filter((c) => pool.some((p) => p.name === c.name)).length;
        const pill = card.querySelector('.account-state-pill');
        if (pill) {
          pill.textContent = String(cnt);
          pill.classList.toggle('is-hidden', cnt === 0);
        }
      });
    }

    function renderMyCityOptions(filterStr) {
      if (!mcPickerGrid) return;
      const pool = myStatePools[activeStateName] || [];
      const q = (filterStr || '').trim().toLowerCase();
      mcPickerGrid.innerHTML = pool
        .filter((it) => !q || it.name.toLowerCase().includes(q))
        .map((it) => {
          const sel = myCitiesList.some((c) => c.name === it.name);
          const src = sel ? './assets/2b053f113d5eb63fa66e8433c2e3ef7189b977d3.svg' : './assets/0a2fbf8010bc9010bd67c8a7975135dcc0a0ab08.svg';
          return `<button type="button" class="city-pill-option ${sel ? 'is-selected' : ''}" data-city="${it.name}"><span>${it.name}</span><img src="${src}" alt="" width="22" height="22" /></button>`;
        })
        .join('');
      mcPickerGrid.querySelectorAll('.city-pill-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          const cn = opt.dataset.city;
          if (myCitiesList.some((c) => c.name === cn)) {
            myCitiesList = myCitiesList.filter((c) => c.name !== cn);
          } else {
            const item = pool.find((p) => p.name === cn);
            if (item) myCitiesList.push(item);
          }
          saveMyPreferredCities(myCitiesList);
          renderMyCityChips();
          renderMyCityOptions(mcSearch?.value || '');
        });
      });
    }

    myCityChipsWrap.addEventListener('click', (e) => {
      const chip = e.target.closest('.js-remove-city-chip');
      if (!chip) return;
      myCitiesList = myCitiesList.filter((c) => c.name !== chip.dataset.city);
      saveMyPreferredCities(myCitiesList);
      renderMyCityChips();
      renderMyCityOptions(mcSearch?.value || '');
      showToast(`${chip.dataset.city} हटाया गया`);
    });

    document.querySelectorAll('.js-account-state-card').forEach((card) => {
      card.addEventListener('click', () => {
        activeStateName = card.dataset.state || 'राजस्थान';
        const pool = myStatePools[activeStateName] || [];
        const stEl = document.querySelector('#city-picker-modal .js-city-modal-state');
        const cntEl = document.querySelector('#city-picker-modal .js-city-modal-count');
        if (stEl) stEl.textContent = activeStateName;
        if (cntEl) cntEl.textContent = `${pool.length} शहर`;
        if (mcSearch) mcSearch.value = '';
        renderMyCityOptions('');
        openModal('city-picker-modal');
      });
    });

    mcSearch?.addEventListener('input', (e) => renderMyCityOptions(e.target.value));
    myCityFilter?.addEventListener('input', (e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      document.querySelectorAll('.js-account-state-card').forEach((c) => {
        const st = c.dataset.state || '';
        const pool = myStatePools[st] || [];
        const matchesState = st.toLowerCase().includes(q);
        const matchesCity = pool.some((p) => p.name.toLowerCase().includes(q));
        c.style.display = !q || matchesState || matchesCity ? 'block' : 'none';
      });
    });
    document.querySelector('.js-mycity-continue')?.addEventListener('click', (e) => {
      if (myCitiesList.length === 0) {
        e.preventDefault();
        showToast('कृपया कम से कम 1 शहर चुनें');
      }
    });
    renderMyCityChips();
  }

  // Author Follow List page
  document.querySelectorAll('.js-toggle-follow').forEach((btn) => {
    btn.addEventListener('click', () => {
      const isFollowing = btn.textContent.trim() === 'अनफॉलो';
      btn.textContent = isFollowing ? '+ फ़ॉलो करें' : 'अनफॉलो';
      btn.classList.toggle('pill-action-outline', !isFollowing);
      btn.classList.toggle('pill-action-soft', isFollowing);
      showToast(isFollowing ? `${btn.dataset.author} को अनफॉलो किया गया` : `${btn.dataset.author} को फ़ॉलो किया गया`);
    });
  });

  // Saved Links page
  const savedCard = document.querySelector('.js-saved-list-card');
  if (savedCard) {
    const savedCountEl = document.querySelector('.js-saved-count');
    const savedEmptyEl = document.querySelector('.js-saved-empty');
    savedCard.addEventListener('click', (e) => {
      const rem = e.target.closest('.js-remove-saved');
      if (!rem) return;
      rem.closest('.js-saved-row')?.remove();
      const left = savedCard.querySelectorAll('.js-saved-row').length;
      if (savedCountEl) savedCountEl.textContent = String(left);
      if (savedEmptyEl) savedEmptyEl.classList.toggle('is-hidden', left > 0);
      showToast('लेख सेव्ड लिंक्स से हटाया गया');
    });
  }

  // ==================== BATCH 5: RICH MENU, MEMBERSHIP SYNC, NOTIFICATIONS, DEVICES, MOUSE-CONTROLLED EPAPER ====================
  const memPlanEl = document.querySelector('.js-member-plan');
  const memHistoryEl = document.querySelector('.js-payment-history');
  const memStatusEl = document.querySelector('.membership-status-pill');
  if (memPlanEl) {
    try {
      const mData = JSON.parse(localStorage.getItem('patrika_membership') || 'null');
      if (mData && mData.plan && mData.active !== false) {
        memPlanEl.textContent = mData.plan;
        if (memStatusEl) memStatusEl.textContent = 'सक्रीय';
        if (memHistoryEl && mData.price) {
          const row = document.createElement('div');
          row.className = 'payment-history-row';
          row.innerHTML = `<div><strong style="font-size:20px;">${mData.price}</strong><div style="font-size:13px;color:var(--muted);">आज · ${mData.method || 'UPI'} (${mData.plan})</div></div><span class="status-badge status-badge--success">सफल</span>`;
          memHistoryEl.prepend(row);
        }
      } else {
        memPlanEl.textContent = 'कोई सक्रिय प्लान नहीं';
        if (memStatusEl) {
          memStatusEl.textContent = 'निष्क्रिय';
          memStatusEl.style.background = '#fee2e2';
          memStatusEl.style.color = '#b91c1c';
        }
      }
    } catch (_) {}
  }

  document.querySelectorAll('.js-data-saver-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = btn.classList.toggle('is-on');
      showToast(on ? 'डेटा सेवर मोड चालू किया गया' : 'डेटा सेवर मोड बंद किया गया');
    });
  });

  document.querySelectorAll('.js-open-signout-modal').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      userMenu?.classList.remove('is-open');
      openModal('signout-modal');
    });
  });

  document.querySelectorAll('.js-open-delete-account-modal').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal('delete-account-modal');
    });
  });

  document.querySelectorAll('.js-confirm-delete-account').forEach((btn) => {
    btn.addEventListener('click', () => {
      performGlobalLogout();
      closeAllModals();
      showToast('आपका खाता हटाने का अनुरोध दर्ज हो गया है');
      setTimeout(() => {
        window.location.href = './login.html';
      }, 900);
    });
  });

  // Notifications Settings page (with localStorage persistence)
  const notifMaster = document.querySelector('.js-notif-master');
  const notifItems = Array.from(document.querySelectorAll('.js-notif-item'));
  if (notifMaster && notifItems.length) {
    function saveNotifs() {
      try {
        localStorage.setItem('patrika_notifications', JSON.stringify({
          master: notifMaster.classList.contains('is-on'),
          items: notifItems.map((el) => el.classList.contains('is-on')),
        }));
      } catch (_) {}
    }
    try {
      const savedNotif = JSON.parse(localStorage.getItem('patrika_notifications') || 'null');
      if (savedNotif && Array.isArray(savedNotif.items)) {
        notifMaster.classList.toggle('is-on', !!savedNotif.master);
        notifMaster.setAttribute('aria-pressed', String(!!savedNotif.master));
        notifItems.forEach((el, idx) => {
          const state = Boolean(savedNotif.items[idx]);
          el.classList.toggle('is-on', state);
          el.setAttribute('aria-pressed', String(state));
        });
      }
    } catch (_) {}

    notifMaster.addEventListener('click', () => {
      const muteAll = notifMaster.classList.toggle('is-on');
      notifMaster.setAttribute('aria-pressed', String(muteAll));
      notifItems.forEach((t) => {
        t.classList.toggle('is-on', !muteAll);
        t.setAttribute('aria-pressed', String(!muteAll));
      });
      saveNotifs();
      showToast(muteAll ? 'सभी नोटिफ़िकेशन बंद किए गए' : 'नोटिफ़िकेशन पुनः चालू किए गए');
    });

    notifItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        const isOn = btn.classList.toggle('is-on');
        btn.setAttribute('aria-pressed', String(isOn));
        if (isOn) {
          notifMaster.classList.remove('is-on');
          notifMaster.setAttribute('aria-pressed', 'false');
        }
        saveNotifs();
        showToast('सूचना प्राथमिकता अपडेट हो गई');
      });
    });
  }

  // Devices Management page (with persistence)
  const devicesList = document.querySelector('.js-devices-list');
  const devicesCountLabel = document.querySelector('.js-devices-count-label');
  if (devicesList) {
    try {
      const removedDevices = JSON.parse(localStorage.getItem('patrika_removed_devices') || '[]');
      if (Array.isArray(removedDevices) && removedDevices.length) {
        devicesList.querySelectorAll('.js-remove-device').forEach((btn) => {
          if (removedDevices.includes(btn.dataset.device)) {
            btn.closest('.js-device-row')?.remove();
          }
        });
        const leftInit = devicesList.querySelectorAll('.js-device-row').length;
        if (devicesCountLabel) devicesCountLabel.textContent = `${leftInit}/3 डिवाइस इस्तेमाल में`;
      }
    } catch (_) {}

    devicesList.addEventListener('click', (e) => {
      const rem = e.target.closest('.js-remove-device');
      if (!rem) return;
      const devName = rem.dataset.device || '';
      rem.closest('.js-device-row')?.remove();
      try {
        const prev = JSON.parse(localStorage.getItem('patrika_removed_devices') || '[]');
        if (devName && !prev.includes(devName)) {
          prev.push(devName);
          localStorage.setItem('patrika_removed_devices', JSON.stringify(prev));
        }
      } catch (_) {}
      const left = devicesList.querySelectorAll('.js-device-row').length;
      if (devicesCountLabel) devicesCountLabel.textContent = `${left}/3 डिवाइस इस्तेमाल में`;
      showToast(`${devName || 'डिवाइस'} को सफलतापूर्वक साइन आउट किया गया`);
    });
  }

  // Full E-paper View Page (2498:17937) - Full Mouse Control (Drag Pan, Wheel Zoom, Double-Click Zoom, Crop Box, Page Flip)
  const fullImg = document.querySelector('.js-reader-full-img');
  const readerStage = document.querySelector('.js-reader-stage');
  const readerSheet = document.querySelector('.js-reader-sheet');
  if (fullImg && readerStage && readerSheet) {
    const qCity = urlParams.get('city');
    const cityNameEl = document.querySelector('.js-reader-city-name');
    if (qCity && cityNameEl) {
      cityNameEl.textContent = qCity;
      document.title = `${qCity} ई-पेपर — पत्रिका`;
    }

    const edSwitchBtn = document.querySelector('.js-edition-switch-btn');
    const edSwitchMenu = document.querySelector('.js-edition-switch-menu');
    if (edSwitchBtn && edSwitchMenu) {
      const savedList = getSelectedCities();
      if (savedList.length) {
        edSwitchMenu.innerHTML = savedList
          .map((c) => `<a href="./epaper-view.html?city=${encodeURIComponent(c.name)}">${c.name} (${c.state})</a>`)
          .join('') + '<a href="./epaper-cities.html" style="color:var(--primary);">+ अन्य शहर बदलें</a>';
      }
      edSwitchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        edSwitchMenu.classList.toggle('is-open');
      });
      document.addEventListener('click', () => edSwitchMenu.classList.remove('is-open'));
    }

    let zoomPct = 100;
    const zoomLbl = document.querySelector('.js-zoom-label');
    function updateZoom(nextPct) {
      zoomPct = Math.max(75, Math.min(225, nextPct));
      if (zoomLbl) zoomLbl.textContent = zoomPct + '%';
      readerSheet.style.width = zoomPct + '%';
      readerSheet.style.maxWidth = (1512 * (zoomPct / 100)) + 'px';
    }

    document.querySelector('.js-zoom-in')?.addEventListener('click', () => updateZoom(zoomPct + 25));
    document.querySelector('.js-zoom-out')?.addEventListener('click', () => updateZoom(zoomPct - 25));

    // Ctrl + Mouse Wheel Zoom & Double-Click Zoom Toggle
    readerStage.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        updateZoom(zoomPct + (e.deltaY < 0 ? 15 : -15));
      }
    }, { passive: false });

    readerStage.addEventListener('dblclick', () => {
      updateZoom(zoomPct > 110 ? 100 : 150);
    });

    // Mouse Crop Mode OR Drag-to-Pan
    const cropBtn = document.querySelector('.js-crop-toggle');
    const cropBox = document.querySelector('.js-crop-box');
    let isCropMode = false;
    let isDragging = false;
    let startX = 0, startY = 0, scrollStartX = 0, scrollStartY = 0;

    cropBtn?.addEventListener('click', () => {
      isCropMode = !isCropMode;
      cropBtn.classList.toggle('is-active', isCropMode);
      cropBtn.setAttribute('aria-pressed', String(isCropMode));
      readerStage.classList.toggle('is-crop-mode', isCropMode);
      cropBox?.classList.add('is-hidden');
      showToast(isCropMode ? 'क्रॉप मोड चालू: माउस से खबर का क्षेत्र चुनें' : 'पैन मोड चालू: माउस से पेज खींचें');
    });

    readerStage.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      scrollStartX = readerStage.scrollLeft;
      scrollStartY = readerStage.scrollTop;
      if (isCropMode && cropBox) {
        cropBox.classList.remove('is-hidden');
        cropBox.style.left = startX + 'px';
        cropBox.style.top = startY + 'px';
        cropBox.style.width = '0px';
        cropBox.style.height = '0px';
      } else {
        readerStage.classList.add('is-dragging');
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      if (isCropMode && cropBox) {
        const left = Math.min(startX, e.clientX);
        const top = Math.min(startY, e.clientY);
        const w = Math.abs(e.clientX - startX);
        const h = Math.abs(e.clientY - startY);
        cropBox.style.left = left + 'px';
        cropBox.style.top = top + 'px';
        cropBox.style.width = w + 'px';
        cropBox.style.height = h + 'px';
      } else {
        readerStage.scrollLeft = scrollStartX - (e.clientX - startX);
        readerStage.scrollTop = scrollStartY - (e.clientY - startY);
      }
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      readerStage.classList.remove('is-dragging');
      if (isCropMode && cropBox) {
        const w = parseInt(cropBox.style.width || '0', 10);
        if (w > 24) {
          showToast('खबर की कटिंग सफलतापूर्वक क्लिप व कॉपी हो गई ✓');
        }
        setTimeout(() => cropBox.classList.add('is-hidden'), 650);
      }
    });

    const pageButtons = Array.from(document.querySelectorAll('.js-reader-pager .reader-page-num'));
    const pageBadge = document.querySelector('.js-reader-page-badge');
    let activePage = 1;
    function setReaderPage(pg) {
      const total = pageButtons.length || 5;
      activePage = Math.max(1, Math.min(total, pg));
      pageButtons.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.page) === activePage));
      if (pageBadge) pageBadge.textContent = `पृष्ठ ${activePage} / ${total}`;
      readerStage.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`पृष्ठ ${activePage} लोड किया गया`);
    }
    pageButtons.forEach((btn) => {
      btn.addEventListener('click', () => setReaderPage(Number(btn.dataset.page || 1)));
    });
    document.querySelector('.js-reader-prev')?.addEventListener('click', () => setReaderPage(activePage - 1));
    document.querySelector('.js-reader-next')?.addEventListener('click', () => setReaderPage(activePage + 1));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') setReaderPage(activePage - 1);
      if (e.key === 'ArrowRight') setReaderPage(activePage + 1);
    });
  }

  syncHeaderPageTitle();
})();
