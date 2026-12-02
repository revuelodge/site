/* Revue Lodge & Accommodation — Main Site Application */
(function (global) {
  'use strict';

  var Data = global.RevueData;
  var Store = global.RevueStore;
  var Pdf = global.RevuePdf;
  var MapMod = global.RevueMap;

  var WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var WEEKDAYS_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

  var todayStr = Store.formatIsoDate(new Date());

  var state = {
    lang: 'en',
    selectedSuiteId: 'poolside-veranda',
    calendarMonth: todayStr.slice(0, 7),
    checkIn: Store.addDays(todayStr, 1),
    checkOut: Store.addDays(todayStr, 3),
    selectingEnd: false,
    calendarMessage: null,
    guests: 2,
    includeBreakfast: true,
    breakfastGuests: 2,
    redeemPoints: 0,
    loyaltyLookup: null,
    confirmedBooking: null,
    confirmedEmail: null,
    confirmedLoyalty: null,
    galleryFilter: 'all',
    lightboxIndex: null,
    selectedLandmarkId: 'lodge',
    portalTab: 'loyalty',
    loyaltyEmail: 'guest@revuelodge.co.mz',
    privacyEmail: '',
    privacyRef: '',
    privacyStep: 'verify', // 'verify' | 'code' | 'dashboard'
    privacyPreviewCode: null,
    privacyVerifiedEmail: null,
    privacyStatusMsg: null,
    privacyErrorMsg: null,
  };

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRules() {
    return Store.loadDb().pricingRules;
  }

  function getActiveSuite() {
    return (
      Data.INITIAL_SUITES.find(function (s) {
        return s.id === state.selectedSuiteId;
      }) || Data.INITIAL_SUITES[0]
    );
  }

  function showSnackbar(text) {
    var sb = el('snackbar');
    if (!sb) return;
    sb.textContent = text;
    sb.classList.remove('hidden');
    setTimeout(function () {
      sb.classList.add('hidden');
    }, 2200);
  }

  function selectSuite(suiteId) {
    state.selectedSuiteId = suiteId;
    var suite = getActiveSuite();
    if (state.guests > suite.maxGuests) {
      state.guests = suite.maxGuests;
      state.breakfastGuests = suite.maxGuests;
    }
    state.confirmedBooking = null;
    state.confirmedEmail = null;
    state.confirmedLoyalty = null;
    renderHeroPreview();
    renderSuitesStrip();
    renderCalendar();
    renderCheckoutPanel();
    renderRatesList();
  }

  function renderTranslations() {
    var lang = state.lang;
    var t = Data.COPY[lang];
    document.documentElement.lang = lang;

    // Language switch buttons
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      var btnLang = btn.getAttribute('data-lang-btn');
      btn.classList.toggle('active', btnLang === lang);
    });

    // Navbar & mobile drawer
    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      var key = node.getAttribute('data-i18n');
      if (!key) return;
      var parts = key.split('.');
      var val = t;
      for (var i = 0; i < parts.length; i += 1) {
        val = val ? val[parts[i]] : null;
      }
      if (typeof val === 'string') {
        node.textContent = val;
      }
    });

    // Hero Highlights
    var highlightsEl = el('hero-highlights');
    if (highlightsEl) {
      highlightsEl.innerHTML = t.hero.highlights
        .map(function (item) {
          return (
            '<div class="highlight-card">' +
            '<p class="highlight-label">' + escapeHtml(item.label) + '</p>' +
            '<p class="highlight-value tabular-nums">' + escapeHtml(item.value) + '</p>' +
            '<p class="highlight-note">' + escapeHtml(item.note) + '</p>' +
            '</div>'
          );
        })
        .join('');
    }

    // Hero dropdown options
    var jump = el('hero-suite-jump');
    if (jump) {
      var rules = getRules();
      jump.innerHTML = Data.INITIAL_SUITES.map(function (s) {
        var name = lang === 'pt' ? s.namePt : s.name;
        var rate = Store.formatMzn(Store.getSuiteBaseRate(s, rules));
        return (
          '<option value="' +
          escapeHtml(s.id) +
          '">' +
          escapeHtml(name + ' · ' + rate) +
          '</option>'
        );
      }).join('');
      jump.value = state.selectedSuiteId;
    }

    // 4-step guide
    var stepsGrid = el('booking-steps-grid');
    if (stepsGrid) {
      var steps = [
        {
          step: '1 · Pick a Room',
          stepPt: '1 · Escolha o Quarto',
          desc: 'Tap the suite that fits your stay.',
          descPt: 'Toque na suite ideal para si.',
        },
        {
          step: '2 · Pick Your Dates',
          stepPt: '2 · Escolha as Datas',
          desc: 'Tap arrival day, then departure day (2+ nights).',
          descPt: 'Toque no dia de entrada e no de saída (2+ noites).',
        },
        {
          step: '3 · Add Details',
          stepPt: '3 · Seus Dados',
          desc: 'Choose breakfast & enter name, email, and phone.',
          descPt: 'Escolha pequeno-almoço e os seus contactos.',
        },
        {
          step: '4 · Pay on WhatsApp',
          stepPt: '4 · Pague no WhatsApp',
          desc: 'No card needed now — pay via M-Pesa or transfer.',
          descPt: 'Sem cartão agora — pague por M-Pesa ou transferência.',
        },
      ];
      stepsGrid.innerHTML = steps
        .map(function (item) {
          return (
            '<div class="step-card">' +
            '<p class="step-card-title">' + escapeHtml(lang === 'pt' ? item.stepPt : item.step) + '</p>' +
            '<p class="step-card-desc">' + escapeHtml(lang === 'pt' ? item.descPt : item.desc) + '</p>' +
            '</div>'
          );
        })
        .join('');
    }

    // Bilingual static copy spans
    document.querySelectorAll('[data-en][data-pt]').forEach(function (node) {
      node.textContent = lang === 'pt' ? node.getAttribute('data-pt') : node.getAttribute('data-en');
    });

    // Placeholders
    var reqInput = el('bk-requests');
    if (reqInput) {
      reqInput.placeholder =
        lang === 'pt'
          ? 'Ex.: Chegada às 18h, preferência de ovos'
          : 'e.g. Arriving around 18:00, scrambled eggs';
    }
    var msgInput = el('cnt-msg');
    if (msgInput) {
      msgInput.placeholder =
        lang === 'pt'
          ? 'Indique datas pretendidas, número de hóspedes ou dúvidas...'
          : 'Share preferred dates, guest count, or arrival details...';
    }

    renderHeroPreview();
    renderSuitesStrip();
    renderCalendar();
    renderCheckoutPanel();
    renderGallery();
    renderRatesSection();
    renderTestimonials();
    renderLandmarks();
    renderLoyaltyStatus();
    renderPrivacyPanel();
  }

  function renderHeroPreview() {
    var lang = state.lang;
    var suite = getActiveSuite();
    var rules = getRules();
    var rate = Store.getSuiteBaseRate(suite, rules);

    var img = el('hero-preview-img');
    var badge = el('hero-rate-badge');
    var capTitle = el('hero-caption-title');
    var capSub = el('hero-caption-sub');
    var pills = el('hero-suite-pills');
    var jump = el('hero-suite-jump');

    if (jump) jump.value = suite.id;
    if (img) {
      img.src = suite.imageUrl;
      img.alt = lang === 'pt' ? suite.namePt : suite.name;
    }
    if (badge) {
      badge.innerHTML =
        escapeHtml(Store.formatMzn(rate)) +
        '<span class="unit">' +
        (lang === 'pt' ? ' / noite' : ' / night') +
        '</span>';
    }
    if (capTitle) {
      capTitle.textContent = lang === 'pt' ? suite.namePt : suite.name;
    }
    if (capSub) {
      var tagline = lang === 'pt' ? suite.taglinePt : suite.tagline;
      capSub.textContent =
        tagline +
        ' · ' +
        suite.sizeSqm +
        ' m² · Max ' +
        suite.maxGuests +
        ' ' +
        (lang === 'pt' ? 'hóspedes' : 'guests');
    }
    if (pills) {
      pills.innerHTML = Data.INITIAL_SUITES.map(function (s, idx) {
        var active = s.id === suite.id;
        var label = lang === 'pt' ? s.namePt : s.name;
        return (
          '<button type="button" class="hero-pill-btn' +
          (active ? ' active' : '') +
          '" data-hero-suite="' +
          escapeHtml(s.id) +
          '" title="' +
          escapeHtml(label) +
          '" aria-label="' +
          escapeHtml(label) +
          '">' +
          (idx + 1) +
          '</button>'
        );
      }).join('');
      pills.querySelectorAll('[data-hero-suite]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectSuite(btn.getAttribute('data-hero-suite'));
        });
      });
    }
  }

  function renderSuitesStrip() {
    var strip = el('suites-selector-strip');
    if (!strip) return;
    var lang = state.lang;
    var rules = getRules();
    strip.innerHTML = Data.INITIAL_SUITES.map(function (suite) {
      var active = suite.id === state.selectedSuiteId;
      var rate = Store.getSuiteBaseRate(suite, rules);
      var name = lang === 'pt' ? suite.namePt : suite.name;
      return (
        '<button type="button" class="suite-card' +
        (active ? ' active' : '') +
        '" data-select-suite="' +
        escapeHtml(suite.id) +
        '">' +
        '<div class="suite-card-img-wrap">' +
        '<img src="' + escapeHtml(suite.imageUrl) + '" alt="' + escapeHtml(name) + '" class="suite-card-img" />' +
        '</div>' +
        '<div class="suite-card-body">' +
        '<div>' +
        '<p class="suite-card-name">' + escapeHtml(name) + '</p>' +
        '<p class="suite-card-specs">' +
        suite.sizeSqm +
        ' m² · Max ' +
        suite.maxGuests +
        ' ' +
        (lang === 'pt' ? 'hóspedes' : 'guests') +
        '</p>' +
        '</div>' +
        '<div class="suite-card-price-row">' +
        '<span class="suite-card-price tabular-nums">' + escapeHtml(Store.formatMzn(rate)) + '</span>' +
        '<span class="suite-card-unit">' + (lang === 'pt' ? '/ noite base' : '/ base night') + '</span>' +
        '</div>' +
        '</div>' +
        '</button>'
      );
    }).join('');

    strip.querySelectorAll('[data-select-suite]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectSuite(btn.getAttribute('data-select-suite'));
      });
    });
  }

  function renderCalendar() {
    var lang = state.lang;
    var suite = getActiveSuite();
    var rules = getRules();
    var days = Store.getAvailability(state.calendarMonth, suite.id);

    var calTitle = el('calendar-suite-title');
    if (calTitle) calTitle.textContent = lang === 'pt' ? suite.namePt : suite.name;

    var hintEl = el('calendar-step-hint');
    if (hintEl) {
      hintEl.textContent = state.selectingEnd
        ? lang === 'pt'
          ? 'Passo 2 de 2: Clique na data de saída (mín. ' +
            rules.minNights +
            ' noites após ' +
            state.checkIn +
            ').'
          : 'Step 2 of 2: Tap your check-out date (at least ' +
            rules.minNights +
            ' nights after ' +
            state.checkIn +
            ').'
        : lang === 'pt'
          ? 'Passo 1 de 2: Escolha a data de entrada no calendário ou um atalho abaixo.'
          : 'Step 1 of 2: Tap your check-in date below, or pick a quick stay length.';
    }

    var parts = state.calendarMonth.split('-').map(Number);
    var headingEl = el('calendar-month-heading');
    if (headingEl) {
      headingEl.textContent = new Intl.DateTimeFormat(lang === 'pt' ? 'pt-PT' : 'en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(parts[0], parts[1] - 1, 1)));
    }

    var gridEl = el('calendar-grid');
    if (gridEl) {
      var weekdays = lang === 'pt' ? WEEKDAYS_PT : WEEKDAYS_EN;
      var html = weekdays
        .map(function (wd) {
          return '<div class="calendar-weekday">' + wd + '</div>';
        })
        .join('');

      var firstDow = new Date(Date.UTC(parts[0], parts[1] - 1, 1)).getUTCDay();
      var leadingEmpty = firstDow === 0 ? 6 : firstDow - 1;
      for (var i = 0; i < leadingEmpty; i += 1) {
        html += '<div class="calendar-empty"></div>';
      }

      days.forEach(function (day) {
        var isPast = day.date < todayStr;
        var isStart = day.date === state.checkIn;
        var isEnd = day.date === state.checkOut;
        var inRange = day.date > state.checkIn && day.date < state.checkOut;
        var reserved = !day.isAvailableForSuite;
        var dayNum = Number(day.date.slice(8, 10));

        var btnClass = 'cal-day-btn';
        if (isPast) btnClass += ' past';
        else if (isStart || isEnd) btnClass += ' selected';
        else if (inRange) btnClass += ' in-range';
        else if (reserved) btnClass += ' reserved';

        var rateClass = 'cal-day-rate';
        if (!isStart && !isEnd && !reserved) {
          if (day.demandLabel === 'Peak' || day.demandLabel === 'High Demand') rateClass += ' peak';
          else if (day.demandLabel === 'Saver') rateClass += ' saver';
        }

        var subText = '';
        if (!isPast) {
          if (isStart) subText = lang === 'pt' ? 'Entrada' : 'Arrive';
          else if (isEnd) subText = lang === 'pt' ? 'Saída' : 'Leave';
          else if (reserved) subText = lang === 'pt' ? 'Ocup.' : 'Taken';
          else subText = (day.finalRateMzn / 1000).toFixed(1) + 'k';
        }

        html +=
          '<button type="button" class="' +
          btnClass +
          '" data-cal-date="' +
          day.date +
          '" data-cal-avail="' +
          (day.isAvailableForSuite ? '1' : '0') +
          '"' +
          (isPast ? ' disabled' : '') +
          ' title="' +
          escapeHtml(day.date + ' · ' + Store.formatMzn(day.finalRateMzn) + ' · ' + day.demandLabel) +
          '">' +
          '<span class="cal-day-num tabular-nums">' +
          dayNum +
          '</span>' +
          (subText ? '<span class="' + rateClass + ' tabular-nums">' + subText + '</span>' : '') +
          '</button>';
      });

      gridEl.innerHTML = html;
      gridEl.querySelectorAll('[data-cal-date]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var dateStr = btn.getAttribute('data-cal-date');
          var avail = btn.getAttribute('data-cal-avail') === '1';
          handleDateClick(dateStr, avail);
        });
      });
    }

    var calMsgEl = el('calendar-message');
    if (calMsgEl) {
      if (state.calendarMessage) {
        calMsgEl.textContent = state.calendarMessage;
        calMsgEl.classList.remove('hidden');
      } else {
        calMsgEl.classList.add('hidden');
      }
    }

    // Suite Specification
    var specDesc = el('suite-spec-desc');
    var specAmenities = el('suite-amenities-list');
    if (specDesc) specDesc.textContent = lang === 'pt' ? suite.descriptionPt : suite.description;
    if (specAmenities) {
      var list = lang === 'pt' ? suite.amenitiesPt : suite.amenities;
      specAmenities.innerHTML = list
        .map(function (am) {
          return (
            '<span class="amenity-item">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#143B62" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
            escapeHtml(am) +
            '</span>'
          );
        })
        .join('');
    }
  }

  function handleDateClick(dateStr, isAvail) {
    var lang = state.lang;
    var rules = getRules();
    state.calendarMessage = null;
    if (dateStr < todayStr) return;

    if (!state.selectingEnd) {
      if (!isAvail) {
        state.calendarMessage =
          lang === 'pt'
            ? 'Esta data já está reservada para esta suite. Escolha outra data ou outra suite.'
            : 'That date is already reserved for this suite. Choose another date or suite.';
        renderCalendar();
        return;
      }
      state.checkIn = dateStr;
      state.checkOut = Store.addDays(dateStr, rules.minNights);
      state.selectingEnd = true;
      renderCalendar();
      renderCheckoutPanel();
      return;
    }

    if (dateStr <= state.checkIn) {
      if (!isAvail) return;
      state.checkIn = dateStr;
      state.checkOut = Store.addDays(dateStr, rules.minNights);
      state.selectingEnd = true;
      renderCalendar();
      renderCheckoutPanel();
      return;
    }

    var minOut = Store.addDays(state.checkIn, rules.minNights);
    if (dateStr < minOut) {
      state.calendarMessage =
        lang === 'pt'
          ? 'A estadia mínima é de ' + rules.minNights + ' noites consecutivas.'
          : 'Minimum stay is ' + rules.minNights + ' consecutive nights.';
      state.checkOut = minOut;
      state.selectingEnd = false;
      renderCalendar();
      renderCheckoutPanel();
      return;
    }

    state.checkOut = dateStr;
    state.selectingEnd = false;
    renderCalendar();
    renderCheckoutPanel();
  }

  function renderCheckoutPanel() {
    var lang = state.lang;
    var suite = getActiveSuite();
    var rules = getRules();

    var formContainer = el('checkout-form-wrap');
    var confirmedContainer = el('checkout-confirmed-wrap');
    if (!formContainer || !confirmedContainer) return;

    if (state.confirmedBooking) {
      formContainer.classList.add('hidden');
      confirmedContainer.classList.remove('hidden');

      var bk = state.confirmedBooking;
      el('conf-ref').textContent = bk.bookingRef;
      el('conf-summary').textContent =
        bk.suiteName +
        ' · ' +
        bk.checkIn +
        ' → ' +
        bk.checkOut +
        ' (' +
        bk.nights +
        ' ' +
        (lang === 'pt' ? 'noites' : 'nights') +
        ')';
      el('conf-total').textContent = Store.formatMzn(bk.totalMzn);
      el('conf-points').textContent = '+' + bk.pointsEarned + ' pts';
      el('conf-whatsapp-link').href = bk.whatsappUrl;

      var tierRow = el('conf-tier-row');
      if (state.confirmedLoyalty) {
        tierRow.classList.remove('hidden');
        el('conf-tier-val').textContent =
          state.confirmedLoyalty.tier + ' (' + state.confirmedLoyalty.points + ' pts)';
      } else {
        tierRow.classList.add('hidden');
      }

      var viewEmailBtn = el('conf-view-email-btn');
      var emailNotice = el('conf-email-notice');
      if (state.confirmedEmail) {
        viewEmailBtn.classList.remove('hidden');
        emailNotice.classList.remove('hidden');
        emailNotice.textContent =
          lang === 'pt'
            ? 'Confirmação automática registada para ' + state.confirmedEmail.toEmail + '.'
            : 'Confirmation receipt ready for ' + state.confirmedEmail.toEmail + '.';
      } else {
        viewEmailBtn.classList.add('hidden');
        emailNotice.classList.add('hidden');
      }
      return;
    }

    formContainer.classList.remove('hidden');
    confirmedContainer.classList.add('hidden');

    var inEl = el('bk-checkin');
    var outEl = el('bk-checkout');
    if (inEl) {
      inEl.min = todayStr;
      inEl.value = state.checkIn;
    }
    if (outEl) {
      outEl.min = Store.addDays(state.checkIn, rules.minNights);
      outEl.value = state.checkOut;
    }

    var guestsSel = el('bk-guests');
    if (guestsSel) {
      var gOpts = '';
      for (var g = 1; g <= suite.maxGuests; g += 1) {
        var gLabel =
          g === 1 ? (lang === 'pt' ? 'Hóspede' : 'Guest') : lang === 'pt' ? 'Hóspedes' : 'Guests';
        gOpts += '<option value="' + g + '">' + g + ' ' + gLabel + '</option>';
      }
      guestsSel.innerHTML = gOpts;
      guestsSel.value = String(state.guests);
    }

    var bfSel = el('bk-breakfast');
    if (bfSel) {
      var bOpts =
        '<option value="0">' +
        (lang === 'pt' ? 'Sem pequeno-almoço' : 'No breakfast') +
        '</option>';
      for (var b = 1; b <= state.guests; b += 1) {
        bOpts +=
          '<option value="' +
          b +
          '">' +
          b +
          ' × ' +
          rules.breakfastPerPersonMzn +
          ' MZN / ' +
          (lang === 'pt' ? 'noite' : 'night') +
          '</option>';
      }
      bfSel.innerHTML = bOpts;
      bfSel.value = state.includeBreakfast ? String(state.breakfastGuests) : '0';
    }

    var bfDetails = el('bk-breakfast-details');
    if (bfDetails) {
      bfDetails.classList.toggle('hidden', !state.includeBreakfast);
      bfDetails.textContent = Data.COPY[lang].booking.breakfastDetails;
    }

    // Live quote
    var emailVal = el('bk-email') ? el('bk-email').value : '';
    var quoteRes = Store.getQuote({
      suiteId: suite.id,
      checkIn: state.checkIn,
      checkOut: state.checkOut,
      guests: state.guests,
      includeBreakfast: state.includeBreakfast,
      breakfastGuests: state.breakfastGuests,
      email: emailVal,
      redeemPoints: state.redeemPoints,
    });

    var quoteBox = el('live-quote-box');
    var quoteErr = el('quote-error-box');
    var submitBtn = el('bk-submit-btn');

    if (quoteRes.error) {
      quoteBox.classList.add('hidden');
      quoteErr.classList.remove('hidden');
      quoteErr.textContent = quoteRes.error;
      if (submitBtn) submitBtn.disabled = true;
    } else if (quoteRes.quote) {
      var q = quoteRes.quote;
      quoteErr.classList.add('hidden');
      quoteBox.classList.remove('hidden');
      if (submitBtn) submitBtn.disabled = false;

      var rowsHtml =
        '<div class="quote-row">' +
        '<span>' +
        q.nights +
        ' ' +
        (lang === 'pt' ? 'noites' : 'nights') +
        ' × <strong class="tabular-nums" style="color:var(--ink)">' +
        escapeHtml(Store.formatMzn(q.averageNightlyMzn)) +
        '</strong> ' +
        (lang === 'pt' ? 'por noite' : 'per night') +
        '</span>' +
        '<span class="tabular-nums" style="font-weight:700;color:var(--ink)">' +
        escapeHtml(Store.formatMzn(q.roomSubtotalMzn)) +
        '</span></div>';

      if (q.longStayDiscountMzn > 0) {
        rowsHtml +=
          '<div class="quote-row savings">' +
          '<span>' +
          (lang === 'pt' ? 'Desconto Estadia Longa' : 'Extended Stay Discount') +
          '</span>' +
          '<span class="tabular-nums" style="font-weight:700">-' +
          escapeHtml(Store.formatMzn(q.longStayDiscountMzn)) +
          '</span></div>';
      }
      if (q.loyaltyDiscountMzn > 0) {
        rowsHtml +=
          '<div class="quote-row savings">' +
          '<span>' +
          escapeHtml(q.loyaltyTier) +
          ' (' +
          q.loyaltyDiscountPct +
          '%)</span>' +
          '<span class="tabular-nums" style="font-weight:700">-' +
          escapeHtml(Store.formatMzn(q.loyaltyDiscountMzn)) +
          '</span></div>';
      }
      if (q.pointsRedemptionMzn > 0) {
        rowsHtml +=
          '<div class="quote-row savings">' +
          '<span>' +
          (lang === 'pt' ? 'Resgate de Pontos' : 'Points Redeemed') +
          '</span>' +
          '<span class="tabular-nums" style="font-weight:700">-' +
          escapeHtml(Store.formatMzn(q.pointsRedemptionMzn)) +
          '</span></div>';
      }
      if (q.breakfastTotalMzn > 0) {
        rowsHtml +=
          '<div class="quote-row">' +
          '<span>' +
          (lang === 'pt' ? 'Pequeno-Almoço' : 'Breakfast') +
          ' (' +
          q.breakfastGuests +
          ' × ' +
          q.nights +
          'n)</span>' +
          '<span class="tabular-nums" style="font-weight:700;color:var(--ink)">' +
          escapeHtml(Store.formatMzn(q.breakfastTotalMzn)) +
          '</span></div>';
      }
      rowsHtml +=
        '<div class="quote-total-row">' +
        '<span style="font-size:1rem;font-weight:700;color:var(--ink)">' +
        (lang === 'pt' ? 'Total a Pagar' : 'Total to Pay') +
        '</span>' +
        '<span class="quote-total-val tabular-nums">' +
        escapeHtml(Store.formatMzn(q.totalMzn)) +
        '</span></div>';

      quoteBox.innerHTML = rowsHtml;
    }

    // Loyalty recognition chip inside checkout
    var loyaltyChip = el('checkout-loyalty-chip');
    if (loyaltyChip) {
      if (!state.loyaltyLookup) {
        loyaltyChip.classList.add('hidden');
      } else {
        loyaltyChip.classList.remove('hidden');
        var acc = state.loyaltyLookup.account;
        var chipHtml =
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">' +
          '<span style="display:inline-flex;align-items:center;gap:0.375rem;font-weight:700;color:var(--navy-900);">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path></svg>' +
          (state.loyaltyLookup.found
            ? escapeHtml(acc.tier + ' · ' + acc.points + ' pts')
            : lang === 'pt'
              ? 'Ganhe pontos Revue Circle nesta estadia'
              : 'You will earn Revue Circle points on this stay') +
          '</span>' +
          (acc.discountPct > 0
            ? '<span style="font-weight:700;color:var(--teal);">-' + acc.discountPct + '% applied</span>'
            : '') +
          '</div>';

        if (acc.points >= 100) {
          var maxPts = Math.min(acc.points, 500);
          chipHtml +=
            '<label class="checkbox-row" style="margin-top:0.5rem;">' +
            '<input type="checkbox" id="bk-redeem-chk"' +
            (state.redeemPoints > 0 ? ' checked' : '') +
            ' />' +
            '<span>' +
            (lang === 'pt'
              ? 'Usar ' + maxPts + ' pontos para poupar ' + Store.formatMzn(maxPts * 5)
              : 'Use ' + maxPts + ' points to save ' + Store.formatMzn(maxPts * 5)) +
            '</span></label>';
        }
        loyaltyChip.innerHTML = chipHtml;
        var redeemChk = el('bk-redeem-chk');
        if (redeemChk) {
          redeemChk.addEventListener('change', function () {
            state.redeemPoints = redeemChk.checked ? Math.min(acc.points, 500) : 0;
            renderCheckoutPanel();
          });
        }
      }
    }
  }

  function renderGallery() {
    var grid = el('gallery-grid');
    if (!grid) return;
    var lang = state.lang;

    document.querySelectorAll('[data-gallery-filter]').forEach(function (btn) {
      var cat = btn.getAttribute('data-gallery-filter');
      var active = cat === state.galleryFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    var visible =
      state.galleryFilter === 'all'
        ? Data.GALLERY_ITEMS
        : Data.GALLERY_ITEMS.filter(function (i) {
            return i.category === state.galleryFilter;
          });
    var photoItems = visible.filter(function (i) {
      return Boolean(i.imageUrl);
    });

    grid.innerHTML = visible
      .map(function (item) {
        var title = lang === 'pt' ? item.titlePt : item.title;
        var caption = lang === 'pt' ? item.captionPt : item.caption;
        if (!item.imageUrl) {
          return (
            '<div class="' +
            item.spanClass +
            ' gallery-info-card">' +
            '<div>' +
            '<img src="' + Data.assetUrl('images/logo-blue.png') + '" alt="Revue Lodge &amp; Accommodation" style="height:5rem;width:auto;object-fit:contain;" />' +
            '<h3 style="margin-top:1.5rem;font-size:1.25rem;color:var(--ink);">' +
            escapeHtml(title) +
            '</h3>' +
            '<p style="margin-top:0.5rem;font-size:1rem;line-height:1.6;color:var(--muted);">' +
            escapeHtml(caption) +
            '</p></div>' +
            '<div style="margin-top:1.5rem;border-top:1px solid var(--border);padding-top:1rem;font-size:0.875rem;font-weight:700;color:var(--navy-900);">Bairro Nhiuane · Ferroviário · 24h Security</div>' +
            '</div>'
          );
        }

        var photoIdx = photoItems.findIndex(function (p) {
          return p.id === item.id;
        });

        return (
          '<figure class="' +
          item.spanClass +
          ' gallery-figure">' +
          '<div class="gallery-img-wrap ' +
          item.aspectClass +
          '">' +
          '<img src="' +
          escapeHtml(item.imageUrl) +
          '" alt="' +
          escapeHtml(title) +
          '" class="gallery-img" />' +
          '</div>' +
          '<div class="gallery-overlay"></div>' +
          '<figcaption class="gallery-caption">' +
          '<div>' +
          '<p class="gallery-cap-title">' +
          escapeHtml(title) +
          '</p>' +
          '<p class="gallery-cap-text">' +
          escapeHtml(caption) +
          '</p>' +
          '</div>' +
          '<button type="button" class="expand-btn" data-lightbox-idx="' +
          photoIdx +
          '" aria-label="Inspect ' +
          escapeHtml(title) +
          '">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>' +
          '</button></figcaption></figure>'
        );
      })
      .join('');

    grid.querySelectorAll('[data-lightbox-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lightboxIndex = Number(btn.getAttribute('data-lightbox-idx'));
        renderLightbox(photoItems);
      });
    });

    renderLightbox(photoItems);
  }

  function renderLightbox(photoItems) {
    var modal = el('gallery-lightbox');
    if (!modal) return;
    if (state.lightboxIndex === null || !photoItems[state.lightboxIndex]) {
      modal.classList.add('hidden');
      return;
    }
    var lang = state.lang;
    var current = photoItems[state.lightboxIndex];
    el('lightbox-img').src = current.imageUrl;
    el('lightbox-img').alt = lang === 'pt' ? current.titlePt : current.title;
    el('lightbox-title').textContent = lang === 'pt' ? current.titlePt : current.title;
    el('lightbox-caption').textContent = lang === 'pt' ? current.captionPt : current.caption;
    modal.classList.remove('hidden');
  }

  function renderRatesList() {
    var listEl = el('rates-suite-list');
    if (!listEl) return;
    var lang = state.lang;
    var rules = getRules();
    listEl.innerHTML = Data.INITIAL_SUITES.map(function (suite) {
      var active = suite.id === state.selectedSuiteId;
      var rate = Store.getSuiteBaseRate(suite, rules);
      var name = lang === 'pt' ? suite.namePt : suite.name;
      return (
        '<a href="#booking" class="suite-rate-item' +
        (active ? ' active' : '') +
        '" data-rate-suite="' +
        escapeHtml(suite.id) +
        '">' +
        '<div style="min-width:0;">' +
        '<p style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
        escapeHtml(name) +
        '</p>' +
        '<p class="suite-rate-sub">' +
        suite.sizeSqm +
        ' m² · Max ' +
        suite.maxGuests +
        ' ' +
        (lang === 'pt' ? 'hóspedes' : 'guests') +
        '</p></div>' +
        '<span class="tabular-nums" style="font-weight:700;flex-shrink:0;">' +
        escapeHtml(Store.formatMzn(rate)) +
        '</span></a>'
      );
    }).join('');

    listEl.querySelectorAll('[data-rate-suite]').forEach(function (link) {
      link.addEventListener('click', function () {
        selectSuite(link.getAttribute('data-rate-suite'));
      });
    });
  }

  function renderRatesSection() {
    var lang = state.lang;
    var rules = getRules();
    el('rates-starting-price').textContent = Store.formatMzn(rules.baseSpecialRateMzn);
    el('rates-min-stay-desc').textContent =
      lang === 'pt'
        ? 'Estadia mínima padrão de ' + rules.minNights + ' noites consecutivas. Escolha a sua suite:'
        : 'Standard ' + rules.minNights + '-night minimum stay. Tap a suite to preview & check dates:';
    el('rates-low-pct').textContent = '-' + rules.lowOccupancyDiscountPct + '%';
    el('rates-weekend-pct').textContent = '+' + rules.weekendPremiumPct + '%';
    el('rates-longstay-pct').textContent = '-' + rules.longStayDiscountPct + '%';
    el('rates-longstay-label').textContent =
      lang === 'pt'
        ? 'Estadia longa (' + rules.longStayMinNights + '+ noites)'
        : 'Extended stays (' + rules.longStayMinNights + '+ nights)';
    el('rates-breakfast-price').textContent = rules.breakfastPerPersonMzn + ' MZN';

    var bfList = el('rates-breakfast-menu');
    if (bfList) {
      bfList.innerHTML = Data.BREAKFAST_MENU[lang]
        .map(function (item) {
          return (
            '<li style="display:flex;align-items:flex-start;gap:0.625rem;">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#143B62" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:0.2rem;"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
            '<span>' +
            escapeHtml(item) +
            '</span></li>'
          );
        })
        .join('');
    }

    var rulesList = el('rates-house-rules');
    if (rulesList) {
      rulesList.innerHTML = Data.HOUSE_RULES[lang]
        .map(function (rule, i, arr) {
          var border = i < arr.length - 1 ? 'border-bottom:1px solid var(--container);padding-bottom:0.75rem;' : '';
          return '<li style="' + border + '">' + escapeHtml(rule) + '</li>';
        })
        .join('');
    }

    renderRatesList();
  }

  function renderTestimonials() {
    var grid = el('testimonials-grid');
    if (!grid) return;
    var lang = state.lang;
    grid.innerHTML = Data.INITIAL_TESTIMONIALS.map(function (item) {
      return (
        '<article class="testimonial-card">' +
        '<div>' +
        '<p style="font-size:0.875rem;font-weight:700;color:var(--muted);">' +
        escapeHtml(item.stayInfo + ' · ' + item.origin) +
        '</p>' +
        '<blockquote style="margin:1rem 0 0;font-size:1rem;line-height:1.6;color:var(--ink);">“' +
        escapeHtml(lang === 'pt' ? item.quotePt : item.quote) +
        '”</blockquote></div>' +
        '<div style="margin-top:1.5rem;border-top:1px solid var(--border);padding-top:1rem;">' +
        '<p style="font-size:1rem;font-weight:700;color:var(--ink);">' +
        escapeHtml(item.guestName) +
        '</p>' +
        '<p style="font-size:0.875rem;color:var(--muted);">' +
        escapeHtml(item.role) +
        '</p>' +
        '<p class="tabular-nums" style="margin-top:0.5rem;font-size:0.875rem;font-weight:700;color:var(--navy-900);">' +
        escapeHtml(item.outcomeMetric) +
        '</p></div></article>'
      );
    }).join('');
  }

  function renderLandmarks() {
    var col = el('landmarks-list');
    if (!col) return;
    var lang = state.lang;
    col.innerHTML = Data.LANDMARKS.map(function (lm) {
      var active = lm.id === state.selectedLandmarkId;
      return (
        '<button type="button" class="landmark-btn' +
        (active ? ' active' : '') +
        '" data-landmark-id="' +
        escapeHtml(lm.id) +
        '">' +
        '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;">' +
        '<span style="font-size:1rem;font-weight:700;color:var(--ink);">' +
        escapeHtml(lang === 'pt' ? lm.namePt : lm.name) +
        '</span>' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="' +
        (active ? '#143B62' : '#444746') +
        '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>' +
        '</div>' +
        '<p class="tabular-nums" style="margin-top:0.25rem;font-size:0.875rem;font-weight:700;color:var(--navy-900);">' +
        escapeHtml(lm.distance) +
        '</p>' +
        '<p style="margin-top:0.25rem;font-size:0.875rem;color:var(--muted);">' +
        escapeHtml(lang === 'pt' ? lm.detailPt : lm.detail) +
        '</p></button>'
      );
    }).join('');

    col.querySelectorAll('[data-landmark-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-landmark-id');
        state.selectedLandmarkId = id;
        var found = Data.LANDMARKS.find(function (l) {
          return l.id === id;
        });
        if (found) MapMod.focusLandmark(found);
        renderLandmarks();
      });
    });
  }

  function renderLoyaltyStatus() {
    var box = el('portal-loyalty-card');
    if (!box) return;
    var lang = state.lang;
    var res = Store.lookupLoyalty(state.loyaltyEmail);
    if (!res) {
      box.innerHTML = '';
      return;
    }
    var acc = res.account;
    box.innerHTML =
      '<div style="border-radius:1.5rem;background:var(--container);padding:1.5rem;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--border);padding-bottom:1rem;">' +
      '<div><p style="font-size:0.875rem;color:var(--muted);">' +
      escapeHtml(acc.email) +
      '</p><h4 style="margin-top:0.25rem;font-size:1.5rem;color:var(--navy-900);">' +
      escapeHtml(acc.tier) +
      '</h4></div>' +
      '<div style="text-align:right;"><span class="tabular-nums" style="font-size:1.5rem;font-weight:700;color:var(--ink);">' +
      acc.points +
      ' pts</span><p style="font-size:0.875rem;color:var(--muted);">' +
      acc.discountPct +
      '% ' +
      (lang === 'pt' ? 'desconto ativo' : 'active suite discount') +
      '</p></div></div>' +
      '<div class="loyalty-tiers-grid" style="border-top:0;padding-top:0;margin-top:1.25rem;">' +
      '<div style="border-radius:1rem;background:#fff;padding:1rem;"><p style="font-size:0.875rem;color:var(--muted);">' +
      (lang === 'pt' ? 'Estadias Concluídas' : 'Recorded Stays') +
      '</p><p class="tabular-nums" style="margin-top:0.25rem;font-size:1.25rem;font-weight:700;">' +
      acc.totalStays +
      '</p></div>' +
      '<div style="border-radius:1rem;background:var(--tint);padding:1rem;"><p style="font-size:0.875rem;color:var(--navy-900);">' +
      (lang === 'pt' ? 'Valor de Resgate' : 'Redeemable Credit') +
      '</p><p class="tabular-nums" style="margin-top:0.25rem;font-size:1.25rem;font-weight:700;color:var(--navy-900);">' +
      escapeHtml(Store.formatMzn(acc.points * 5)) +
      '</p></div>' +
      '<div style="border-radius:1rem;background:#fff;padding:1rem;"><p style="font-size:0.875rem;color:var(--muted);">' +
      (lang === 'pt' ? 'Próximo Nível' : 'Next Tier') +
      '</p><p class="tabular-nums" style="margin-top:0.25rem;font-size:1rem;font-weight:700;">' +
      (acc.nextTier ? escapeHtml(acc.nextTier + ' (' + acc.pointsToNextTier + ' pts)') : 'Top Tier Reached') +
      '</p></div></div></div>';
  }

  function renderPortalTabs() {
    document.querySelectorAll('[data-portal-tab]').forEach(function (btn) {
      var tab = btn.getAttribute('data-portal-tab');
      var active = tab === state.portalTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    var loyaltyPane = el('portal-tab-loyalty');
    var privacyPane = el('portal-tab-privacy');
    if (loyaltyPane) loyaltyPane.classList.toggle('hidden', state.portalTab !== 'loyalty');
    if (privacyPane) privacyPane.classList.toggle('hidden', state.portalTab !== 'privacy');
  }

  function renderPrivacyPanel() {
    var lang = state.lang;
    var statusBanner = el('privacy-status-banner');
    if (statusBanner) {
      if (state.privacyStatusMsg) {
        statusBanner.textContent = state.privacyStatusMsg;
        statusBanner.classList.remove('hidden');
      } else {
        statusBanner.classList.add('hidden');
      }
    }

    var verifyWrap = el('privacy-verify-wrap');
    var dashWrap = el('privacy-dashboard-wrap');
    var step1Form = el('privacy-request-form');
    var step2Form = el('privacy-code-form');
    if (!verifyWrap || !dashWrap) return;

    if (state.privacyStep !== 'dashboard') {
      verifyWrap.classList.remove('hidden');
      dashWrap.classList.add('hidden');
      step1Form.classList.toggle('hidden', state.privacyStep !== 'verify');
      step2Form.classList.toggle('hidden', state.privacyStep !== 'code');

      var err1 = el('privacy-req-error');
      var err2 = el('privacy-code-error');
      if (err1) {
        err1.textContent = state.privacyErrorMsg || '';
        err1.classList.toggle('hidden', !state.privacyErrorMsg);
      }
      if (err2) {
        err2.textContent = state.privacyErrorMsg || '';
        err2.classList.toggle('hidden', !state.privacyErrorMsg);
      }

      if (state.privacyStep === 'code') {
        el('privacy-sent-email').textContent = state.privacyEmail;
        var hintBox = el('privacy-code-hint');
        if (hintBox) {
          if (state.privacyPreviewCode) {
            hintBox.innerHTML = 'Verification code: <strong>' + escapeHtml(state.privacyPreviewCode) + '</strong>';
            hintBox.classList.remove('hidden');
          } else {
            hintBox.classList.add('hidden');
          }
        }
      }
      return;
    }

    verifyWrap.classList.add('hidden');
    dashWrap.classList.remove('hidden');

    var profile = Store.getPrivacyProfile(state.privacyVerifiedEmail);
    el('privacy-dash-email').textContent = profile.email;
    el('pref-email-chk').checked = profile.consent.emailNotifications;
    el('pref-loyalty-chk').checked = profile.consent.loyaltyTracking;
    el('pref-analytics-chk').checked = profile.consent.analytics;

    var curName =
      (profile.loyalty && profile.loyalty.guestName) ||
      (profile.bookings[0] && profile.bookings[0].guestName) ||
      '';
    var curPhone =
      (profile.loyalty && profile.loyalty.phone) ||
      (profile.bookings[0] && profile.bookings[0].guestPhone) ||
      '';
    el('rectify-name').value = curName;
    el('rectify-phone').value = curPhone;
  }

  function bindEvents() {
    // Language switchers
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lang = btn.getAttribute('data-lang-btn');
        renderTranslations();
      });
    });

    // Mobile nav toggle
    var menuBtn = el('mobile-menu-btn');
    var drawer = el('mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', function () {
        var open = drawer.classList.toggle('hidden');
        menuBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
      });
      drawer.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          drawer.classList.add('hidden');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Hero select dropdown
    var heroJump = el('hero-suite-jump');
    if (heroJump) {
      heroJump.addEventListener('change', function () {
        selectSuite(heroJump.value);
      });
    }

    // Calendar month arrows & quick stay presets
    el('cal-prev-month').addEventListener('click', function () {
      var parts = state.calendarMonth.split('-').map(Number);
      var next = new Date(Date.UTC(parts[0], parts[1] - 2, 1));
      state.calendarMonth =
        next.getUTCFullYear() + '-' + String(next.getUTCMonth() + 1).padStart(2, '0');
      renderCalendar();
    });
    el('cal-next-month').addEventListener('click', function () {
      var parts = state.calendarMonth.split('-').map(Number);
      var next = new Date(Date.UTC(parts[0], parts[1], 1));
      state.calendarMonth =
        next.getUTCFullYear() + '-' + String(next.getUTCMonth() + 1).padStart(2, '0');
      renderCalendar();
    });

    document.querySelectorAll('[data-preset-nights]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = Number(btn.getAttribute('data-preset-nights'));
        state.calendarMessage = null;
        var start = state.checkIn >= todayStr ? state.checkIn : Store.addDays(todayStr, 1);
        state.checkIn = start;
        state.checkOut = Store.addDays(start, n);
        state.selectingEnd = false;
        renderCalendar();
        renderCheckoutPanel();
      });
    });

    // Checkout form inputs
    el('bk-checkin').addEventListener('change', function (e) {
      var nextIn = e.target.value;
      var rules = getRules();
      state.checkIn = nextIn;
      if (state.checkOut <= Store.addDays(nextIn, rules.minNights - 1)) {
        state.checkOut = Store.addDays(nextIn, rules.minNights);
      }
      renderCalendar();
      renderCheckoutPanel();
    });

    el('bk-checkout').addEventListener('change', function (e) {
      state.checkOut = e.target.value;
      renderCalendar();
      renderCheckoutPanel();
    });

    el('bk-guests').addEventListener('change', function (e) {
      var val = Number(e.target.value);
      state.guests = val;
      state.breakfastGuests = val;
      renderCheckoutPanel();
    });

    el('bk-breakfast').addEventListener('change', function (e) {
      var val = Number(e.target.value);
      if (val === 0) {
        state.includeBreakfast = false;
      } else {
        state.includeBreakfast = true;
        state.breakfastGuests = val;
      }
      renderCheckoutPanel();
    });

    el('bk-email').addEventListener('blur', function (e) {
      var emailVal = e.target.value.trim();
      if (emailVal.indexOf('@') !== -1) {
        state.loyaltyLookup = Store.lookupLoyalty(emailVal);
        renderCheckoutPanel();
      }
    });

    el('bk-more-options-btn').addEventListener('click', function () {
      var box = el('bk-more-options-box');
      var hidden = box.classList.toggle('hidden');
      var lang = state.lang;
      el('bk-more-options-btn').textContent = hidden
        ? lang === 'pt'
          ? 'Adicionar pedido especial ou preferências (opcional)'
          : 'Add arrival note or email/loyalty preferences (optional)'
        : lang === 'pt'
          ? 'Ocultar pedidos especiais e preferências'
          : 'Hide special requests & preferences';
    });

    el('booking-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = el('bk-submit-error');
      errEl.classList.add('hidden');
      var res = Store.createBooking({
        suiteId: getActiveSuite().id,
        guestName: el('bk-name').value,
        guestEmail: el('bk-email').value,
        guestPhone: el('bk-phone').value,
        checkIn: state.checkIn,
        checkOut: state.checkOut,
        guests: state.guests,
        includeBreakfast: state.includeBreakfast,
        breakfastGuests: state.breakfastGuests,
        specialRequests: el('bk-requests').value,
        redeemPoints: state.redeemPoints,
        essentialConsent: el('bk-consent-essential').checked,
        emailNotifications: el('bk-consent-emails').checked,
        loyaltyTracking: el('bk-consent-loyalty').checked,
      });

      if (res.error) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }

      state.confirmedBooking = res.booking;
      state.confirmedEmail = res.emailRecord;
      state.confirmedLoyalty = res.loyalty;
      state.loyaltyEmail = res.booking.guestEmail;
      state.privacyEmail = res.booking.guestEmail;
      state.privacyRef = res.booking.bookingRef;
      state.privacyVerifiedEmail = res.booking.guestEmail;
      state.privacyStep = 'dashboard';

      renderCalendar();
      renderCheckoutPanel();
      renderLoyaltyStatus();
      renderPrivacyPanel();
    });

    el('conf-copy-btn').addEventListener('click', function () {
      if (!state.confirmedBooking) return;
      var bk = state.confirmedBooking;
      var text =
        'Ref: ' +
        bk.bookingRef +
        ' | ' +
        bk.suiteName +
        ' | ' +
        bk.checkIn +
        ' to ' +
        bk.checkOut +
        ' | Total: ' +
        Store.formatMzn(bk.totalMzn);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showSnackbar(
            state.lang === 'pt' ? 'Resumo da reserva copiado!' : 'Reservation summary copied!'
          );
        });
      }
    });

    el('conf-view-email-btn').addEventListener('click', function () {
      if (!state.confirmedEmail) return;
      el('email-modal-subject').textContent = state.confirmedEmail.subject;
      el('email-modal-frame').srcdoc = state.confirmedEmail.htmlBody;
      el('email-preview-modal').classList.remove('hidden');
    });

    el('email-modal-close').addEventListener('click', function () {
      el('email-preview-modal').classList.add('hidden');
    });

    el('conf-pdf-btn').addEventListener('click', function () {
      if (state.confirmedBooking) {
        Pdf.downloadBookingReceiptPdf(state.confirmedBooking);
      }
    });

    el('conf-another-btn').addEventListener('click', function () {
      state.confirmedBooking = null;
      state.confirmedEmail = null;
      state.confirmedLoyalty = null;
      renderCheckoutPanel();
    });

    // Gallery filter tabs & lightbox controls
    document.querySelectorAll('[data-gallery-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.galleryFilter = btn.getAttribute('data-gallery-filter');
        state.lightboxIndex = null;
        renderGallery();
      });
    });

    function getPhotoItems() {
      var visible =
        state.galleryFilter === 'all'
          ? Data.GALLERY_ITEMS
          : Data.GALLERY_ITEMS.filter(function (i) {
              return i.category === state.galleryFilter;
            });
      return visible.filter(function (i) {
        return Boolean(i.imageUrl);
      });
    }

    el('lightbox-close').addEventListener('click', function () {
      state.lightboxIndex = null;
      renderGallery();
    });
    el('lightbox-prev').addEventListener('click', function () {
      var photos = getPhotoItems();
      if (!photos.length || state.lightboxIndex === null) return;
      state.lightboxIndex = (state.lightboxIndex - 1 + photos.length) % photos.length;
      renderLightbox(photos);
    });
    el('lightbox-next').addEventListener('click', function () {
      var photos = getPhotoItems();
      if (!photos.length || state.lightboxIndex === null) return;
      state.lightboxIndex = (state.lightboxIndex + 1) % photos.length;
      renderLightbox(photos);
    });
    document.addEventListener('keydown', function (e) {
      if (state.lightboxIndex === null) return;
      var photos = getPhotoItems();
      if (e.key === 'Escape') {
        state.lightboxIndex = null;
        renderLightbox(photos);
      } else if (e.key === 'ArrowRight') {
        state.lightboxIndex = (state.lightboxIndex + 1) % photos.length;
        renderLightbox(photos);
      } else if (e.key === 'ArrowLeft') {
        state.lightboxIndex = (state.lightboxIndex - 1 + photos.length) % photos.length;
        renderLightbox(photos);
      }
    });

    // Contact form
    el('contact-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = el('cnt-error');
      errEl.classList.add('hidden');
      var res = Store.submitContact({
        name: el('cnt-name').value,
        email: el('cnt-email').value,
        phone: el('cnt-phone').value,
        subject: el('cnt-subject').value,
        message: el('cnt-msg').value,
      });
      if (res.error) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }
      el('cnt-submitted-ref').textContent = 'Ref: ' + res.inquiryId;
      el('cnt-whatsapp-followup').href = res.whatsappFollowUpUrl;
      el('contact-form').classList.add('hidden');
      el('contact-submitted').classList.remove('hidden');
      el('cnt-name').value = '';
      el('cnt-email').value = '';
      el('cnt-phone').value = '';
      el('cnt-msg').value = '';
    });

    el('cnt-send-another').addEventListener('click', function () {
      el('contact-submitted').classList.add('hidden');
      el('contact-form').classList.remove('hidden');
    });

    // Portal tabs
    document.querySelectorAll('[data-portal-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.portalTab = btn.getAttribute('data-portal-tab');
        renderPortalTabs();
      });
    });

    el('loyalty-lookup-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.loyaltyEmail = el('portal-loyalty-email').value.trim();
      renderLoyaltyStatus();
    });

    // Privacy portal flows
    el('privacy-request-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.privacyErrorMsg = null;
      state.privacyEmail = el('gdpr-email').value.trim();
      state.privacyRef = el('gdpr-ref').value.trim();
      var res = Store.requestPrivacyAccess(state.privacyEmail, state.privacyRef);
      if (res.error) {
        state.privacyErrorMsg = res.error;
        renderPrivacyPanel();
        return;
      }
      if (res.verified) {
        state.privacyVerifiedEmail = res.email;
        state.privacyStep = 'dashboard';
        renderPrivacyPanel();
        return;
      }
      if (res.codeSent) {
        state.privacyPreviewCode = res.previewCode;
        state.privacyStep = 'code';
        renderPrivacyPanel();
      }
    });

    el('privacy-code-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.privacyErrorMsg = null;
      var code = el('gdpr-code').value.trim();
      var res = Store.verifyPrivacyCode(state.privacyEmail, code);
      if (res.error) {
        state.privacyErrorMsg = res.error;
        renderPrivacyPanel();
        return;
      }
      state.privacyVerifiedEmail = res.email;
      state.privacyStep = 'dashboard';
      renderPrivacyPanel();
    });

    el('privacy-back-btn').addEventListener('click', function () {
      state.privacyStep = 'verify';
      state.privacyErrorMsg = null;
      renderPrivacyPanel();
    });

    el('privacy-lock-btn').addEventListener('click', function () {
      state.privacyVerifiedEmail = null;
      state.privacyStep = 'verify';
      renderPrivacyPanel();
    });

    el('pref-email-chk').addEventListener('change', function (e) {
      if (!state.privacyVerifiedEmail) return;
      Store.updatePrivacyConsent(state.privacyVerifiedEmail, {
        emailNotifications: e.target.checked,
      });
      state.privacyStatusMsg = 'Preferences saved.';
      renderPrivacyPanel();
    });

    el('pref-loyalty-chk').addEventListener('change', function (e) {
      if (!state.privacyVerifiedEmail) return;
      Store.updatePrivacyConsent(state.privacyVerifiedEmail, {
        loyaltyTracking: e.target.checked,
      });
      state.privacyStatusMsg = 'Preferences saved.';
      renderPrivacyPanel();
    });

    el('pref-analytics-chk').addEventListener('change', function (e) {
      if (!state.privacyVerifiedEmail) return;
      Store.updatePrivacyConsent(state.privacyVerifiedEmail, {
        analytics: e.target.checked,
      });
      state.privacyStatusMsg = 'Preferences saved.';
      renderPrivacyPanel();
    });

    el('rectify-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!state.privacyVerifiedEmail) return;
      Store.rectifyGuestDetails(
        state.privacyVerifiedEmail,
        el('rectify-name').value,
        el('rectify-phone').value
      );
      state.privacyStatusMsg =
        state.lang === 'pt'
          ? 'Os seus dados de contacto foram atualizados.'
          : 'Your contact details have been updated.';
      renderPrivacyPanel();
    });

    el('privacy-export-pdf-btn').addEventListener('click', function () {
      if (!state.privacyVerifiedEmail) return;
      var profile = Store.getPrivacyProfile(state.privacyVerifiedEmail);
      Pdf.downloadPrivacyRecordsPdf(profile);
      state.privacyStatusMsg =
        state.lang === 'pt'
          ? 'O seu PDF com o resumo dos registos foi descarregado.'
          : 'Your personal records PDF has been downloaded.';
      renderPrivacyPanel();
    });

    el('privacy-erase-btn').addEventListener('click', function () {
      if (!state.privacyVerifiedEmail) return;
      Store.eraseGuestData(state.privacyVerifiedEmail);
      state.privacyVerifiedEmail = null;
      state.privacyStep = 'verify';
      state.privacyStatusMsg =
        state.lang === 'pt'
          ? 'Os seus dados pessoais, pontos de fidelidade e histórico de e-mails foram apagados definitivamente.'
          : 'Your personal details, loyalty account, and email history have been permanently deleted.';
      renderPrivacyPanel();
      renderLoyaltyStatus();
    });

    // Privacy banner dismiss
    var dismissBannerBtn = el('privacy-banner-dismiss');
    if (dismissBannerBtn) {
      dismissBannerBtn.addEventListener('click', function () {
        el('privacy-banner').classList.add('hidden');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    el('portal-loyalty-email').value = state.loyaltyEmail;
    bindEvents();
    renderPortalTabs();
    renderTranslations();
    MapMod.init('lodge-map', 'map-offline-notice');
  });
})(window);
