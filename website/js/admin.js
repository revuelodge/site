/* Revue Lodge & Accommodation — Owner Revenue Control (/admin12) */
(function (global) {
  'use strict';

  var Store = global.RevueStore;
  var lang = 'en';
  var unlocked = false;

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

  function renderLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang-btn') === lang);
    });
    document.querySelectorAll('[data-en][data-pt]').forEach(function (node) {
      node.textContent = lang === 'pt' ? node.getAttribute('data-pt') : node.getAttribute('data-en');
    });
  }

  function renderAuthView() {
    var claimed = Store.isAdminClaimed();
    el('auth-heading').textContent = claimed
      ? 'Sign in to Revenue Control Engine'
      : 'Set Revenue Control Passcode (First-Run Setup)';
    el('auth-desc').textContent = claimed
      ? 'Enter your lodge administrator passcode to manage dynamic pricing multipliers, forecast RevPAR, and review confirmed reservations.'
      : 'Create an administrator passcode to claim Revenue Control access and tune base rates, occupancy surge thresholds, and seasonal multipliers.';
    el('auth-passcode-label').textContent = claimed
      ? 'Admin Passcode'
      : 'Choose Admin Passcode (min. 6 characters)';
    el('auth-submit-btn').textContent = claimed
      ? 'Unlock Revenue Engine'
      : 'Claim & Unlock Revenue Engine';
  }

  function renderDashboard() {
    var authSection = el('admin-auth-section');
    var dashSection = el('admin-dashboard-section');

    if (!unlocked) {
      authSection.classList.remove('hidden');
      dashSection.classList.add('hidden');
      renderAuthView();
      return;
    }

    authSection.classList.add('hidden');
    dashSection.classList.remove('hidden');

    var data = Store.getRevenueDashboard();
    el('kpi-occ').textContent = data.metrics.avgOccupancy14d + '%';
    el('kpi-adr').textContent = Store.formatMzn(data.metrics.avgAdrMzn);
    el('kpi-revpar').textContent = Store.formatMzn(data.metrics.revParMzn);
    el('kpi-bookings').textContent = String(data.metrics.totalBookings);
    el('kpi-revenue').textContent = Store.formatMzn(data.metrics.totalRevenueMzn);

    var r = data.pricingRules;
    el('rule-base').value = r.baseSpecialRateMzn;
    el('rule-breakfast').value = r.breakfastPerPersonMzn;
    el('rule-min-nights').value = r.minNights;
    el('rule-weekend').value = r.weekendPremiumPct;
    el('rule-low-occ').value = r.lowOccupancyDiscountPct;
    el('rule-high-occ').value = r.highOccupancySurgePct;
    el('rule-peak-occ').value = r.peakOccupancySurgePct;
    el('rule-festive').value = r.festiveSeasonPct;

    el('forecast-tbody').innerHTML = data.forecast14d
      .map(function (d) {
        return (
          '<tr>' +
          '<td class="tabular-nums" style="color:var(--ink);">' +
          escapeHtml(d.date) +
          '</td>' +
          '<td class="tabular-nums" style="color:var(--muted);">' +
          d.occupancyPct +
          '%</td>' +
          '<td style="color:var(--muted);">' +
          escapeHtml(d.demandLabel) +
          '</td>' +
          '<td class="tabular-nums" style="text-align:right;font-weight:700;color:var(--navy-900);">' +
          escapeHtml(Store.formatMzn(d.finalRateMzn)) +
          '</td></tr>'
        );
      })
      .join('');

    var ledgerHtml = data.recentBookings
      .map(function (b) {
        var opts = [
          { val: 'pending_whatsapp', label: 'Pending WhatsApp' },
          { val: 'confirmed', label: 'Confirmed' },
          { val: 'checked_in', label: 'Checked In' },
          { val: 'cancelled', label: 'Cancelled' },
        ]
          .map(function (o) {
            return (
              '<option value="' +
              o.val +
              '"' +
              (b.status === o.val ? ' selected' : '') +
              '>' +
              o.label +
              '</option>'
            );
          })
          .join('');

        return (
          '<tr>' +
          '<td style="font-weight:700;color:var(--navy-900);">' +
          escapeHtml(b.bookingRef) +
          '</td>' +
          '<td style="color:var(--ink);">' +
          escapeHtml(b.guestName) +
          '</td>' +
          '<td style="color:var(--muted);">' +
          escapeHtml(b.suiteName) +
          '</td>' +
          '<td class="tabular-nums" style="color:var(--muted);">' +
          escapeHtml(b.checkIn + ' → ' + b.checkOut) +
          '</td>' +
          '<td class="tabular-nums" style="text-align:right;font-weight:700;color:var(--ink);">' +
          escapeHtml(Store.formatMzn(b.totalMzn)) +
          '</td>' +
          '<td style="text-align:right;">' +
          '<select class="status-select" data-booking-status="' +
          escapeHtml(b.id) +
          '">' +
          opts +
          '</select></td></tr>'
        );
      })
      .join('');

    var ledgerEl = el('ledger-tbody');
    ledgerEl.innerHTML = ledgerHtml;
    ledgerEl.querySelectorAll('[data-booking-status]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        Store.updateBookingStatus(sel.getAttribute('data-booking-status'), sel.value);
        renderDashboard();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        lang = btn.getAttribute('data-lang-btn');
        renderLang();
      });
    });

    el('admin-auth-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = el('admin-auth-error');
      errEl.classList.add('hidden');
      var passcode = el('admin-passcode').value;
      var res = Store.isAdminClaimed()
        ? Store.verifyAdminPasscode(passcode)
        : Store.claimAdminPasscode(passcode);

      if (res.error) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }
      el('admin-passcode').value = '';
      unlocked = true;
      renderDashboard();
    });

    el('admin-signout-btn').addEventListener('click', function () {
      unlocked = false;
      renderDashboard();
    });

    el('admin-rules-form').addEventListener('submit', function (e) {
      e.preventDefault();
      Store.updatePricingRules({
        baseSpecialRateMzn: Number(el('rule-base').value),
        breakfastPerPersonMzn: Number(el('rule-breakfast').value),
        minNights: Number(el('rule-min-nights').value),
        weekendPremiumPct: Number(el('rule-weekend').value),
        lowOccupancyDiscountPct: Number(el('rule-low-occ').value),
        highOccupancySurgePct: Number(el('rule-high-occ').value),
        peakOccupancySurgePct: Number(el('rule-peak-occ').value),
        festiveSeasonPct: Number(el('rule-festive').value),
      });
      el('rules-saved-badge').classList.remove('hidden');
      setTimeout(function () {
        el('rules-saved-badge').classList.add('hidden');
      }, 2500);
      renderDashboard();
    });

    renderLang();
    renderDashboard();
  });
})(window);
