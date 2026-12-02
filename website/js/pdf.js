/* Revue Lodge & Accommodation — PDF Document Export */
(function (global) {
  'use strict';

  function loadImageDataUrl(path) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
          try {
            var canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || 200;
            canvas.height = img.naturalHeight || 200;
            var ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
          } catch (_err) {
            resolve(null);
          }
        };
        img.onerror = function () {
          resolve(null);
        };
        img.src = path;
      } catch (_err) {
        resolve(null);
      }
    });
  }

  function addNavyHeader(doc, title, subtitle, logoDataUrl) {
    doc.setFillColor(20, 59, 98);
    doc.rect(0, 0, 210, 38, 'F');

    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', 14, 7, 19, 24);
      } catch (_err) {
        // Ignore embedding issues
      }
    }

    var textX = logoDataUrl ? 39 : 16;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(title, textX, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(215, 227, 240);
    doc.text(subtitle, textX, 24);
    doc.text(
      'Bairro Nhiuane, Ferroviario (2 min from Praia do Ferroviario)  |  WhatsApp: +258 82 705 7332',
      textX,
      30
    );
  }

  async function downloadBookingReceiptPdf(booking) {
    if (!global.jspdf || !global.jspdf.jsPDF) return;
    var jsPDF = global.jspdf.jsPDF;
    var formatMzn = global.RevueStore.formatMzn;
    var doc = new jsPDF({ unit: 'mm', format: 'a4' });
    var logo = await loadImageDataUrl(global.RevueData.assetUrl('images/logo-white.png'));

    addNavyHeader(
      doc,
      'Revue Lodge — Booking Confirmation',
      'Reference: ' + booking.bookingRef,
      logo
    );

    var y = 52;
    doc.setTextColor(20, 59, 98);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Stay Summary', 16, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y, 194, y);
    y += 9;

    var rows = [
      ['Guest Name', booking.guestName],
      ['Email', booking.guestEmail],
      ['Phone / WhatsApp', booking.guestPhone],
      ['Suite', booking.suiteName],
      ['Check-in', booking.checkIn + ' (from 14:00)'],
      ['Check-out', booking.checkOut + ' (until 11:00)'],
      ['Duration', booking.nights + ' consecutive nights'],
      ['Registered Guests', String(booking.guests)],
      [
        'Daily Breakfast',
        booking.includeBreakfast
          ? 'Included (' +
            booking.breakfastGuests +
            ' guest/s · ' +
            formatMzn(booking.breakfastTotalMzn) +
            ')'
          : 'Not included',
      ],
      ['Total Payable', formatMzn(booking.totalMzn)],
      ['Revue Circle Points Earned', '+' + booking.pointsEarned + ' pts'],
    ];

    doc.setFontSize(10);
    rows.forEach(function (pair) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(pair[0], 16, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(pair[1], 194, y, { align: 'right' });
      y += 8;
    });

    y += 6;
    doc.setFillColor(247, 249, 251);
    doc.roundedRect(16, y, 178, 36, 3, 3, 'F');
    doc.setTextColor(20, 59, 98);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Payment & Guest House Guidelines', 22, y + 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(
      '• Confirm payment via WhatsApp (+258 82 705 7332) using M-Pesa, e-Mola, or bank transfer.',
      22,
      y + 16
    );
    doc.text(
      '• Occupancy must strictly match your reservation to preserve tranquility for all guests.',
      22,
      y + 22
    );
    doc.text(
      '• Visitors are welcome until 23:30; overnight stays are exclusively for registered guests.',
      22,
      y + 28
    );

    doc.save('revue-lodge-' + booking.bookingRef + '.pdf');
  }

  async function downloadPrivacyRecordsPdf(profile) {
    if (!global.jspdf || !global.jspdf.jsPDF) return;
    var jsPDF = global.jspdf.jsPDF;
    var formatMzn = global.RevueStore.formatMzn;
    var doc = new jsPDF({ unit: 'mm', format: 'a4' });
    var logo = await loadImageDataUrl(global.RevueData.assetUrl('images/logo-white.png'));

    addNavyHeader(
      doc,
      'Revue Lodge — Guest Records Summary',
      'Prepared for ' + profile.email + ' on ' + new Date().toLocaleDateString(),
      logo
    );

    var y = 50;
    var pageHeight = 280;
    function checkPageBreak(needed) {
      if (y + (needed || 16) > pageHeight) {
        doc.addPage();
        y = 20;
      }
    }

    doc.setTextColor(20, 59, 98);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Guest Profile & Revue Circle Rewards', 16, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y, 194, y);
    y += 7;

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    var guestName =
      (profile.loyalty && profile.loyalty.guestName) ||
      (profile.bookings[0] && profile.bookings[0].guestName) ||
      'Guest';
    var guestPhone =
      (profile.loyalty && profile.loyalty.phone) ||
      (profile.bookings[0] && profile.bookings[0].guestPhone) ||
      'Not provided';

    doc.text('Name: ' + guestName, 16, y);
    doc.text('Email: ' + profile.email, 105, y);
    y += 6;
    doc.text('Phone / WhatsApp: ' + guestPhone, 16, y);
    if (profile.loyalty) {
      doc.text(
        'Revue Circle: ' + profile.loyalty.tier + ' (' + profile.loyalty.points + ' pts)',
        105,
        y
      );
    }
    y += 10;

    checkPageBreak(24);
    doc.setTextColor(20, 59, 98);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Your Reservations (' + profile.bookings.length + ')', 16, y);
    y += 6;
    doc.line(16, y, 194, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);

    if (profile.bookings.length === 0) {
      doc.text('No reservations found for this account.', 16, y);
      y += 8;
    } else {
      profile.bookings.forEach(function (bk) {
        checkPageBreak(18);
        doc.setFont('helvetica', 'bold');
        doc.text(bk.bookingRef + '  —  ' + bk.suiteName, 16, y);
        doc.text(formatMzn(bk.totalMzn), 194, y, { align: 'right' });
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(
          'Dates: ' +
            bk.checkIn +
            ' to ' +
            bk.checkOut +
            ' (' +
            bk.nights +
            ' nights)  |  Guests: ' +
            bk.guests +
            '  |  Breakfast: ' +
            (bk.includeBreakfast ? 'Yes' : 'No'),
          16,
          y
        );
        y += 8;
        doc.setTextColor(30, 41, 59);
      });
    }

    if (profile.emails.length > 0) {
      y += 4;
      checkPageBreak(20);
      doc.setTextColor(20, 59, 98);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Sent Confirmation Emails (' + profile.emails.length + ')', 16, y);
      y += 6;
      doc.line(16, y, 194, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      profile.emails.forEach(function (eml) {
        checkPageBreak(10);
        var line =
          eml.bookingRef +
          '  |  ' +
          eml.subject +
          ' (' +
          new Date(eml.sentAt).toLocaleDateString() +
          ')';
        var wrapped = doc.splitTextToSize(line, 178);
        doc.text(wrapped, 16, y);
        y += wrapped.length * 4.5 + 2;
      });
    }

    doc.save('revue-lodge-my-records.pdf');
  }

  global.RevuePdf = {
    downloadBookingReceiptPdf: downloadBookingReceiptPdf,
    downloadPrivacyRecordsPdf: downloadPrivacyRecordsPdf,
  };
})(window);
