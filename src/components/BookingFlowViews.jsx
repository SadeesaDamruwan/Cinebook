import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Download,
  Tag,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  QrCode,
  AlertCircle,
  Heart
} from 'lucide-react';
import { HALLS } from '../data/mockData';
import { bookingsApi } from '../services/api';
import { generateQrDataUrl, downloadTicketPng } from '../utils/ticketGenerator';

/* 14 • SEAT SELECTION */
export function SeatSelectionView({
  bookingDraft,
  selectedSeats,
  setSelectedSeats,
  currentUser,
  seatSyncVersion = 0,
  onProceedToSummary,
  navigate
}) {
  const movie = bookingDraft?.movie;
  const cinema = bookingDraft?.cinema || 'CineBook Downtown IMAX';
  const hall = bookingDraft?.hall || HALLS[0];
  const date = bookingDraft?.date || 'Today';
  const time = bookingDraft?.time || '06:45 PM';

  const [bookedSeats, setBookedSeats] = useState([]);
  const [blockedSeats, setBlockedSeats] = useState(hall.blockedSeats || []);
  const [lockedByOthers, setLockedByOthers] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(true);
  const [lockError, setLockError] = useState('');
  const [locking, setLocking] = useState(false);

  useEffect(() => {
    if (!movie || !hall?.id) return undefined;
    let active = true;
    setLoadingSeats(true);

    bookingsApi
      .getSeatStatus({ cinemaName: cinema, hallId: hall.id, date, time })
      .then((res) => {
        if (!active || !res) return;
        const nextBooked = Array.isArray(res.bookedSeats) ? res.bookedSeats : [];
        const nextBlocked = Array.isArray(res.blockedSeats) ? res.blockedSeats : hall.blockedSeats || [];
        const nextLocked = Array.isArray(res.lockedSeats)
          ? res.lockedSeats
              .filter((entry) => entry.holderId !== currentUser?.id)
              .map((entry) => entry.seat)
          : [];

        setBookedSeats(nextBooked);
        setBlockedSeats(nextBlocked);
        setLockedByOthers(nextLocked);

        const unavailable = new Set([...nextBooked, ...nextBlocked, ...nextLocked]);
        setSelectedSeats((prev) => prev.filter((s) => !unavailable.has(s)));
      })
      .catch(() => {
        if (active) {
          setBookedSeats([]);
          setBlockedSeats(hall.blockedSeats || []);
          setLockedByOthers([]);
        }
      })
      .finally(() => {
        if (active) setLoadingSeats(false);
      });

    return () => {
      active = false;
    };
  }, [movie, cinema, hall?.id, hall?.blockedSeats, date, time, currentUser?.id, seatSyncVersion, setSelectedSeats]);

  if (!movie) {
    return (
      <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-10 text-center">
        <p className="text-sm text-slate-300">Select a movie and showtime first.</p>
        <button
          onClick={() => navigate('showtimes')}
          className="mt-4 rounded-xl bg-[#e50914] px-5 py-2 text-xs font-bold text-white"
        >
          Go to Showtimes
        </button>
      </div>
    );
  }

  const toggleSeat = (seatId) => {
    if (
      bookedSeats.includes(seatId) ||
      blockedSeats.includes(seatId) ||
      lockedByOthers.includes(seatId)
    ) {
      return;
    }
    setLockError('');
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId]
    );
  };

  const standardPrice = Number(hall.basePrice || 2000);
  const vipPrice = Number(hall.vipPrice || standardPrice + 1000);
  const boxPrice = Number(hall.boxPrice || standardPrice * 2.5);
  const coupleBoxes = Array.isArray(hall.coupleBoxes) && hall.coupleBoxes.length > 0
    ? hall.coupleBoxes
    : ['BOX1', 'BOX2', 'BOX3', 'BOX4'];

  const isCoupleBox = (seatId) => coupleBoxes.includes(seatId);
  const isVipSeat = (seatId) => !isCoupleBox(seatId) && hall.vipRows.includes(seatId.charAt(0));

  const getSeatPrice = (seatId) => {
    if (isCoupleBox(seatId)) return boxPrice;
    if (isVipSeat(seatId)) return vipPrice;
    return standardPrice;
  };

  const selectedStandard = selectedSeats.filter((s) => !isVipSeat(s) && !isCoupleBox(s));
  const selectedVip = selectedSeats.filter((s) => isVipSeat(s));
  const selectedBoxes = selectedSeats.filter((s) => isCoupleBox(s));

  const subtotal = selectedSeats.reduce((sum, s) => sum + getSeatPrice(s), 0);

  const handleContinue = async () => {
    setLockError('');
    if (currentUser && selectedSeats.length > 0) {
      setLocking(true);
      try {
        await bookingsApi.lockSeats({
          cinemaName: cinema,
          hallId: hall.id,
          date,
          time,
          seats: selectedSeats
        });
      } catch (err) {
        setLockError(err.message || 'One or more selected seats are no longer available.');
        setLocking(false);
        return;
      }
      setLocking(false);
    }
    onProceedToSummary(subtotal);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('showtimes')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Change Showtime
        </button>
        <div className="text-right">
          <span className="text-xs font-bold text-white">{movie.title}</span>
          <span className="block text-[11px] text-slate-400">
            {cinema} • {hall.name} • {date} • {time}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Auditorium Seat Map */}
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 lg:col-span-8">
          {/* Curved Screen */}
          <div className="mb-10 text-center">
            <div className="mx-auto h-2.5 w-3/4 rounded-t-full bg-gradient-to-r from-transparent via-amber-400 to-transparent cinema-screen-glow" />
            <span className="mt-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400">
              Screen This Way
            </span>
          </div>

          {/* Seat Rows */}
          <div className="space-y-2.5 overflow-x-auto pb-4">
            {hall.rows.map((row) => {
              const isVipRow = hall.vipRows.includes(row);
              return (
                <div key={row} className="flex items-center justify-center gap-2">
                  <span className="w-5 text-xs font-bold text-slate-500">{row}</span>
                  <div className="flex gap-1.5">
                    {Array.from({ length: hall.cols }, (_, idx) => {
                      const colNum = idx + 1;
                      const seatId = `${row}${colNum}`;
                      const isBooked = bookedSeats.includes(seatId);
                      const isBlocked = blockedSeats.includes(seatId);
                      const isHeld = lockedByOthers.includes(seatId);
                      const isUnavailable = isBooked || isBlocked || isHeld;
                      const isSelected = selectedSeats.includes(seatId);

                      let btnStyle =
                        'border-[#2e3548] bg-[#1f2536] text-slate-300 hover:border-amber-400';
                      if (isVipRow) {
                        btnStyle =
                          'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:border-amber-400';
                      }
                      if (isSelected) {
                        btnStyle =
                          'border-emerald-400 bg-emerald-500 text-slate-950 font-extrabold shadow-md shadow-emerald-500/30';
                      }
                      if (isHeld) {
                        btnStyle =
                          'border-sky-500/40 bg-sky-900/40 text-sky-300/70 cursor-not-allowed';
                      }
                      if (isBooked) {
                        btnStyle =
                          'border-transparent bg-slate-800/60 text-slate-600 cursor-not-allowed';
                      }
                      if (isBlocked) {
                        btnStyle =
                          'border-red-500/30 bg-red-950/40 text-red-400/50 cursor-not-allowed';
                      }

                      const statusLabel = isBlocked
                        ? 'Maintenance'
                        : isBooked
                        ? 'Booked'
                        : isHeld
                        ? 'Held by another viewer'
                        : isVipRow
                        ? `VIP Seat • LKR ${vipPrice.toLocaleString('en-LK')}`
                        : `Standard • LKR ${standardPrice.toLocaleString('en-LK')}`;

                      return (
                        <React.Fragment key={seatId}>
                          {colNum === Math.floor(hall.cols / 2) + 1 && <div className="w-4" />}
                          <button
                            type="button"
                            disabled={isUnavailable}
                            aria-pressed={isSelected}
                            aria-label={`Seat ${seatId}, ${statusLabel}`}
                            onClick={() => toggleSeat(seatId)}
                            title={`${seatId} (${statusLabel})`}
                            className={`h-8 w-8 rounded-t-lg border text-[11px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${btnStyle}`}
                          >
                            {isBlocked ? '×' : colNum}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <span className="w-5 text-right text-xs font-bold text-slate-500">{row}</span>
                </div>
              );
            })}

            {/* Couple Box Section (Back of Hall) */}
            <div className="pt-5">
              <div className="mb-2.5 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-widest text-rose-300">
                <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                Couple Box Lounge • 2 Guests / Box (LKR {boxPrice.toLocaleString('en-LK')})
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {coupleBoxes.map((boxId, idx) => {
                  const isBooked = bookedSeats.includes(boxId);
                  const isBlocked = blockedSeats.includes(boxId);
                  const isHeld = lockedByOthers.includes(boxId);
                  const isUnavailable = isBooked || isBlocked || isHeld;
                  const isSelected = selectedSeats.includes(boxId);

                  let boxStyle =
                    'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:border-rose-400 hover:bg-rose-500/25';
                  if (isSelected) {
                    boxStyle =
                      'border-emerald-400 bg-emerald-500 text-slate-950 font-extrabold shadow-md shadow-emerald-500/30';
                  }
                  if (isHeld) {
                    boxStyle =
                      'border-sky-500/40 bg-sky-900/40 text-sky-300/70 cursor-not-allowed';
                  }
                  if (isBooked) {
                    boxStyle =
                      'border-transparent bg-slate-800/60 text-slate-600 cursor-not-allowed';
                  }
                  if (isBlocked) {
                    boxStyle =
                      'border-red-500/30 bg-red-950/40 text-red-400/50 cursor-not-allowed';
                  }

                  const boxLabel = isBlocked
                    ? 'Maintenance'
                    : isBooked
                    ? 'Booked'
                    : isHeld
                    ? 'Held by another viewer'
                    : `Couple Box (2 Guests) • LKR ${boxPrice.toLocaleString('en-LK')}`;

                  return (
                    <button
                      key={boxId}
                      type="button"
                      disabled={isUnavailable}
                      aria-pressed={isSelected}
                      aria-label={`${boxId}, ${boxLabel}`}
                      onClick={() => toggleSeat(boxId)}
                      title={`${boxId} (${boxLabel})`}
                      className={`inline-flex h-11 min-w-[96px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${boxStyle}`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${isSelected ? 'fill-slate-950' : 'fill-rose-400/70'}`} />
                      {isBlocked ? '×' : `BOX ${idx + 1}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 border-t border-[#252a3a] pt-4 text-xs text-slate-400">
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-t border border-[#2e3548] bg-[#1f2536]" /> Standard (LKR{' '}
              {standardPrice.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-t border border-amber-500/40 bg-amber-500/10" /> VIP
              Seats (LKR {vipPrice.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-6 rounded border border-rose-500/50 bg-rose-500/15" /> Couple Box (LKR{' '}
              {boxPrice.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-t bg-emerald-500" /> Selected
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-t bg-slate-800/60" /> Booked
            </span>
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-t border border-sky-500/40 bg-sky-900/40" /> Held
            </span>
            <span className="flex items-center gap-2">
              <span className="flex h-4 w-4 items-center justify-center rounded-t border border-red-500/30 bg-red-950/40 text-[10px] text-red-400/70">
                ×
              </span>{' '}
              Maintenance
            </span>
          </div>
        </div>

        {/* Summary Panel */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
            <h2 className="text-lg font-bold text-white">Seat Summary</h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Cinema Hall</span>
                <span className="font-semibold text-white">{hall.name}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Selected ({selectedSeats.length})</span>
                <span className="font-bold text-emerald-400">
                  {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
                </span>
              </div>
              {selectedStandard.length > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span>{selectedStandard.length}x Standard Seat</span>
                  <span>
                    LKR {(selectedStandard.length * standardPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
              {selectedVip.length > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span>{selectedVip.length}x VIP Seat</span>
                  <span>
                    LKR {(selectedVip.length * vipPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
              {selectedBoxes.length > 0 && (
                <div className="flex justify-between text-rose-300">
                  <span>{selectedBoxes.length}x Couple Box (2 Guests)</span>
                  <span>
                    LKR {(selectedBoxes.length * boxPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-[#252a3a] pt-4 flex items-baseline justify-between">
              <span className="text-xs text-slate-400">Tickets Subtotal</span>
              <span className="text-2xl font-extrabold text-white">LKR {subtotal.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            {lockError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{lockError}</span>
              </div>
            )}

            <button
              disabled={selectedSeats.length === 0 || locking || loadingSeats}
              onClick={handleContinue}
              className="w-full rounded-xl bg-[#e50914] py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-[#f40612] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {locking ? 'Locking Seats...' : 'Continue to Summary'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 15 • BOOKING SUMMARY */
export function BookingSummaryView({
  bookingDraft,
  selectedSeats,
  subtotal,
  promoCode,
  setPromoCode,
  onProceedToPayment,
  navigate
}) {
  const [promoInput, setPromoInput] = useState(promoCode || '');
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [validatingPromo, setValidatingPromo] = useState(false);

  const bookingFee = promoResult?.bookingFee ?? 250.0;
  const discount = promoResult?.valid ? Number(promoResult.discountAmount || 0) : 0;
  const finalTotal = promoResult?.valid
    ? Number(promoResult.total)
    : Math.max(0, subtotal + bookingFee);

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    const trimmed = promoInput.trim().toUpperCase();
    setPromoError('');

    if (!trimmed) {
      setPromoResult(null);
      setPromoCode('');
      return;
    }

    setValidatingPromo(true);
    try {
      const res = await bookingsApi.validatePromo(trimmed, subtotal);
      setPromoResult(res);
      setPromoCode(res.code || trimmed);
    } catch (err) {
      setPromoResult(null);
      setPromoCode('');
      setPromoError(err.message || 'Invalid or expired promo code');
    } finally {
      setValidatingPromo(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        onClick={() => navigate('seat-selection')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Modify Seats
      </button>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-4 md:col-span-7">
          <h1 className="text-xl font-bold text-white">Booking Summary</h1>
          <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-4 space-y-1">
            <div className="text-base font-bold text-white">{bookingDraft?.movie?.title}</div>
            <div className="text-xs text-slate-400">
              {bookingDraft?.cinema ? `${bookingDraft.cinema} • ` : ''}
              {bookingDraft?.hall?.name} • {bookingDraft?.date} • {bookingDraft?.time}
            </div>
            <div className="text-xs font-semibold text-amber-400 pt-1">
              Seats: {selectedSeats.join(', ')}
            </div>
          </div>

          <div className="space-y-2.5 text-sm pt-2">
            <div className="flex justify-between text-slate-300">
              <span>{selectedSeats.length}x Reserved Tickets</span>
              <span>LKR {subtotal.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Convenience & Booking Fee</span>
              <span>LKR {bookingFee.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            {promoResult?.valid && (
              <div className="flex justify-between text-emerald-400 font-semibold">
                <span>
                  Promo Discount ({promoResult.code} - {promoResult.discountPercent}%)
                </span>
                <span>-LKR {discount.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#252a3a] pt-3 text-lg font-extrabold text-white">
              <span>Total Payable</span>
              <span>LKR {finalTotal.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5 md:col-span-5">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-2">
              <Tag className="h-3.5 w-3.5 text-amber-400" /> Promo Code
            </label>
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="CINE15, WELCOME10, VIP20"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs uppercase text-white"
              />
              <button
                type="submit"
                disabled={validatingPromo}
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs font-bold text-amber-400 hover:border-amber-400 disabled:opacity-50"
              >
                {validatingPromo ? '...' : 'Apply'}
              </button>
            </form>
            {promoError && (
              <p className="mt-1.5 text-[11px] text-red-400">{promoError}</p>
            )}
            {promoResult?.valid && (
              <p className="mt-1.5 text-[11px] text-emerald-400">
                ✓ {promoResult.description} applied!
              </p>
            )}
            {!promoError && !promoResult?.valid && (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Try <span className="font-mono text-amber-400">CINE15</span>,{' '}
                <span className="font-mono text-amber-400">WELCOME10</span>, or{' '}
                <span className="font-mono text-amber-400">VIP20</span>.
              </p>
            )}
          </div>

          <button
            onClick={() => onProceedToPayment(finalTotal)}
            className="w-full rounded-xl bg-[#e50914] py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-[#f40612]"
          >
            Proceed to Payment
          </button>
        </div>
      </div>
    </div>
  );
}

/* 16 • PAYMENT (STRIPE CHECKOUT) */
export function PaymentView({
  bookingDraft,
  selectedSeats = [],
  totalAmount,
  currentUser,
  onCompletePayment,
  navigate
}) {
  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const handleStripePay = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      navigate('login');
      return;
    }
    setPaymentError('');
    setProcessing(true);
    try {
      await onCompletePayment(customerName || currentUser.name);
    } catch (err) {
      setPaymentError(err.message || 'Could not start Stripe Checkout. Please try again.');
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        onClick={() => navigate('booking-summary')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Summary
      </button>

      <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-[#635bff]" />
            <div>
              <h1 className="text-xl font-bold text-white">Stripe Checkout</h1>
              <p className="text-[11px] text-slate-400">Secured by Stripe Payment Gateway</p>
            </div>
          </div>
          <span className="text-xl font-extrabold text-amber-400">
            LKR {totalAmount.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        {bookingDraft && (
          <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-4 text-xs space-y-1">
            <div className="text-sm font-bold text-white">{bookingDraft.movie?.title}</div>
            <div className="text-slate-400">
              {bookingDraft.cinema ? `${bookingDraft.cinema} • ` : ''}
              {bookingDraft.hall?.name} • {bookingDraft.date} • {bookingDraft.time}
            </div>
            <div className="font-semibold text-emerald-400">
              Seats: {selectedSeats.join(', ')}
            </div>
          </div>
        )}

        {paymentError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{paymentError}</span>
          </div>
        )}

        {!currentUser ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center space-y-3">
            <p className="text-xs text-amber-200">
              Please sign in to your CineBook account to complete payment with Stripe.
            </p>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="rounded-xl bg-[#e50914] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#f40612]"
            >
              Sign In to Pay
            </button>
          </div>
        ) : (
          <form onSubmit={handleStripePay} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Ticket Holder Name
              </label>
              <input
                required
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#635bff] focus:outline-none"
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#635bff]/30 bg-[#635bff]/10 p-3.5 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#8b85ff] mt-0.5" />
              <span>
                You will be redirected to <strong className="text-white">Stripe&apos;s secure hosted checkout</strong> to
                enter your card details. Your seats are held for 15 minutes and your E-Ticket is issued immediately after payment.
              </span>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full rounded-xl bg-[#635bff] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#635bff]/30 transition hover:bg-[#5851e5] disabled:opacity-50"
            >
              {processing
                ? 'Redirecting to Stripe Checkout...'
                : `Pay with Stripe • LKR ${totalAmount.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* 17 • BOOKING CONFIRMATION / E-TICKET */
export function BookingConfirmationView({ booking, navigate }) {
  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!booking) return undefined;
    let active = true;
    generateQrDataUrl(booking, 220)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [booking]);

  if (!booking) return null;

  const handleDownloadTicket = async () => {
    setDownloading(true);
    try {
      await downloadTicketPng(booking);
      setDownloaded(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl py-4">
      <div className="overflow-hidden rounded-2xl border border-[#252a3a] bg-[#171b26] shadow-2xl">
        {/* Top Premiere Stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#e50914] via-amber-400 to-[#e50914]" />

        <div className="bg-gradient-to-r from-emerald-600/20 via-[#171b26] to-[#e50914]/20 p-6 text-center border-b border-[#252a3a]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400 mb-2" />
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-300">
            <Sparkles className="h-3 w-3" /> Official Digital E-Ticket
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-white">{booking.movieTitle}</h1>
          <p className="text-xs text-slate-400 mt-1">
            ID: <span className="font-mono font-bold text-white">{booking.id}</span> • Seats:{' '}
            <span className="font-bold text-amber-400">{(booking.seats || []).join(', ')}</span>
          </p>
        </div>

        <div className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
          <div className="space-y-3 text-xs flex-1">
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
                Cinema &amp; Auditorium
              </span>
              <span className="font-bold text-white text-sm">{booking.hallName}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
                Showtime
              </span>
              <span className="font-bold text-white text-sm">
                {booking.date} • {booking.time}
              </span>
            </div>
            {booking.customerName && (
              <div>
                <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
                  Ticket Holder
                </span>
                <span className="font-bold text-slate-200">{booking.customerName}</span>
              </div>
            )}
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
                Amount Paid
              </span>
              <span className="font-extrabold text-emerald-400 text-base">
                LKR {Number(booking.total || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Real Scannable QR Code Stub */}
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-600/60 bg-[#12151e] p-4">
            <div className="rounded-xl bg-white p-2.5 shadow-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for booking ${booking.id}`}
                  className="h-32 w-32"
                />
              ) : (
                <QrCode className="h-32 w-32 text-slate-950" />
              )}
            </div>
            <span className="mt-2 font-mono text-xs font-extrabold text-white">{booking.id}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              Scan at Entrance
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#252a3a] bg-[#12151e] p-5">
          <button
            onClick={handleDownloadTicket}
            disabled={downloading}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#e50914] py-2.5 text-xs font-bold text-white shadow-md shadow-red-600/25 hover:bg-[#f40612] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {downloading
              ? 'Generating E-Ticket...'
              : downloaded
              ? 'E-Ticket PNG Downloaded!'
              : 'Download E-Ticket (PNG + QR)'}
          </button>
          <button
            onClick={() => navigate('my-bookings')}
            className="flex-1 rounded-xl border border-[#252a3a] bg-[#171b26] py-2.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            View My Bookings
          </button>
        </div>
      </div>
    </div>
  );
}
