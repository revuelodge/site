/* Revue Lodge & Accommodation — Client Store, Pricing & Loyalty Engine */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'revue_lodge_site_v1';
  var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function parseIsoDate(dateStr) {
    var parts = String(dateStr).split('-').map(Number);
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }

  function formatIsoDate(date) {
    var y = date.getUTCFullYear();
    var m = String(date.getUTCMonth() + 1).padStart(2, '0');
    var d = String(date.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function addDays(dateStr, days) {
    var d = parseIsoDate(dateStr);
    d.setUTCDate(d.getUTCDate() + days);
    return formatIsoDate(d);
  }

  function enumerateNights(checkIn, checkOut) {
    var nights = [];
    if (!checkIn || !checkOut) return nights;
    var current = checkIn;
    var guard = 0;
    while (current < checkOut && guard < 60) {
      nights.push(current);
      current = addDays(current, 1);
      guard += 1;
    }
    return nights;
  }

  function formatMzn(amount) {
    return Math.round(amount).toLocaleString('de-DE') + ' MT';
  }

  function getTierFromPointsAndStays(points, stays) {
    if (points >= 1500 || stays >= 5) {
      return {
        tier: 'Resident Patron',
        discountPct: 10,
        nextTier: null,
        pointsToNextTier: 0,
      };
    }
    if (points >= 500 || stays >= 2) {
      return {
        tier: 'Coastal Member',
        discountPct: 5,
        nextTier: 'Resident Patron',
        pointsToNextTier: Math.max(0, 1500 - points),
      };
    }
    return {
      tier: 'Explorer',
      discountPct: 0,
      nextTier: 'Coastal Member',
      pointsToNextTier: Math.max(0, 500 - points),
    };
  }

  function getSeasonalAdjustment(dateStr, rules) {
    var d = parseIsoDate(dateStr);
    var month = d.getUTCMonth() + 1;
    var day = d.getUTCDate();

    if ((month === 12 && day >= 15) || (month === 1 && day <= 10)) {
      return { pct: rules.festiveSeasonPct, label: 'Festive Coastal Peak' };
    }
    if (month === 4) {
      return { pct: rules.easterSeasonPct, label: 'Coastal Holiday Season' };
    }
    if (month === 7 || month === 8) {
      return { pct: rules.winterDrySeasonPct, label: 'Dry Season Peak' };
    }
    return { pct: 0, label: 'Standard Coastal Season' };
  }

  function isDateOccupiedForSuite(dateStr, suiteId, bookings) {
    return bookings.some(function (b) {
      return (
        b.status !== 'cancelled' &&
        b.suiteId === suiteId &&
        b.checkIn <= dateStr &&
        dateStr < b.checkOut
      );
    });
  }

  function calculateDailyQuote(params) {
    var date = params.date;
    var suite = params.suite;
    var suites = params.suites;
    var bookings = params.bookings;
    var rules = params.rules;

    var occupiedCount = suites.filter(function (s) {
      return isDateOccupiedForSuite(date, s.id, bookings);
    }).length;
    var totalSuites = Math.max(1, suites.length);
    var occupancyPct = Math.round((occupiedCount / totalSuites) * 100);
    var availableSuites = Math.max(0, totalSuites - occupiedCount);
    var isAvailableForSuite = !isDateOccupiedForSuite(date, suite.id, bookings);

    var dt = parseIsoDate(date);
    var dow = dt.getUTCDay();
    var isWeekend = dow === 5 || dow === 6;

    var seasonal = getSeasonalAdjustment(date, rules);

    var occupancyDeltaPct = 0;
    var demandLabel = 'Standard';

    if (occupancyPct <= 25) {
      occupancyDeltaPct = -rules.lowOccupancyDiscountPct;
      demandLabel = 'Saver';
    } else if (occupancyPct >= 75) {
      occupancyDeltaPct = rules.peakOccupancySurgePct;
      demandLabel = 'Peak';
    } else if (occupancyPct >= 50) {
      occupancyDeltaPct = rules.highOccupancySurgePct;
      demandLabel = 'High Demand';
    }

    var suiteMultiplier = suite.baseRateMzn / 10250;
    var effectiveBase = Math.round(rules.baseSpecialRateMzn * suiteMultiplier);

    var combinedFactor =
      (1 + seasonal.pct / 100) *
      (1 + (isWeekend ? rules.weekendPremiumPct : 0) / 100) *
      (1 + occupancyDeltaPct / 100);

    var rawRate = effectiveBase * combinedFactor;
    var finalRateMzn = Math.round(rawRate / 50) * 50;

    return {
      date: date,
      baseRateMzn: effectiveBase,
      finalRateMzn: finalRateMzn,
      occupancyPct: occupancyPct,
      availableSuites: availableSuites,
      totalSuites: totalSuites,
      seasonLabel: seasonal.label,
      demandLabel: demandLabel,
      isWeekend: isWeekend,
      isAvailableForSuite: isAvailableForSuite,
    };
  }

  function calculateBookingQuote(params) {
    var suite = params.suite;
    var suites = params.suites;
    var bookings = params.bookings;
    var rules = params.rules;
    var checkIn = params.checkIn;
    var checkOut = params.checkOut;
    var guests = params.guests;
    var includeBreakfast = params.includeBreakfast;
    var breakfastGuests = params.breakfastGuests;
    var loyaltyPoints = params.loyaltyPoints;
    var loyaltyStays = params.loyaltyStays;
    var redeemPoints = params.redeemPoints;

    var dates = enumerateNights(checkIn, checkOut);
    var nights = dates.length;
    var nightlyBreakdown = dates.map(function (date) {
      return calculateDailyQuote({
        date: date,
        suite: suite,
        suites: suites,
        bookings: bookings,
        rules: rules,
      });
    });

    var roomSubtotalMzn = nightlyBreakdown.reduce(function (sum, d) {
      return sum + d.finalRateMzn;
    }, 0);

    var longStayDiscountMzn =
      nights >= rules.longStayMinNights
        ? Math.round((roomSubtotalMzn * rules.longStayDiscountPct) / 100)
        : 0;

    var tierInfo = getTierFromPointsAndStays(loyaltyPoints, loyaltyStays);
    var afterLongStay = Math.max(0, roomSubtotalMzn - longStayDiscountMzn);
    var loyaltyDiscountMzn = Math.round((afterLongStay * tierInfo.discountPct) / 100);

    var maxRedeemable = Math.min(
      Math.max(0, loyaltyPoints),
      Math.floor((afterLongStay - loyaltyDiscountMzn) / 5)
    );
    var actualRedeem = Math.max(0, Math.min(redeemPoints, maxRedeemable));
    var pointsRedemptionMzn = actualRedeem * 5;

    var effectiveBreakfastGuests = includeBreakfast
      ? Math.max(1, Math.min(guests, breakfastGuests || guests))
      : 0;
    var breakfastTotalMzn = includeBreakfast
      ? effectiveBreakfastGuests * nights * rules.breakfastPerPersonMzn
      : 0;

    var totalMzn = Math.max(
      0,
      afterLongStay - loyaltyDiscountMzn - pointsRedemptionMzn + breakfastTotalMzn
    );

    var pointsToEarn = Math.floor(totalMzn / 1000) * 10;
    var averageNightlyMzn =
      nights > 0 ? Math.round(roomSubtotalMzn / nights) : suite.baseRateMzn;

    return {
      suiteId: suite.id,
      suiteName: suite.name,
      checkIn: checkIn,
      checkOut: checkOut,
      nights: nights,
      guests: guests,
      includeBreakfast: includeBreakfast,
      breakfastGuests: effectiveBreakfastGuests,
      nightlyBreakdown: nightlyBreakdown,
      roomSubtotalMzn: roomSubtotalMzn,
      longStayDiscountMzn: longStayDiscountMzn,
      loyaltyTier: tierInfo.tier,
      loyaltyDiscountPct: tierInfo.discountPct,
      loyaltyDiscountMzn: loyaltyDiscountMzn,
      pointsRedeemed: actualRedeem,
      pointsRedemptionMzn: pointsRedemptionMzn,
      breakfastTotalMzn: breakfastTotalMzn,
      totalMzn: totalMzn,
      pointsToEarn: pointsToEarn,
      averageNightlyMzn: averageNightlyMzn,
    };
  }

  function createSeedBookings() {
    var todayStr = formatIsoDate(new Date());
    var nowIso = new Date().toISOString();
    var waBase = 'https://wa.me/' + global.RevueData.WHATSAPP_NUMBER;
    return [
      {
        id: 'seed_bk_1',
        bookingRef: 'RV-2026-1041',
        suiteId: 'poolside-veranda',
        suiteName: 'Poolside Veranda Suite',
        guestName: 'Reserved Guest (Seed Occupancy)',
        guestEmail: 'seed-occupancy-1@internal.revuelodge.local',
        guestPhone: '+258820000001',
        checkIn: addDays(todayStr, 2),
        checkOut: addDays(todayStr, 5),
        nights: 3,
        guests: 2,
        includeBreakfast: true,
        breakfastGuests: 2,
        specialRequests: '',
        roomSubtotalMzn: 30750,
        discountsMzn: 0,
        breakfastTotalMzn: 2400,
        totalMzn: 33150,
        pointsEarned: 330,
        pointsRedeemed: 0,
        status: 'confirmed',
        whatsappUrl: waBase,
        createdAt: nowIso,
      },
      {
        id: 'seed_bk_2',
        bookingRef: 'RV-2026-1042',
        suiteId: 'coastal-double',
        suiteName: 'Minimalist Coastal Suite',
        guestName: 'Reserved Guest (Seed Occupancy)',
        guestEmail: 'seed-occupancy-2@internal.revuelodge.local',
        guestPhone: '+258820000002',
        checkIn: addDays(todayStr, 4),
        checkOut: addDays(todayStr, 7),
        nights: 3,
        guests: 2,
        includeBreakfast: false,
        breakfastGuests: 0,
        specialRequests: '',
        roomSubtotalMzn: 32550,
        discountsMzn: 0,
        breakfastTotalMzn: 0,
        totalMzn: 32550,
        pointsEarned: 320,
        pointsRedeemed: 0,
        status: 'confirmed',
        whatsappUrl: waBase,
        createdAt: nowIso,
      },
      {
        id: 'seed_bk_3',
        bookingRef: 'RV-2026-1043',
        suiteId: 'pergola-terrace',
        suiteName: 'Pergola Terrace Suite',
        guestName: 'Reserved Guest (Seed Occupancy)',
        guestEmail: 'seed-occupancy-3@internal.revuelodge.local',
        guestPhone: '+258820000003',
        checkIn: addDays(todayStr, 4),
        checkOut: addDays(todayStr, 7),
        nights: 3,
        guests: 2,
        includeBreakfast: true,
        breakfastGuests: 2,
        specialRequests: '',
        roomSubtotalMzn: 36900,
        discountsMzn: 0,
        breakfastTotalMzn: 2400,
        totalMzn: 39300,
        pointsEarned: 390,
        pointsRedeemed: 0,
        status: 'confirmed',
        whatsappUrl: waBase,
        createdAt: nowIso,
      },
      {
        id: 'seed_bk_4',
        bookingRef: 'RV-2026-1044',
        suiteId: 'nhiuane-family',
        suiteName: 'Nhiuane Palm Wing',
        guestName: 'Reserved Guest (Seed Occupancy)',
        guestEmail: 'seed-occupancy-4@internal.revuelodge.local',
        guestPhone: '+258820000004',
        checkIn: addDays(todayStr, 10),
        checkOut: addDays(todayStr, 13),
        nights: 3,
        guests: 3,
        includeBreakfast: true,
        breakfastGuests: 3,
        specialRequests: '',
        roomSubtotalMzn: 37200,
        discountsMzn: 0,
        breakfastTotalMzn: 3600,
        totalMzn: 40800,
        pointsEarned: 400,
        pointsRedeemed: 0,
        status: 'confirmed',
        whatsappUrl: waBase,
        createdAt: nowIso,
      },
      {
        id: 'seed_bk_5',
        bookingRef: 'RV-2026-1045',
        suiteId: 'poolside-veranda',
        suiteName: 'Poolside Veranda Suite',
        guestName: 'Reserved Guest (Seed Occupancy)',
        guestEmail: 'seed-occupancy-5@internal.revuelodge.local',
        guestPhone: '+258820000005',
        checkIn: addDays(todayStr, 11),
        checkOut: addDays(todayStr, 14),
        nights: 3,
        guests: 2,
        includeBreakfast: false,
        breakfastGuests: 0,
        specialRequests: '',
        roomSubtotalMzn: 31800,
        discountsMzn: 0,
        breakfastTotalMzn: 0,
        totalMzn: 31800,
        pointsEarned: 310,
        pointsRedeemed: 0,
        status: 'confirmed',
        whatsappUrl: waBase,
        createdAt: nowIso,
      },
    ];
  }

  function createInitialDb() {
    var tier = getTierFromPointsAndStays(680, 2);
    var nowIso = new Date().toISOString();
    return {
      pricingRules: clone(global.RevueData.DEFAULT_PRICING_RULES),
      bookings: createSeedBookings(),
      loyaltyAccounts: [
        {
          email: 'guest@revuelodge.co.mz',
          guestName: 'Returning Member Demo',
          phone: '+258 84 555 0190',
          points: 680,
          lifetimePoints: 680,
          totalStays: 2,
          totalSpentMzn: 68400,
          tier: tier.tier,
          nextTier: tier.nextTier,
          pointsToNextTier: tier.pointsToNextTier,
          discountPct: tier.discountPct,
          consent: {
            essential: true,
            emailNotifications: true,
            loyaltyTracking: true,
            analytics: false,
            updatedAt: nowIso,
          },
          joinedAt: nowIso,
          updatedAt: nowIso,
        },
      ],
      emails: [],
      contacts: [],
      adminPasscodeHash: null,
      privacyCodes: [],
    };
  }

  function loadDb() {
    var initial = createInitialDb();
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        saveDb(initial);
        return initial;
      }
      var parsed = JSON.parse(raw);
      return {
        pricingRules: Object.assign({}, initial.pricingRules, parsed.pricingRules || {}),
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : initial.bookings,
        loyaltyAccounts: Array.isArray(parsed.loyaltyAccounts)
          ? parsed.loyaltyAccounts
          : initial.loyaltyAccounts,
        emails: Array.isArray(parsed.emails) ? parsed.emails : [],
        contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
        adminPasscodeHash: parsed.adminPasscodeHash || null,
        privacyCodes: Array.isArray(parsed.privacyCodes) ? parsed.privacyCodes : [],
      };
    } catch (_err) {
      return initial;
    }
  }

  function saveDb(db) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (_err) {
      // Storage disabled
    }
  }

  function buildWhatsappCheckoutUrl(booking) {
    var lines = [
      'Hello Revue Lodge! I would like to confirm and pay for my booking:',
      'Ref: ' + booking.bookingRef,
      'Guest: ' + booking.guestName,
      'Suite: ' + booking.suiteName,
      'Dates: ' + booking.checkIn + ' to ' + booking.checkOut + ' (' + booking.nights + ' nights)',
      'Guests: ' + booking.guests,
      'Breakfast: ' +
        (booking.includeBreakfast ? 'Yes (' + booking.breakfastGuests + ' guest/s)' : 'No'),
      'Total: ' + formatMzn(booking.totalMzn),
      'Please share M-Pesa / e-Mola / Bank Transfer payment details.',
    ];
    return (
      'https://wa.me/' +
      global.RevueData.WHATSAPP_NUMBER +
      '?text=' +
      encodeURIComponent(lines.join('\n'))
    );
  }

  function buildConfirmationEmail(booking) {
    var subject =
      'Revue Lodge — Booking Confirmation ' +
      booking.bookingRef +
      ' (' +
      booking.checkIn +
      ' to ' +
      booking.checkOut +
      ')';
    var safeName = escapeHtml(booking.guestName);
    var safeRef = escapeHtml(booking.bookingRef);
    var safeSuite = escapeHtml(booking.suiteName);
    var safeCheckIn = escapeHtml(booking.checkIn);
    var safeCheckOut = escapeHtml(booking.checkOut);
    var safeRequests = booking.specialRequests ? escapeHtml(booking.specialRequests) : 'None';
    var safeWhatsapp = escapeHtml(booking.whatsappUrl);

    var htmlBody =
      '<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#F4F6F9;font-family:Arial,Helvetica,sans-serif;color:#0F172A;">' +
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;"><tr><td align="center">' +
      '<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">' +
      '<tr><td style="background:#143B62;padding:28px 32px;color:#FFFFFF;">' +
      '<div style="font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#CBD5E1;">Revue Lodge &amp; Accommodation</div>' +
      '<h1 style="margin:8px 0 0;font-size:26px;font-weight:700;color:#FFFFFF;">Reservation Confirmed</h1>' +
      '<p style="margin:6px 0 0;font-size:14px;color:#E2E8F0;">Reference ' + safeRef + ' · Bairro Nhiuane, Ferroviário</p>' +
      '</td></tr><tr><td style="padding:28px 32px;">' +
      '<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Dear ' + safeName + ',</p>' +
      '<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#334155;">Your stay at Revue Lodge is reserved. Please complete payment directly with our reception desk on WhatsApp to finalize check-in readiness.</p>' +
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-top:1px solid #E2E8F0;border-bottom:1px solid #E2E8F0;margin-bottom:24px;">' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;">Suite</td><td align="right" style="padding:10px 0;font-size:14px;font-weight:700;color:#0F172A;">' + safeSuite + '</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;border-top:1px solid #F1F5F9;">Dates</td><td align="right" style="padding:10px 0;font-size:14px;color:#0F172A;border-top:1px solid #F1F5F9;">' + safeCheckIn + ' &rarr; ' + safeCheckOut + ' (' + booking.nights + ' nights)</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;border-top:1px solid #F1F5F9;">Registered Guests</td><td align="right" style="padding:10px 0;font-size:14px;color:#0F172A;border-top:1px solid #F1F5F9;">' + booking.guests + '</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;border-top:1px solid #F1F5F9;">Breakfast</td><td align="right" style="padding:10px 0;font-size:14px;color:#0F172A;border-top:1px solid #F1F5F9;">' + (booking.includeBreakfast ? booking.breakfastGuests + ' guest(s) · ' + formatMzn(booking.breakfastTotalMzn) : 'Not added') + '</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;border-top:1px solid #F1F5F9;">Total Payable</td><td align="right" style="padding:10px 0;font-size:16px;font-weight:700;color:#143B62;border-top:1px solid #F1F5F9;">' + formatMzn(booking.totalMzn) + '</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:13px;color:#64748B;border-top:1px solid #F1F5F9;">Loyalty Points Earned</td><td align="right" style="padding:10px 0;font-size:14px;font-weight:700;color:#0F766E;border-top:1px solid #F1F5F9;">+' + booking.pointsEarned + ' Revue Circle pts</td></tr>' +
      '</table>' +
      '<p style="margin:0 0 18px;font-size:13px;color:#475569;"><strong>Special Requests:</strong> ' + safeRequests + '</p>' +
      '<a href="' + safeWhatsapp + '" style="display:inline-block;background:#143B62;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:8px;">Pay &amp; Confirm on WhatsApp (+258 82 705 7332)</a>' +
      '<div style="margin-top:24px;padding-top:18px;border-top:1px solid #E2E8F0;font-size:12px;line-height:1.6;color:#64748B;"><strong>House Policy:</strong> Occupancy must strictly respect the reservation. Visitors are welcome until 23:30; overnight stays are exclusively for registered guests.<br/><strong>Location:</strong> Bairro Nhiuane, Ferroviário (after Rua da Mesquita, 2 min from Praia do Ferroviário).</div>' +
      '</td></tr></table></td></tr></table></body></html>';

    return {
      subject: subject,
      htmlBody: htmlBody,
    };
  }

  function getSuiteBaseRate(suite, rules) {
    return Math.round((rules.baseSpecialRateMzn * (suite.baseRateMzn / 10250)) / 50) * 50;
  }

  function getAvailability(monthStr, suiteId) {
    var db = loadDb();
    var suites = global.RevueData.INITIAL_SUITES;
    var suite =
      suites.find(function (s) {
        return s.id === suiteId;
      }) || suites[0];
    var parts = monthStr.split('-').map(Number);
    var year = parts[0];
    var month = parts[1];
    var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    var days = [];
    for (var day = 1; day <= daysInMonth; day += 1) {
      var date =
        year +
        '-' +
        String(month).padStart(2, '0') +
        '-' +
        String(day).padStart(2, '0');
      days.push(
        calculateDailyQuote({
          date: date,
          suite: suite,
          suites: suites,
          bookings: db.bookings,
          rules: db.pricingRules,
        })
      );
    }
    return days;
  }

  function getQuote(params) {
    var db = loadDb();
    var suites = global.RevueData.INITIAL_SUITES;
    var suite = suites.find(function (s) {
      return s.id === params.suiteId;
    });
    if (!suite) {
      return { error: 'Selected suite was not found.' };
    }
    if (!DATE_REGEX.test(params.checkIn || '') || !DATE_REGEX.test(params.checkOut || '')) {
      return { error: 'Valid check-in and check-out dates are required.' };
    }
    var nightsList = enumerateNights(params.checkIn, params.checkOut);
    if (nightsList.length < db.pricingRules.minNights) {
      return {
        error: 'Minimum stay is ' + db.pricingRules.minNights + ' consecutive nights.',
      };
    }
    var conflictDate = nightsList.find(function (d) {
      return isDateOccupiedForSuite(d, suite.id, db.bookings);
    });
    if (conflictDate) {
      return {
        error:
          'Selected suite is already reserved on ' +
          conflictDate +
          '. Please choose other dates or another suite.',
      };
    }
    var guests = Math.max(1, Math.min(suite.maxGuests, Number(params.guests || 1)));
    var normEmail = normalizeEmail(params.email);
    var loyalty = normEmail
      ? db.loyaltyAccounts.find(function (a) {
          return a.email === normEmail;
        })
      : null;

    var quote = calculateBookingQuote({
      suite: suite,
      suites: suites,
      bookings: db.bookings,
      rules: db.pricingRules,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      guests: guests,
      includeBreakfast: Boolean(params.includeBreakfast),
      breakfastGuests: Number(params.breakfastGuests || guests),
      loyaltyPoints: loyalty ? loyalty.points : 0,
      loyaltyStays: loyalty ? loyalty.totalStays : 0,
      redeemPoints: Math.max(0, Number(params.redeemPoints || 0)),
    });
    return { quote: quote };
  }

  function lookupLoyalty(rawEmail) {
    var db = loadDb();
    var email = normalizeEmail(rawEmail);
    if (!EMAIL_REGEX.test(email)) return null;
    var account = db.loyaltyAccounts.find(function (a) {
      return a.email === email;
    });
    if (!account) {
      var base = getTierFromPointsAndStays(0, 0);
      return {
        found: false,
        account: {
          email: email,
          points: 0,
          totalStays: 0,
          tier: base.tier,
          discountPct: base.discountPct,
          nextTier: base.nextTier,
          pointsToNextTier: base.pointsToNextTier,
        },
      };
    }
    return {
      found: true,
      account: account,
    };
  }

  function createBooking(payload) {
    var db = loadDb();
    var suites = global.RevueData.INITIAL_SUITES;
    var suite = suites.find(function (s) {
      return s.id === payload.suiteId;
    });
    if (!suite) return { error: 'Selected suite was not found.' };

    var guestName = String(payload.guestName || '').trim();
    var guestEmail = normalizeEmail(payload.guestEmail);
    var guestPhone = String(payload.guestPhone || '').trim();

    if (guestName.length < 2) return { error: 'Please provide your full name.' };
    if (!EMAIL_REGEX.test(guestEmail)) {
      return { error: 'Please provide a valid email address for confirmation.' };
    }
    if (guestPhone.length < 7) {
      return { error: 'Please provide a valid WhatsApp/phone number.' };
    }
    if (!payload.essentialConsent) {
      return { error: 'Please agree to booking confirmation data usage to continue.' };
    }

    var todayStr = formatIsoDate(new Date());
    if (!DATE_REGEX.test(payload.checkIn || '') || !DATE_REGEX.test(payload.checkOut || '')) {
      return { error: 'Valid check-in and check-out dates are required.' };
    }
    if (payload.checkIn < todayStr) {
      return { error: 'Check-in date cannot be in the past.' };
    }

    var nightsList = enumerateNights(payload.checkIn, payload.checkOut);
    if (nightsList.length < db.pricingRules.minNights) {
      return {
        error: 'Minimum stay is ' + db.pricingRules.minNights + ' consecutive nights.',
      };
    }

    var guests = Number(payload.guests || 1);
    if (guests < 1 || guests > suite.maxGuests) {
      return {
        error: 'This suite accommodates up to ' + suite.maxGuests + ' guests strictly.',
      };
    }

    var hasConflict = nightsList.some(function (d) {
      return isDateOccupiedForSuite(d, suite.id, db.bookings);
    });
    if (hasConflict) {
      return {
        error: 'One or more selected dates are already booked. Please select available dates.',
      };
    }

    var loyalty = db.loyaltyAccounts.find(function (a) {
      return a.email === guestEmail;
    });

    var quote = calculateBookingQuote({
      suite: suite,
      suites: suites,
      bookings: db.bookings,
      rules: db.pricingRules,
      checkIn: payload.checkIn,
      checkOut: payload.checkOut,
      guests: guests,
      includeBreakfast: Boolean(payload.includeBreakfast),
      breakfastGuests: Number(payload.breakfastGuests || guests),
      loyaltyPoints: loyalty ? loyalty.points : 0,
      loyaltyStays: loyalty ? loyalty.totalStays : 0,
      redeemPoints: Math.max(0, Number(payload.redeemPoints || 0)),
    });

    var year = new Date().getUTCFullYear();
    var num = Math.floor(1000 + Math.random() * 9000);
    var bookingRef = 'RV-' + year + '-' + num;
    var nowIso = new Date().toISOString();

    var booking = {
      id: 'bk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      bookingRef: bookingRef,
      suiteId: suite.id,
      suiteName: suite.name,
      guestName: guestName,
      guestEmail: guestEmail,
      guestPhone: guestPhone,
      checkIn: payload.checkIn,
      checkOut: payload.checkOut,
      nights: quote.nights,
      guests: guests,
      includeBreakfast: quote.includeBreakfast,
      breakfastGuests: quote.breakfastGuests,
      specialRequests: String(payload.specialRequests || '').trim().slice(0, 400),
      roomSubtotalMzn: quote.roomSubtotalMzn,
      discountsMzn:
        quote.longStayDiscountMzn + quote.loyaltyDiscountMzn + quote.pointsRedemptionMzn,
      breakfastTotalMzn: quote.breakfastTotalMzn,
      totalMzn: quote.totalMzn,
      pointsEarned: quote.pointsToEarn,
      pointsRedeemed: quote.pointsRedeemed,
      status: 'pending_whatsapp',
      whatsappUrl: '',
      createdAt: nowIso,
    };
    booking.whatsappUrl = buildWhatsappCheckoutUrl(booking);
    db.bookings.unshift(booking);

    var consent = {
      essential: true,
      emailNotifications: payload.emailNotifications !== false,
      loyaltyTracking: payload.loyaltyTracking !== false,
      analytics: false,
      updatedAt: nowIso,
    };

    if (consent.loyaltyTracking) {
      if (!loyalty) {
        var newPts = quote.pointsToEarn;
        var tierNew = getTierFromPointsAndStays(newPts, 1);
        loyalty = {
          email: guestEmail,
          guestName: guestName,
          phone: guestPhone,
          points: newPts,
          lifetimePoints: newPts,
          totalStays: 1,
          totalSpentMzn: quote.totalMzn,
          tier: tierNew.tier,
          nextTier: tierNew.nextTier,
          pointsToNextTier: tierNew.pointsToNextTier,
          discountPct: tierNew.discountPct,
          consent: consent,
          joinedAt: nowIso,
          updatedAt: nowIso,
        };
        db.loyaltyAccounts.push(loyalty);
      } else {
        loyalty.guestName = guestName;
        loyalty.phone = guestPhone;
        loyalty.points = Math.max(0, loyalty.points - quote.pointsRedeemed + quote.pointsToEarn);
        loyalty.lifetimePoints += quote.pointsToEarn;
        loyalty.totalStays += 1;
        loyalty.totalSpentMzn += quote.totalMzn;
        var tierUpd = getTierFromPointsAndStays(loyalty.points, loyalty.totalStays);
        loyalty.tier = tierUpd.tier;
        loyalty.nextTier = tierUpd.nextTier;
        loyalty.pointsToNextTier = tierUpd.pointsToNextTier;
        loyalty.discountPct = tierUpd.discountPct;
        loyalty.consent = consent;
        loyalty.updatedAt = nowIso;
      }
    }

    var emailRecord = null;
    if (consent.emailNotifications) {
      var tpl = buildConfirmationEmail(booking);
      emailRecord = {
        id: 'eml_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        bookingRef: booking.bookingRef,
        toEmail: booking.guestEmail,
        toName: booking.guestName,
        subject: tpl.subject,
        htmlBody: tpl.htmlBody,
        sentAt: nowIso,
      };
      db.emails.unshift(emailRecord);
    }

    saveDb(db);
    return {
      booking: booking,
      emailRecord: emailRecord,
      loyalty: loyalty || null,
    };
  }

  function submitContact(payload) {
    var name = String(payload.name || '').trim();
    var email = normalizeEmail(payload.email);
    var message = String(payload.message || '').trim();
    if (name.length < 2) return { error: 'Please enter your name.' };
    if (!EMAIL_REGEX.test(email)) return { error: 'Please enter a valid email address.' };
    if (message.length < 5) return { error: 'Please write a short message.' };

    var db = loadDb();
    var inquiryId = 'INQ-' + Math.floor(1000 + Math.random() * 9000);
    db.contacts.unshift({
      id: inquiryId,
      name: name,
      email: email,
      phone: String(payload.phone || '').trim(),
      subject: String(payload.subject || 'Suite Availability & Group Inquiry'),
      message: message,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);

    var waText =
      'Hello Revue Lodge! Follow-up on inquiry ' +
      inquiryId +
      ' (' +
      payload.subject +
      '): ' +
      message;
    return {
      inquiryId: inquiryId,
      whatsappFollowUpUrl:
        'https://wa.me/' +
        global.RevueData.WHATSAPP_NUMBER +
        '?text=' +
        encodeURIComponent(waText),
    };
  }

  function requestPrivacyAccess(rawEmail, bookingRef) {
    var email = normalizeEmail(rawEmail);
    if (!EMAIL_REGEX.test(email)) return { error: 'Please enter a valid guest email.' };
    var db = loadDb();
    var refClean = String(bookingRef || '').trim().toUpperCase();

    if (refClean) {
      var matched = db.bookings.find(function (b) {
        return b.guestEmail === email && b.bookingRef.toUpperCase() === refClean;
      });
      if (!matched) {
        return { error: 'Booking reference did not match that guest email.' };
      }
      return { verified: true, email: email };
    }

    var code = String(Math.floor(100000 + Math.random() * 900000));
    db.privacyCodes = db.privacyCodes.filter(function (c) {
      return c.email !== email;
    });
    db.privacyCodes.push({
      email: email,
      code: code,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    saveDb(db);
    return { codeSent: true, previewCode: code };
  }

  function verifyPrivacyCode(rawEmail, rawCode) {
    var email = normalizeEmail(rawEmail);
    var code = String(rawCode || '').trim();
    var db = loadDb();
    var match = db.privacyCodes.find(function (c) {
      return c.email === email && c.code === code && c.expiresAt > Date.now();
    });
    if (!match) return { error: 'Invalid or expired 6-digit verification code.' };
    return { verified: true, email: email };
  }

  function getPrivacyProfile(rawEmail) {
    var email = normalizeEmail(rawEmail);
    var db = loadDb();
    var loyalty = db.loyaltyAccounts.find(function (a) {
      return a.email === email;
    }) || null;
    var bookings = db.bookings.filter(function (b) {
      return b.guestEmail === email;
    });
    var emails = db.emails.filter(function (e) {
      return e.toEmail === email;
    });
    var contacts = db.contacts.filter(function (c) {
      return c.email === email;
    });
    var consent = loyalty
      ? loyalty.consent
      : {
          essential: true,
          emailNotifications: true,
          loyaltyTracking: true,
          analytics: false,
          updatedAt: new Date().toISOString(),
        };

    return {
      email: email,
      consent: consent,
      bookings: bookings,
      emails: emails,
      contacts: contacts,
      loyalty: loyalty,
    };
  }

  function updatePrivacyConsent(rawEmail, patch) {
    var email = normalizeEmail(rawEmail);
    var db = loadDb();
    var loyalty = db.loyaltyAccounts.find(function (a) {
      return a.email === email;
    });
    var nowIso = new Date().toISOString();
    var nextConsent = {
      essential: true,
      emailNotifications:
        patch.emailNotifications !== undefined
          ? Boolean(patch.emailNotifications)
          : loyalty
            ? loyalty.consent.emailNotifications
            : true,
      loyaltyTracking:
        patch.loyaltyTracking !== undefined
          ? Boolean(patch.loyaltyTracking)
          : loyalty
            ? loyalty.consent.loyaltyTracking
            : true,
      analytics:
        patch.analytics !== undefined
          ? Boolean(patch.analytics)
          : loyalty
            ? loyalty.consent.analytics
            : false,
      updatedAt: nowIso,
    };

    if (loyalty) {
      loyalty.consent = nextConsent;
      loyalty.updatedAt = nowIso;
    } else {
      var base = getTierFromPointsAndStays(0, 0);
      db.loyaltyAccounts.push({
        email: email,
        guestName: 'Guest',
        phone: '',
        points: 0,
        lifetimePoints: 0,
        totalStays: 0,
        totalSpentMzn: 0,
        tier: base.tier,
        nextTier: base.nextTier,
        pointsToNextTier: base.pointsToNextTier,
        discountPct: base.discountPct,
        consent: nextConsent,
        joinedAt: nowIso,
        updatedAt: nowIso,
      });
    }
    saveDb(db);
    return nextConsent;
  }

  function rectifyGuestDetails(rawEmail, guestName, guestPhone) {
    var email = normalizeEmail(rawEmail);
    var db = loadDb();
    var loyalty = db.loyaltyAccounts.find(function (a) {
      return a.email === email;
    });
    if (loyalty) {
      if (guestName) loyalty.guestName = guestName.trim();
      if (guestPhone !== undefined) loyalty.phone = guestPhone.trim();
      loyalty.updatedAt = new Date().toISOString();
    }
    db.bookings.forEach(function (b) {
      if (b.guestEmail === email) {
        if (guestName) b.guestName = guestName.trim();
        if (guestPhone !== undefined) b.guestPhone = guestPhone.trim();
      }
    });
    saveDb(db);
  }

  function eraseGuestData(rawEmail) {
    var email = normalizeEmail(rawEmail);
    var db = loadDb();
    db.loyaltyAccounts = db.loyaltyAccounts.filter(function (a) {
      return a.email !== email;
    });
    db.emails = db.emails.filter(function (e) {
      return e.toEmail !== email;
    });
    db.contacts = db.contacts.filter(function (c) {
      return c.email !== email;
    });
    db.bookings.forEach(function (b) {
      if (b.guestEmail === email) {
        b.guestName = 'Erased Guest Record';
        b.guestEmail = 'erased@redacted.local';
        b.guestPhone = 'REDACTED';
        b.specialRequests = '';
      }
    });
    saveDb(db);
  }

  function simpleHash(str) {
    var h1 = 0xdeadbeef ^ str.length;
    var h2 = 0x41c6ce57 ^ str.length;
    for (var i = 0; i < str.length; i += 1) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (
      (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
    );
  }

  function isAdminClaimed() {
    var db = loadDb();
    return Boolean(db.adminPasscodeHash);
  }

  function claimAdminPasscode(passcode) {
    var clean = String(passcode || '');
    if (clean.length < 6) {
      return { error: 'Passcode must be at least 6 characters.' };
    }
    var db = loadDb();
    if (db.adminPasscodeHash) {
      return { error: 'Owner passcode has already been set.' };
    }
    db.adminPasscodeHash = simpleHash('revue-lodge:' + clean);
    saveDb(db);
    return { ok: true };
  }

  function verifyAdminPasscode(passcode) {
    var db = loadDb();
    if (!db.adminPasscodeHash) {
      return { error: 'Owner passcode is not configured yet.' };
    }
    if (simpleHash('revue-lodge:' + String(passcode || '')) !== db.adminPasscodeHash) {
      return { error: 'Incorrect passcode.' };
    }
    return { ok: true };
  }

  function getRevenueDashboard() {
    var db = loadDb();
    var suites = global.RevueData.INITIAL_SUITES;
    var activeBookings = db.bookings.filter(function (b) {
      return b.status !== 'cancelled';
    });
    var totalRevenueMzn = activeBookings.reduce(function (sum, b) {
      return sum + b.totalMzn;
    }, 0);
    var totalRoomRevenueMzn = activeBookings.reduce(function (sum, b) {
      return sum + (b.roomSubtotalMzn || b.totalMzn);
    }, 0);
    var totalNights = activeBookings.reduce(function (sum, b) {
      return sum + b.nights;
    }, 0);
    var avgAdrMzn =
      totalNights > 0
        ? Math.round(totalRoomRevenueMzn / totalNights)
        : db.pricingRules.baseSpecialRateMzn;

    var todayStr = formatIsoDate(new Date());
    var forecast14d = [];
    for (var i = 0; i < 14; i += 1) {
      forecast14d.push(
        calculateDailyQuote({
          date: addDays(todayStr, i),
          suite: suites[0],
          suites: suites,
          bookings: db.bookings,
          rules: db.pricingRules,
        })
      );
    }

    var avgOccupancy14d = Math.round(
      forecast14d.reduce(function (sum, d) {
        return sum + d.occupancyPct;
      }, 0) / forecast14d.length
    );
    var revParMzn = Math.round((avgAdrMzn * avgOccupancy14d) / 100);

    return {
      pricingRules: db.pricingRules,
      metrics: {
        totalRevenueMzn: totalRevenueMzn,
        totalBookings: activeBookings.length,
        avgAdrMzn: avgAdrMzn,
        avgOccupancy14d: avgOccupancy14d,
        revParMzn: revParMzn,
      },
      forecast14d: forecast14d,
      recentBookings: db.bookings.slice(0, 20),
    };
  }

  function updatePricingRules(nextRules) {
    var db = loadDb();
    db.pricingRules = Object.assign({}, db.pricingRules, nextRules);
    saveDb(db);
    return db.pricingRules;
  }

  function updateBookingStatus(bookingId, status) {
    var db = loadDb();
    var target = db.bookings.find(function (b) {
      return b.id === bookingId;
    });
    if (target) {
      target.status = status;
      saveDb(db);
    }
  }

  global.RevueStore = {
    loadDb: loadDb,
    saveDb: saveDb,
    parseIsoDate: parseIsoDate,
    formatIsoDate: formatIsoDate,
    addDays: addDays,
    formatMzn: formatMzn,
    getSuiteBaseRate: getSuiteBaseRate,
    getAvailability: getAvailability,
    getQuote: getQuote,
    lookupLoyalty: lookupLoyalty,
    createBooking: createBooking,
    submitContact: submitContact,
    requestPrivacyAccess: requestPrivacyAccess,
    verifyPrivacyCode: verifyPrivacyCode,
    getPrivacyProfile: getPrivacyProfile,
    updatePrivacyConsent: updatePrivacyConsent,
    rectifyGuestDetails: rectifyGuestDetails,
    eraseGuestData: eraseGuestData,
    isAdminClaimed: isAdminClaimed,
    claimAdminPasscode: claimAdminPasscode,
    verifyAdminPasscode: verifyAdminPasscode,
    getRevenueDashboard: getRevenueDashboard,
    updatePricingRules: updatePricingRules,
    updateBookingStatus: updateBookingStatus,
  };
})(window);
